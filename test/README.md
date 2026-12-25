# Test Directory

This directory contains all Jest tests for the n8n-nodes-imap project.

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage

# Run the real IMAP server tests against the built package (after npm run build)
npm run test:package
```

`npm test` runs the TypeScript sources. The published package holds the compiled node with its own copies of the libraries, so `npm run test:package` repeats the GreenMail, Dovecot and contract tests with the node class taken from `dist`. See [Packaging and updates](../docs/maintainers/packaging.md).

## Real IMAP integration tests

`WithGreenmail` (GreenMail 2.1.7) and `WithDovecot` (Dovecot 2.3.21) use real Docker servers. The same scenarios in `SharedImap/EmailTransfer.ts` execute the n8n node and independently inspect stored messages through IMAP on each server. Thin project entry points provide the credentials for isolated synthetic test accounts. Existing GreenMail API and sequential tests stay in `WithGreenmail`.

The shared scenarios cover EML download, Append Email, binary fidelity for 8-bit messages and large MIME attachments, original and fallback INTERNALDATE, standard flags, keywords and flag overrides, cross-account transfers, Copy, Move, Set Flags and invalid inputs or missing mailboxes. Both pinned servers support custom keywords and UIDPLUS, so those assertions apply to both. Server-managed flags such as `\Recent` may vary. The tests assert the presence or absence of the user-selectable flags independently.

`SharedImap/AgentSafety.ts` runs on both servers too. It plays an AI model that follows a hostile message and checks that the limits set in the node hold: ranges and oversized lists in **Email UID** are refused, changes touch exactly the listed messages, missing messages are reported, hidden text doesn't reach the result and nodes of version 1 keep their behaviour. See [Compatibility and AI agent safety](../docs/maintainers/compatibility.md).

```bash
# One server at a time
npm test -- --selectProjects WithGreenmail
npm test -- --selectProjects WithDovecot

# Only the common tests on both servers
npm test -- --selectProjects WithGreenmail WithDovecot --testPathPatterns EmailTransfer

# All non-container projects (works without Docker)
npm test -- --ignoreProjects WithGreenmail WithDovecot
```

Alternatively, set `SKIP_GREENMAIL_TESTS=true` and/or `SKIP_DOVECOT_TESTS=true` to skip container startup and the tests that require those servers. In PowerShell use `$env:SKIP_GREENMAIL_TESTS = 'true'` and `$env:SKIP_DOVECOT_TESTS = 'true'`.

Docker needs to be running. The setup uses unique container names, publishes only required ports on loopback, and waits for an authenticated IMAP session. Teardown removes the containers created by that run and their anonymous volumes. No manual setup, external credentials, or mail data are required. If a test process is forcibly interrupted, use `docker ps -a` to identify and remove only that run's `n8n-imap-greenmail-*` or `n8n-imap-dovecot-*` container using `docker rm -f -v <container-id>`.

The GitHub Actions coverage run includes both server projects. Stable releases require the successful Test workflow, and the beta release workflow runs the same coverage command before publishing.

## Writing Tests

Tests should follow these conventions:
- Use `.test.ts` or `.spec.ts` suffix for test files
- Place tests in subdirectories that mirror the source structure
- Use descriptive test names that explain what is being tested
