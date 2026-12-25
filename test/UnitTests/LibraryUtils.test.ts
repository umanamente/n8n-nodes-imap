const {
	collectLibraries,
	findInstalledPath,
	findModuleReferences,
	findUnshippedPackages,
	findVulnerableLibraries,
	getOmittedKind,
	getPackageName,
} = require('../../scripts/library-utils');

describe('library-utils', () => {
	const lockPackages = {
		'': { name: 'n8n-nodes-imap' },
		'node_modules/imapflow': {
			version: '2.15.2',
			integrity: 'sha512-imapflow',
			dependencies: { libmime: '5.4.3', '@zone-eu/mailsplit': '5.4.33' },
		},
		'node_modules/imapflow/node_modules/libmime': {
			version: '5.4.3',
			integrity: 'sha512-libmime-old',
			dependencies: { libqp: '3.0.2' },
		},
		'node_modules/libmime': {
			version: '5.6.5',
			integrity: 'sha512-libmime-new',
			dependencies: { libqp: '3.0.2' },
		},
		'node_modules/libqp': { version: '3.0.2', integrity: 'sha512-libqp' },
		'node_modules/@zone-eu/mailsplit': {
			version: '5.4.33',
			integrity: 'sha512-mailsplit',
			dependencies: { libmime: '5.6.5' },
			optionalDependencies: { fast: '1.0.0', missing: '1.0.0' },
		},
		'node_modules/fast': { version: '1.0.0', integrity: 'sha512-fast' },
		'node_modules/jest': { version: '30.0.0', integrity: 'sha512-jest' },
	};

	describe('getPackageName', () => {
		it('drops the path inside the package and keeps the scope', () => {
			expect(getPackageName('nodemailer/lib/addressparser')).toBe('nodemailer');
			expect(getPackageName('@zone-eu/mailsplit/lib/x')).toBe('@zone-eu/mailsplit');
			expect(getPackageName('he')).toBe('he');
		});
	});

	describe('findInstalledPath', () => {
		it('prefers the nearest copy, like Node.js does', () => {
			expect(findInstalledPath(lockPackages, 'node_modules/imapflow', 'libmime')).toBe(
				'node_modules/imapflow/node_modules/libmime',
			);
			expect(findInstalledPath(lockPackages, 'node_modules/@zone-eu/mailsplit', 'libmime')).toBe(
				'node_modules/libmime',
			);
			expect(findInstalledPath(lockPackages, '', 'libmime')).toBe('node_modules/libmime');
		});

		it('walks up from a nested library to the top', () => {
			expect(
				findInstalledPath(lockPackages, 'node_modules/imapflow/node_modules/libmime', '@zone-eu/mailsplit'),
			).toBe('node_modules/@zone-eu/mailsplit');
			expect(findInstalledPath(lockPackages, 'node_modules/imapflow/node_modules/libmime', 'none')).toBeNull();
		});
	});

	describe('collectLibraries', () => {
		it('lists the libraries with everything they need, sorted by path', () => {
			const libraries = collectLibraries(lockPackages, ['imapflow', 'libmime']);

			expect(libraries.map(({ path, version }: { path: string; version: string }) => `${path} ${version}`)).toEqual([
				'node_modules/@zone-eu/mailsplit 5.4.33',
				'node_modules/fast 1.0.0',
				'node_modules/imapflow 2.15.2',
				'node_modules/imapflow/node_modules/libmime 5.4.3',
				'node_modules/libmime 5.6.5',
				'node_modules/libqp 3.0.2',
			]);
			expect(libraries[3]).toEqual({
				name: 'libmime',
				version: '5.4.3',
				path: 'node_modules/imapflow/node_modules/libmime',
				integrity: 'sha512-libmime-old',
			});
		});

		it('fails when the lock file does not have a library', () => {
			expect(() => collectLibraries(lockPackages, ['pino'])).toThrow(
				'pino, needed by the node, is not in package-lock.json',
			);
			expect(() =>
				collectLibraries({ 'node_modules/a': { version: '1.0.0', dependencies: { b: '1.0.0' } } }, ['a']),
			).toThrow('b, needed by node_modules/a, is not in package-lock.json');
		});
	});

	describe('getOmittedKind', () => {
		it.each([
			['lib/imap-flow.d.ts', 'types'],
			['index.d.mts', 'types'],
			['lib/x.js.map', 'source maps'],
			['README.md', 'documentation'],
			['docs/api.js', 'documentation'],
			['test/basic.test.js', 'tests'],
			['benchmarks/run.js', 'tests'],
			['dist/esm/libmime.js', 'ES modules'],
			['esm/index.js', 'ES modules'],
			['lib/worker.mjs', 'ES modules'],
		])('leaves out %s', (fileInLibrary, kind) => {
			expect(getOmittedKind(fileInLibrary)).toBe(kind);
		});

		it.each([
			'package.json',
			'lib/imap-flow.js',
			'dist/cjs/libmime.js',
			'encodings/tables/cp936.json',
			// The name of a folder inside the code says nothing about its purpose.
			'lib/test/index.js',
			'lib/docs.js',
			'test.js',
			'LICENSE',
			'LICENSE.md',
			'docs/LICENSE.txt',
		])('ships %s', (fileInLibrary) => {
			expect(getOmittedKind(fileInLibrary)).toBeNull();
		});
	});

	describe('findModuleReferences', () => {
		it('separates fixed module names from computed ones', () => {
			const source = `
				const a = require("a"); const again = require('a'); require.resolve(\`b\`);
				if (rare) { import( './c.js' ); }
				require(name); require('./tables/' + name); import(\`./\${name}.js\`);`;

			expect(findModuleReferences(source)).toEqual({
				names: ['a', 'b', './c.js'],
				computed: ['require(name)', "require('./tables/' + name)", 'import(`./${name}.js`)'],
			});
		});
	});

	describe('findUnshippedPackages', () => {
		const isBuiltin = (name: string) => ['fs', 'node:tls', 'stream/promises'].includes(name);

		it('accepts built-in modules, relative files and shipped packages', () => {
			const source = `
				const a = require("fs"); const b = require('node:tls'); const c = require("stream/promises");
				const d = require("./utils/X"); const e = require("imapflow");
				const f = require("nodemailer/lib/addressparser"); const g = require("@zone-eu/mailsplit");`;

			expect(
				findUnshippedPackages([source], ['imapflow', 'nodemailer', '@zone-eu/mailsplit'], isBuiltin),
			).toEqual([]);
		});

		it('names each package that would be missing on a server', () => {
			expect(
				findUnshippedPackages(
					['require("lodash/get"); require("lodash");', 'await import("@scope/late/file");'],
					['imapflow'],
					isBuiltin,
				),
			).toEqual(['@scope/late', 'lodash']);
		});
	});

	describe('findVulnerableLibraries', () => {
		const libraries = [
			{ name: 'imapflow', version: '2.15.2', path: 'node_modules/imapflow' },
			{ name: 'libmime', version: '5.6.5', path: 'node_modules/libmime' },
		];
		const advisory = (severity: string, title: string) => ({
			severity,
			title,
			url: `https://github.com/advisories/${title}`,
			range: '<99',
		});

		it('reports the advisories of a shipped library', () => {
			const report = {
				vulnerabilities: {
					libmime: {
						via: [advisory('high', 'GHSA-high'), advisory('low', 'GHSA-low'), null],
						nodes: ['node_modules/other/node_modules/libmime', 'node_modules/libmime'],
					},
				},
			};

			expect(findVulnerableLibraries(report, libraries)).toEqual([
				{
					name: 'libmime',
					version: '5.6.5',
					path: 'node_modules/libmime',
					advisories: [
						{ severity: 'high', title: 'GHSA-high', url: 'https://github.com/advisories/GHSA-high' },
						{ severity: 'low', title: 'GHSA-low', url: 'https://github.com/advisories/GHSA-low' },
					],
				},
			]);
			expect(findVulnerableLibraries(report, libraries, 'high')[0].advisories).toHaveLength(1);
			expect(findVulnerableLibraries(report, libraries, 'critical')).toEqual([]);
		});

		it('ignores other installed copies, other packages and packages that only depend on an affected one', () => {
			const report = {
				vulnerabilities: {
					libmime: { via: [advisory('high', 'GHSA-a')], nodes: ['node_modules/other/node_modules/libmime'] },
					minimatch: { via: [advisory('high', 'GHSA-b')], nodes: ['node_modules/minimatch'] },
					imapflow: { via: ['minimatch'], nodes: ['node_modules/imapflow'] },
					broken: {},
				},
			};

			expect(findVulnerableLibraries(report, libraries)).toEqual([]);
			expect(findVulnerableLibraries({ vulnerabilities: { x: { nodes: ['node_modules/imapflow'] } } }, libraries)).toEqual([]);
			expect(findVulnerableLibraries({}, libraries)).toEqual([]);
		});

		it('refuses an unknown severity', () => {
			expect(() => findVulnerableLibraries({}, libraries, 'severe')).toThrow('Unknown severity: severe');
		});
	});

	it('finds every library of this package in its own lock file', () => {
		const pkg = require('../../package.json');
		const libraries = collectLibraries(require('../../package-lock.json').packages, pkg.shippedLibraries);

		expect(libraries.map(({ name }: { name: string }) => name)).toEqual(expect.arrayContaining(pkg.shippedLibraries));
		expect(libraries.every(({ integrity }: { integrity?: string }) => integrity?.startsWith('sha512-'))).toBe(true);
		expect(pkg.dependencies).toBeUndefined();
	});
});
