const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const { createRequire, isBuiltin } = require('module');
const { spawn } = require('child_process');
const {
	collectLibraries,
	findModuleReferences,
	findUnshippedPackages,
	getOmittedKind,
} = require('./library-utils');

// Puts the compiled node and copies of the libraries it uses into one folder of dist.
// See docs/maintainers/packaging.md for why the package ships this way.
//
// Usage: node scripts/assemble-package.js [--watch]

const rootDir = path.resolve(__dirname, '..');
const compiledDir = path.join(rootDir, '.build', 'compiled');
const stagingDir = path.join(rootDir, '.build', 'runtime');
const distDir = path.join(rootDir, 'dist');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const lockPackages = JSON.parse(fs.readFileSync(path.join(rootDir, 'package-lock.json'), 'utf8')).packages;

// true: leave out library files that Node.js never loads here, such as tests, types and
//       documentation. getOmittedKind() in library-utils.js has the rules.
// false: ship every file of every library. Use it when a library stops working without
//       a file that was left out. The package gets about twice as large.
const LEAVE_OUT_UNNEEDED_FILES = true;

// Library files that compute the name of a module at run time. The build can't check such
// a reference, so somebody has to look at each of them once.
const REVIEWED_COMPUTED_REFERENCES = new Set([
	// Starts the log worker threads of pino. The node gives imapflow its own logger.
	'node_modules/real-require/src/index.js',
]);

function toPosixPath(filePath) {
	return filePath.replace(/\\/g, '/');
}

function listFiles(directory) {
	return fs
		.readdirSync(directory, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => path.join(entry.parentPath, entry.name))
		.sort();
}

function assertEverythingShips(compiledFiles) {
	const sources = compiledFiles
		.filter((filePath) => filePath.endsWith('.js'))
		.map((filePath) => fs.readFileSync(filePath, 'utf8'));
	const unshipped = findUnshippedPackages(
		sources,
		[...pkg.shippedLibraries, ...Object.keys(pkg.peerDependencies)],
		isBuiltin,
	);

	if (unshipped.length > 0) {
		throw new Error(`Add these packages to "shippedLibraries" in package.json: ${unshipped.join(', ')}`);
	}
}

/** The name changes with the content, so a running n8n never looks for a file at an old path. */
function getRuntimeFolderName(directory) {
	const hash = createHash('sha256');

	for (const filePath of listFiles(directory)) {
		const content = fs.readFileSync(filePath);
		hash.update(`${toPosixPath(path.relative(directory, filePath))}\0${content.length}\0`).update(content);
	}

	return `runtime-${pkg.version}-${hash.digest('hex').slice(0, 8)}`;
}

/** Copies a library and returns its license. */
function copyLibrary(library, runtimeDir) {
	const sourceDir = path.join(rootDir, library.path);
	const { version, license } = JSON.parse(fs.readFileSync(path.join(sourceDir, 'package.json'), 'utf8'));

	if (version !== library.version) {
		throw new Error(`${library.path} is ${version}, package-lock.json has ${library.version}. Run "npm ci".`);
	}

	// Libraries below a library are on the list themselves.
	const nestedLibraries = path.join(sourceDir, 'node_modules');
	fs.cpSync(sourceDir, path.join(runtimeDir, library.path), {
		recursive: true,
		filter: (source) => {
			const fileInLibrary = toPosixPath(path.relative(sourceDir, source));

			if (source === nestedLibraries) {
				return false;
			}
			return (
				!LEAVE_OUT_UNNEEDED_FILES || fs.statSync(source).isDirectory() || !getOmittedKind(fileInLibrary)
			);
		},
	});

	return license;
}

/**
 * Follows every reference in the shipped code, also in code that rarely runs, and fails
 * when it leads to a file that was left out.
 */
