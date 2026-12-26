// Runs tests against the built package in dist, the files n8n loads. The regular run
// tests the TypeScript sources with the libraries of this checkout, so it cannot notice
// a library that is missing from dist. Build first: npm run build. See
// docs/maintainers/packaging.md.
const base = require('./jest.config.js');

// Every import of the node class, however deep the test file sits.
const builtNode = {
  '^(?:\\.\\./)+nodes/Imap/Imap\\.node$': '<rootDir>/dist/nodes/Imap/Imap.node.js',
};

function againstPackage(displayName, overrides = {}) {
  const project = base.projects.find((candidate) => candidate.displayName === displayName);

  return {
    ...project,
    ...overrides,
    displayName: `${overrides.displayName || displayName} (package)`,
    // The regular run hides dist from the module loader.
    modulePathIgnorePatterns: [],
    moduleNameMapper: builtNode,
  };
}

module.exports = {
  maxWorkers: 1,
  projects: [
    // Real IMAP servers: every operation, with the copies of the libraries in dist.
    againstPackage('WithGreenmail'),
    againstPackage('WithDovecot'),
    // What n8n and saved workflows see: properties, defaults and the list of operations.
    againstPackage('UnitTests', {
      displayName: 'NodeContract',
      testMatch: [
        '**/test/UnitTests/NodeContract.test.ts',
        '**/test/UnitTests/agents/OperationRegistry.test.ts',
      ],
    }),
  ],
};
