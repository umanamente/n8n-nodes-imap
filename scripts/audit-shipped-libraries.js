const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { findVulnerableLibraries } = require('./library-utils');

// Fails when a library that ships inside dist has a known security advisory. The
// libraries are development dependencies in package.json, so "npm audit --omit=dev"
// doesn't see them. Run the build first.
//
// Usage: node scripts/audit-shipped-libraries.js [--audit-level=low]

const rootDir = path.resolve(__dirname, '..');
const listPath = path.join(rootDir, 'dist', 'shipped-libraries.json');

function main() {
	const levelArgument = process.argv.slice(2).find((argument) => argument.startsWith('--audit-level='));
	const minimumSeverity = levelArgument ? levelArgument.split('=')[1] : 'low';

	if (!fs.existsSync(listPath)) {
		throw new Error('dist/shipped-libraries.json is missing. Run "npm run build" first.');
	}

	const { libraries } = JSON.parse(fs.readFileSync(listPath, 'utf8'));

	// npm exits with 1 when it finds advisories anywhere in the tree, so only the report counts.
	const windows = process.platform === 'win32';
	const audit = spawnSync(windows ? 'npm.cmd' : 'npm', ['audit', '--json'], {
		cwd: rootDir,
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024,
		shell: windows,
	});

	let report;
	try {
		report = JSON.parse(audit.stdout);
	} catch {
		throw new Error(`npm audit returned no report: ${(audit.stderr || audit.stdout || '').trim().slice(0, 500)}`);
	}

	if (!report.vulnerabilities || report.error) {
		throw new Error(`npm audit failed: ${JSON.stringify(report.error || report).slice(0, 500)}`);
	}

	const findings = findVulnerableLibraries(report, libraries, minimumSeverity);

	if (findings.length > 0) {
		for (const finding of findings) {
			console.error(`${finding.name}@${finding.version} (${finding.path})`);
			for (const advisory of finding.advisories) {
				console.error(`  ${advisory.severity}: ${advisory.title} ${advisory.url}`);
			}
		}
		throw new Error(`${findings.length} shipped libraries have known advisories.`);
	}

	console.log(`No known advisories in the ${libraries.length} shipped libraries.`);
}

try {
	main();
} catch (error) {
	console.error(`Library audit failed: ${error.message}`);
	process.exit(1);
}
