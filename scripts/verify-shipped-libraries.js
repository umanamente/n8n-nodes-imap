const fs = require('fs');
const os = require('os');
const path = require('path');
const { createHash } = require('crypto');
const { execFileSync } = require('child_process');
const { getOmittedKind } = require('./library-utils');

// Proves that the libraries inside a packed node are the files their authors published:
// downloads each one from npm, checks it against the checksum in package-lock.json and
// compares every file with the copy in the package. Only the kinds of files that the
// build leaves out may be missing.
//
// Usage: node scripts/verify-shipped-libraries.js <package-tarball>

const rootDir = path.resolve(__dirname, '..');
const lockPackages = JSON.parse(fs.readFileSync(path.join(rootDir, 'package-lock.json'), 'utf8')).packages;

function unpack(tarball, directory) {
	fs.mkdirSync(directory, { recursive: true });
	execFileSync('tar', ['-xzf', tarball, '-C', directory, '--strip-components=1']);
}

function readFiles(directory, ignoredDirectory) {
	const files = new Map();

	for (const entry of fs.readdirSync(directory, { recursive: true, withFileTypes: true })) {
		const filePath = path.join(entry.parentPath, entry.name);
		if (entry.isFile() && !filePath.startsWith(ignoredDirectory + path.sep)) {
			files.set(path.relative(directory, filePath).replace(/\\/g, '/'), fs.readFileSync(filePath));
		}
	}

	return files;
}

function findDifferences(published, shipped, unneededFilesLeftOut) {
	const names = new Set([...published.keys(), ...shipped.keys()]);

	return [...names].filter((name) => {
		const [left, right] = [published.get(name), shipped.get(name)];

		if (unneededFilesLeftOut && getOmittedKind(name)) {
			return Boolean(right);
		}
		return !left || !right || !left.equals(right);
	});
}

function main() {
	const tarball = process.argv[2];
	if (!tarball) {
		throw new Error('Usage: verify-shipped-libraries.js <package-tarball>');
	}

	const workDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'imap-shipped-libraries-'));

	try {
		const packageDirectory = path.join(workDirectory, 'package');
		unpack(path.resolve(tarball), packageDirectory);

		const { folder, unneededFilesLeftOut, libraries } = JSON.parse(
			fs.readFileSync(path.join(packageDirectory, 'dist', 'shipped-libraries.json'), 'utf8'),
		);
		const specifiers = [...new Set(libraries.map(({ name, version }) => `${name}@${version}`))];
		const windows = process.platform === 'win32';
		const downloads = JSON.parse(
			execFileSync(windows ? 'npm.cmd' : 'npm', ['pack', '--json', '--ignore-scripts', ...specifiers], {
				cwd: workDirectory,
				encoding: 'utf8',
				maxBuffer: 64 * 1024 * 1024,
				stdio: ['ignore', 'pipe', 'ignore'],
				shell: windows,
			}),
		);
		let fileCount = 0;

		for (const library of libraries) {
			const label = `${library.name}@${library.version}`;
			const download = downloads.find(({ name, version }) => name === library.name && version === library.version);
			if (!download) {
				throw new Error(`npm did not return ${label}`);
			}

			const downloadPath = path.join(workDirectory, download.filename);
			const checksum = `sha512-${createHash('sha512').update(fs.readFileSync(downloadPath)).digest('base64')}`;
			if (checksum !== lockPackages[library.path]?.integrity) {
				throw new Error(`${label} from npm does not match the checksum in package-lock.json`);
			}

			const publishedDirectory = path.join(workDirectory, 'published', library.path);
			const shippedDirectory = path.join(packageDirectory, 'dist', folder, library.path);
			unpack(downloadPath, publishedDirectory);

			const published = readFiles(publishedDirectory, path.join(publishedDirectory, 'node_modules'));
			const shipped = readFiles(shippedDirectory, path.join(shippedDirectory, 'node_modules'));
			const differences = findDifferences(published, shipped, unneededFilesLeftOut);
			if (differences.length > 0) {
				throw new Error(`${label} differs from npm: ${differences.slice(0, 5).join(', ')}`);
			}

			fileCount += shipped.size;
		}

		console.log(
			`${libraries.length} libraries with ${fileCount} files are identical to npm` +
				`${unneededFilesLeftOut ? ', unneeded files are left out' : ', no file is left out'}.`,
		);
	} finally {
		fs.rmSync(workDirectory, { recursive: true, force: true });
	}
}

try {
	main();
} catch (error) {
	console.error(`Library verification failed: ${error.message}`);
	process.exit(1);
}
