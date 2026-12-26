const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

// Checks that n8n can replace an installed release of this package with a new one
// without a restart. n8n does it inside its running process: it installs the new
// files into the same folder, forgets the modules it loaded from there and loads
// the package again. Node.js keeps the paths it resolved before, so a library that
// moved inside node_modules is looked up at its old place and the update fails
// with "The specified package could not be loaded".
//
// Usage:
//   node scripts/verify-in-place-update.js <new-tarball> <from-version>[@<date>] ...
//
// <date> installs the old release with the libraries that were current on that day,
// like an installation that was made back then. Without it the newest ones are used.

const PACKAGE_NAME = 'n8n-nodes-imap';
// The arguments n8n passes to npm when it installs a community package.
const N8N_INSTALL_ARGUMENTS = [
	'install',
	'--audit=false',
	'--fund=false',
	'--bin-links=false',
	'--install-strategy=shallow',
	'--ignore-scripts=true',
	'--package-lock=false',
];

const rootDir = path.resolve(__dirname, '..');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function runNpm(args, cwd) {
	return execFileSync(npmCommand, args, {
		cwd,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'inherit'],
		// Node.js starts a .cmd file only through a shell.
		shell: process.platform === 'win32',
	});
}

/** Unpacks a tarball and installs its libraries the way n8n does. */
function installLikeN8n(tarballPath, packageDirectory, before) {
	fs.rmSync(packageDirectory, { recursive: true, force: true });
	fs.mkdirSync(packageDirectory, { recursive: true });
	execFileSync('tar', ['-xzf', tarballPath, '-C', packageDirectory, '--strip-components=1']);

	// n8n removes these sections before it runs npm.
	const manifestPath = path.join(packageDirectory, 'package.json');
	const { devDependencies, peerDependencies, optionalDependencies, ...manifest } = JSON.parse(
		fs.readFileSync(manifestPath, 'utf8'),
	);
	fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

	runNpm(before ? [...N8N_INSTALL_ARGUMENTS, `--before=${before}`] : N8N_INSTALL_ARGUMENTS, packageDirectory);
}

function prepareScenario(workDirectory, newTarball, scenario) {
	const [version, before] = scenario.split('@');
	const scenarioDirectory = path.join(workDirectory, scenario.replace(/[^\w.-]/g, '_'));
	const downloadDirectory = path.join(scenarioDirectory, 'download');
	fs.mkdirSync(downloadDirectory, { recursive: true });

	const tarballName = runNpm(['pack', `${PACKAGE_NAME}@${version}`, '--quiet'], downloadDirectory).trim();
	const previousDirectory = path.join(scenarioDirectory, 'previous');
	const nextDirectory = path.join(scenarioDirectory, 'next');

	installLikeN8n(path.join(downloadDirectory, tarballName), previousDirectory, before);
	installLikeN8n(newTarball, nextDirectory);

	return {
		previousDirectory,
		nextDirectory,
		// n8n keeps community packages in <its data folder>/nodes/node_modules.
		installedDirectory: path.join(scenarioDirectory, 'nodes', 'node_modules', PACKAGE_NAME),
	};
}

/** Runs inside a fresh process, because the paths Node.js remembers live as long as the process. */
function replaceInsideOneProcess(installedDirectory, previousDirectory, nextDirectory) {
	// n8n creates the node in a separate context that only has require.
	const context = vm.createContext({ require });
	const load = () => {
		const manifest = JSON.parse(fs.readFileSync(path.join(installedDirectory, 'package.json'), 'utf8'));
		const entries = [
			[manifest.n8n.nodes[0], 'Imap'],
			[manifest.n8n.credentials[0], 'ImapCredentials'],
		];

		for (const [relativePath, className] of entries) {
			const filePath = path.join(installedDirectory, relativePath).replace(/\\/g, '/');
			new vm.Script(`new (require(${JSON.stringify(filePath)}).${className})()`).runInContext(context);
		}

		return manifest.version;
	};
	const install = (sourceDirectory) => {
		fs.rmSync(installedDirectory, { recursive: true, force: true });
		fs.cpSync(sourceDirectory, installedDirectory, { recursive: true });
	};

	install(previousDirectory);
	const previousVersion = load();

	install(nextDirectory);
	// n8n forgets the modules it loaded from the package folder, and nothing else.
	for (const filePath of Object.keys(require.cache)) {
		if (filePath.startsWith(installedDirectory)) {
			delete require.cache[filePath];
		}
	}
	const nextVersion = load();

	console.log(`Replaced ${previousVersion} with ${nextVersion} inside one process.`);
}

function main() {
	const args = process.argv.slice(2);

	if (args[0] === '--replace') {
		replaceInsideOneProcess(args[1], args[2], args[3]);
		return;
	}

	const [newTarballArgument, ...scenarios] = args;
	if (!newTarballArgument || scenarios.length === 0) {
		throw new Error('Usage: verify-in-place-update.js <new-tarball> <from-version>[@<date>] ...');
	}

	const newTarball = path.resolve(newTarballArgument);
	const workDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'imap-in-place-update-'));
	// n8n lets community packages load n8n-workflow from its own installation.
	const nodePath = [path.join(rootDir, 'node_modules'), process.env.NODE_PATH]
		.filter(Boolean)
		.join(path.delimiter);
	const failed = [];

	try {
		for (const scenario of scenarios) {
			console.log(`\nUpdate from ${scenario}:`);
			const directories = prepareScenario(workDirectory, newTarball, scenario);

			try {
				execFileSync(
					process.execPath,
					[
						__filename,
						'--replace',
						directories.installedDirectory,
						directories.previousDirectory,
						directories.nextDirectory,
					],
					{ stdio: 'inherit', env: { ...process.env, NODE_PATH: nodePath } },
				);
			} catch {
				failed.push(scenario);
			}
		}
	} finally {
		fs.rmSync(workDirectory, { recursive: true, force: true });
	}

	if (failed.length > 0) {
		throw new Error(`n8n could not load the new package after an update from: ${failed.join(', ')}`);
	}

	console.log('\nIn-place update verification passed.');
}

try {
	main();
} catch (error) {
	console.error(`In-place update verification failed: ${error.message}`);
	process.exit(1);
}
