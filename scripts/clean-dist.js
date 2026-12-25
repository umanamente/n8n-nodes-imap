const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

// dist is what gets published, .build holds the compiler output that goes into it.
for (const directoryName of ['dist', '.build']) {
	const directory = path.resolve(rootDir, directoryName);

	if (path.dirname(directory) !== rootDir || path.basename(directory) !== directoryName) {
		throw new Error(`Refusing to clean unexpected build directory: ${directory}`);
	}

	fs.rmSync(directory, { recursive: true, force: true });
}