function assertNothingIsMissing(runtimeDir, libraries) {
	const missing = [];
	const unreviewed = [];
	const shippedFolders = libraries.map((library) => `${library.path}/`);

	for (const filePath of listFiles(runtimeDir).filter((name) => /\.c?js$/.test(name))) {
		const file = toPosixPath(path.relative(runtimeDir, filePath));
		// Resolve in the complete installation. Our own code finds libraries from the root.
		const original = createRequire(path.join(rootDir, file.startsWith('node_modules/') ? file : 'package.json'));
		const { names, computed } = findModuleReferences(fs.readFileSync(filePath, 'utf8'));

		if (computed.length > 0 && !REVIEWED_COMPUTED_REFERENCES.has(file)) {
			unreviewed.push(`${file}: ${computed.join(', ')}`);
		}

		for (const name of names) {
			if (isBuiltin(name) || (name.startsWith('.') && !file.startsWith('node_modules/'))) {
				continue;
			}

			let target;
			try {
				target = toPosixPath(path.relative(rootDir, original.resolve(name)));
			} catch {
				// An optional package that isn't installed. The library handles that itself.
				continue;
			}

			const belongsToLibrary = shippedFolders.some((folder) => target.startsWith(folder));
			if (belongsToLibrary && !fs.existsSync(path.join(runtimeDir, target))) {
				missing.push(`${file} needs ${target}`);
			}
		}
	}

	if (missing.length > 0) {
		throw new Error(`The package leaves out files that its code loads:\n${missing.join('\n')}`);
	}
	if (unreviewed.length > 0) {
		throw new Error(
			`Check which files these calls load, then add them to REVIEWED_COMPUTED_REFERENCES:\n${unreviewed.join('\n')}`,
		);
	}
}

/** n8n loads the files named in package.json. They only point to the runtime folder. */
function writeEntryPoint(distPath, runtimeDir) {
	const entryPoint = path.join(rootDir, distPath);
	const target = path.join(runtimeDir, path.relative('dist', distPath));

	if (!fs.existsSync(target)) {
		throw new Error(`n8n entry point has no compiled file: ${distPath}`);
	}

	const request = toPosixPath(path.relative(path.dirname(entryPoint), target));
	fs.mkdirSync(path.dirname(entryPoint), { recursive: true });
	fs.writeFileSync(entryPoint, `module.exports = require('${request}');\n`, 'utf8');
}

function watch(runtimeDir) {
	const compiler = spawn(
		process.execPath,
		[require.resolve('typescript/bin/tsc'), '--watch', '--preserveWatchOutput', '--outDir', runtimeDir],
		{ cwd: rootDir, stdio: 'inherit' },
	);

	compiler.on('exit', (code) => process.exit(code ?? 0));
	for (const signal of ['SIGINT', 'SIGTERM']) {
		process.on(signal, () => compiler.kill(signal));
	}
}

function main() {
	const compiledFiles = listFiles(compiledDir);
	assertEverythingShips(compiledFiles);

	fs.cpSync(compiledDir, stagingDir, { recursive: true });
	const libraries = collectLibraries(lockPackages, pkg.shippedLibraries).map((library) => ({
		...library,
		license: copyLibrary(library, stagingDir),
	}));
	if (LEAVE_OUT_UNNEEDED_FILES) {
		assertNothingIsMissing(stagingDir, libraries);
	}

	const runtimeDir = path.join(distDir, getRuntimeFolderName(stagingDir));
	fs.mkdirSync(distDir, { recursive: true });
	fs.renameSync(stagingDir, runtimeDir);
	for (const distPath of [...pkg.n8n.nodes, ...pkg.n8n.credentials]) {
		writeEntryPoint(distPath, runtimeDir);
	}
	fs.writeFileSync(
		path.join(distDir, 'shipped-libraries.json'),
		`${JSON.stringify(
			{ folder: path.basename(runtimeDir), unneededFilesLeftOut: LEAVE_OUT_UNNEEDED_FILES, libraries },
			null,
			2,
		)}\n`,
		'utf8',
	);

	console.log(`Assembled ${path.basename(runtimeDir)} with ${libraries.length} libraries.`);

	if (process.argv.includes('--watch')) {
		watch(runtimeDir);
	}
}

try {
	main();
} catch (error) {
	console.error(`Assembling the package failed: ${error.message}`);
	process.exit(1);
}
