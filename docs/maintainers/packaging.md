[Maintainer resources](README.md)

# Packaging and updates

The published package contains the node, the credentials and their own copies of every library they use. It has no `dependencies` in `package.json`, so n8n installs nothing next to it.

This page explains why, what the build does and which rules keep updates working.

## Why the libraries ship with the node

n8n updates a community package inside its running process:

1. It replaces the files in `<n8n data folder>/nodes/node_modules/n8n-nodes-imap` and runs `npm install` there, without a lock file.
2. It forgets the modules it loaded from that folder.
3. It loads the node again.

Node.js remembers where it found each module for as long as the process runs, and step 2 doesn't clear that memory. If a library sits at another place after the update, or its main file has another name, Node.js looks at the old place and the load fails. n8n shows `The specified package could not be loaded`. It then restores the old files, but the process now holds a mix of old and new modules. In a test on n8n 2.38.7, **Get Many** returned no emails after such a failed update until n8n was restarted.

This happened with releases that had `dependencies`:

| Update | Result |
| --- | --- |
| 3.0.1, installed in September 2026, to 3.1.0 | Fails. `libmime` renamed its main file between the versions that npm installed for the two releases. |
| 3.0.1 to a build that names `libmime` in its own `dependencies` | Fails. npm no longer puts a copy of `libmime` under `imapflow`. |
| Uninstall the package and install 3.1.0, in an n8n process that loaded that 3.0.1 before | Fails for the same reason. |

The package can't control where npm puts a library, and without a lock file every installation gets the library versions of its day. Shipping the libraries removes both problems: every release has its own folder, so no path of an older release is used again, and every installation runs the library versions that the tests ran.

## What is in the package

```
dist/
  nodes/Imap/Imap.node.js                          one line that loads the runtime folder
  nodes/Imap/node-imap-icon.svg
  credentials/ImapCredentials.credentials.js       one line that loads the runtime folder
  shipped-libraries.json                           list of the libraries
  runtime-<version>-<checksum>/
    nodes/, credentials/                           the compiled node
    node_modules/                                  the libraries, with the files published on npm
```

n8n loads the two files that `n8n.nodes` and `n8n.credentials` in `package.json` name. Their paths never change. Everything they load is in the runtime folder.

The name of the runtime folder contains the version and a checksum of its content. Any change of the node or of a library gives a new name, so a running n8n never looks for a new file at an old path.

`shipped-libraries.json` lists the name, version, license, folder and npm checksum of each library.

### Files that are left out

The files of a library are copied without changes, but not all of them. Node.js never loads these kinds when n8n loads the node, and they make up more than half of the size:

| Left out | How the build recognises it |
| --- | --- |
| Types and source maps | `.ts`, `.map` |
| Documentation | `.md`, a top folder `doc` or `docs` |
| Tests, benchmarks and examples | A top folder with such a name, for example `test` |
| ES modules, a second copy of the code for `import` | `.mjs`, a folder `esm` at the top or in `dist`, `build` or `lib` |

License files always stay. The rules are in `getOmittedKind()` in `scripts/library-utils.js`. They go by the kind of file, so an update of a library needs no change.

After copying, the build follows every `require()` and `import()` in the shipped code, also in code that rarely runs. It fails when a reference leads to a file that was left out. It can't follow a name that the code computes while it runs, such as `require(name)`. When a library contains a new call like that, the build stops and shows it. Find out which files the call loads, then add the file to `REVIEWED_COMPUTED_REFERENCES` in `scripts/assemble-package.js`.

### Ship complete libraries instead

If a library fails because a file is missing, switch the filter off. This gives a working release while you look for the cause:

1. Set `LEAVE_OUT_UNNEEDED_FILES` to `false` at the top of `scripts/assemble-package.js`.
2. Run `npm run build`. `dist/shipped-libraries.json` now says `"unneededFilesLeftOut": false`.
3. Run `npm run test:package`, and `npm run verify:shipped-libraries` on the packed tarball. The second one now expects every file that is on npm.

The unpacked package grows from about 3.6 MB to 7.7 MB. Nothing else changes for users. The folder gets a new checksum, so updates in both directions work without a restart of n8n.

## What the build does

`npm run build` runs these steps:

1. `scripts/clean-dist.js` removes `dist` and `.build`.
2. `tsc` checks the types and compiles the sources to `.build/compiled`.
3. `scripts/assemble-package.js` creates the runtime folder. It starts with the libraries in `shippedLibraries` of `package.json`, follows their dependencies through `package-lock.json` and copies each one from `node_modules`, without the [files that are left out](#files-that-are-left-out). `n8n-workflow` isn't copied, n8n provides it.
4. `scripts/copy-icons.js` copies the icons.

`npm run dev` builds once and then keeps the compiled files in `dist` up to date while you edit.

The copies aren't in git. `dist` is created by the build.

## Rules

1. **Keep `dependencies` empty.** Add a library to `devDependencies` and to `shippedLibraries`. `scripts/verify-package.js` fails when `dependencies` has an entry, and the build fails when the code loads a package that isn't in `shippedLibraries`.
2. **`package-lock.json` decides which library version ships.** To ship a newer version, update the lock file and run the tests.
3. **Don't change files of a library.** `verify:shipped-libraries` compares them with npm. To fix a library, send the fix to its authors or work around it in our code.
4. **Don't add a library with a native add-on or without CommonJS files.** A native add-on is built for one platform, and a copy works only there. A library that has only ES modules loses its code with the rules above, and the build reports it.
5. **Check the license of a new library.** All current ones use MIT, MIT-0, ISC or a dual license that includes MIT.
6. **Don't move or rename the two entry files.** A running n8n remembers their paths like any other module path.

## Checks

| Command | What it checks | In CI |
| --- | --- | --- |
| `npm run verify:package` | Builds, then checks the entry files, the empty `dependencies` and that the package loads. | Test, both release jobs |
| `npm run audit:shipped-libraries` | No shipped library has a known security advisory. `npm audit --omit=dev` doesn't see them, because they are development dependencies. Needs a build. | Test, both release jobs |
| `npm run verify:shipped-libraries -- <tarball>` | Every library file in the tarball is identical to the one on npm, only the kinds of files listed above are missing, and each download matches the checksum in `package-lock.json`. | Test |
| `npm run test:package` | Runs the GreenMail and Dovecot tests and the contract tests against `dist` instead of the sources. Needs a build and Docker. | Test |
| `npm run verify:in-place-update -- <tarball> <version>...` | Replays the update that n8n does, in one process, from each given release to the tarball. | Test |
| `node scripts/verify-consumer-package.js <folder>` | The installed package contains its libraries, installs none and loads with the `n8n-workflow` of the target n8n version. | Test, for each supported n8n version |

To check a package by hand:

```bash
npm run build
npm pack
npm run verify:shipped-libraries -- n8n-nodes-imap-<version>.tgz
npm run verify:in-place-update -- n8n-nodes-imap-<version>.tgz 3.0.1@2026-09-14 3.1.0 latest
```

A version with a date, such as `3.0.1@2026-09-14`, is installed with the libraries that were current on that day, like an installation from back then. Without a date it gets the newest libraries. `latest` is the newest stable release on npm.

The update check fails for a package that has `dependencies`. With 3.1.0-5-g78c6e39-beta as the tarball it reports the `libmime` error from the table above.

## After a failed update

If a user reports `The specified package could not be loaded` after an update to 3.1.0 or to an older release, the fix on their side is to restart n8n and install the release again. A restart also clears the mix of old and new modules that a failed update leaves behind.
