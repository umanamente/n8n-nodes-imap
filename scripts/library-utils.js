const NODE_MODULES_SEGMENT = 'node_modules/';
const SEVERITY_ORDER = ['info', 'low', 'moderate', 'high', 'critical'];

/** Returns "@scope/name" or "name" for a module name such as "@scope/name/lib/file". */
function getPackageName(moduleName) {
	return moduleName
		.split('/')
		.slice(0, moduleName.startsWith('@') ? 2 : 1)
		.join('/');
}

/**
 * Finds the installed copy of a library that Node.js would load for a package, given the
 * "packages" map of package-lock.json. The nearest node_modules folder wins.
 */
function findInstalledPath(lockPackages, fromPath, name) {
	let current = fromPath;

	for (;;) {
		const candidate = `${current ? `${current}/` : ''}${NODE_MODULES_SEGMENT}${name}`;

		if (lockPackages[candidate]) {
			return candidate;
		}
		if (!current) {
			return null;
		}

		// "node_modules/a/node_modules/b" continues with "node_modules/a", then with the root.
		const parentEnd = current.lastIndexOf(NODE_MODULES_SEGMENT);
		current = current.slice(0, parentEnd).replace(/\/$/, '');
	}
}

/**
 * Lists the given libraries and everything they need, as installed according to the
 * lock file. Optional dependencies are included when they are installed.
 */
function collectLibraries(lockPackages, libraryNames) {
	const queue = libraryNames.map((name) => ({ name, fromPath: '', optional: false }));
	const libraries = new Map();

	while (queue.length > 0) {
		const { name, fromPath, optional } = queue.shift();
		const libraryPath = findInstalledPath(lockPackages, fromPath, name);

		if (!libraryPath) {
			if (optional) {
				continue;
			}
			throw new Error(`${name}, needed by ${fromPath || 'the node'}, is not in package-lock.json`);
		}
		if (libraries.has(libraryPath)) {
			continue;
		}

		const { version, integrity, dependencies, optionalDependencies } = lockPackages[libraryPath];
		libraries.set(libraryPath, { name, version, path: libraryPath, integrity });

		for (const dependency of Object.keys(dependencies || {})) {
			queue.push({ name: dependency, fromPath: libraryPath, optional: false });
		}
		for (const dependency of Object.keys(optionalDependencies || {})) {
			queue.push({ name: dependency, fromPath: libraryPath, optional: true });
		}
	}

	return [...libraries.values()].sort((left, right) => (left.path < right.path ? -1 : 1));
}

/**
 * Tells which kind of file isn't shipped, or returns null for a file that is. Node.js
 * never loads these files when n8n loads the node with require(). The rules look at the
 * kind of file and not at single names, so they stay valid when a library changes.
 */
function getOmittedKind(fileInLibrary) {
	const segments = fileInLibrary.split('/');
	const fileName = segments[segments.length - 1];
	const topFolder = segments.length > 1 ? segments[0] : '';

	// Licenses require that their text travels with the code.
	if (/^(licen[cs]e|copying|notice)/i.test(fileName)) {
		return null;
	}
	if (/\.[cm]?ts$/.test(fileName)) {
		return 'types';
	}
	if (/\.map$/.test(fileName)) {
		return 'source maps';
	}
	if (/\.(md|markdown)$/i.test(fileName) || /^docs?$/.test(topFolder)) {
		return 'documentation';
	}
	if (/^(tests?|__tests__|benchmarks?|examples?)$/.test(topFolder)) {
		return 'tests';
	}
	if (/\.mjs$/.test(fileName) || /^((dist|build|lib)\/)?esm\//.test(fileInLibrary)) {
		return 'ES modules';
	}

	return null;
}

/** Lists the module names in a source file, and the calls whose module name is computed. */
function findModuleReferences(source) {
	const names = new Set();
	const computed = [];

	for (const [call, argument] of source.matchAll(/\b(?:require(?:\.resolve)?|import)\(\s*([^)\n]+)\)/g)) {
		const literal = /^(["'`])([^"'`$]+)\1\s*$/.exec(argument);

		if (literal) {
			names.add(literal[2]);
		} else {
			computed.push(call);
		}
	}

	return { names: [...names], computed };
}

/**
 * Returns the packages that compiled code loads although they are neither shipped with
 * the node nor provided by n8n. Such code would fail on a server.
 */
function findUnshippedPackages(sources, availablePackages, isBuiltin) {
	const available = new Set(availablePackages);
	const unshipped = new Set();

	for (const source of sources) {
		for (const moduleName of findModuleReferences(source).names) {
			if (moduleName.startsWith('.') || isBuiltin(moduleName) || available.has(getPackageName(moduleName))) {
				continue;
			}
			unshipped.add(getPackageName(moduleName));
		}
	}

	return [...unshipped].sort();
}

/**
 * Picks, from an `npm audit --json` report, the advisories that affect a shipped library.
 *
 * npm also reports every package that merely depends on an affected one. Those entries
 * are skipped: the affected package itself is reported when it ships with the node.
 */
function findVulnerableLibraries(auditReport, libraries, minimumSeverity = 'low') {
	const minimumLevel = SEVERITY_ORDER.indexOf(minimumSeverity);

	if (minimumLevel === -1) {
		throw new Error(`Unknown severity: ${minimumSeverity}`);
	}

	const findings = [];

	for (const { name, version, path } of libraries) {
		const vulnerability = Object.values(auditReport.vulnerabilities || {}).find((candidate) =>
			(candidate.nodes || []).includes(path),
		);
		const advisories = (vulnerability?.via || []).filter(
			(via) => via && typeof via === 'object' && SEVERITY_ORDER.indexOf(via.severity) >= minimumLevel,
		);

		if (advisories.length > 0) {
			findings.push({
				name,
				version,
				path,
				advisories: advisories.map(({ severity, title, url }) => ({ severity, title, url })),
			});
		}
	}

	return findings;
}

module.exports = {
	collectLibraries,
	findInstalledPath,
	findModuleReferences,
	findUnshippedPackages,
	findVulnerableLibraries,
	getOmittedKind,
	getPackageName,
};
