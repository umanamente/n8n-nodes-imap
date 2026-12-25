# AI Agents & Copilot Guide

This file provides quick guidance for AI agents and GitHub Copilot working on the n8n-nodes-imap project.

## 📚 First, Read the Contributing Guide

**Before making any changes, always check `CONTRIBUTING.md` for complete setup instructions, project structure, and development guidelines.**

For GitHub issue triage, agents **must** also read [`docs/ai/issue-triage.md`](docs/ai/issue-triage.md).

## Keep documentation in sync

For every code change, bug fix or new feature, agents **must** review the relevant sections of the [project README](README.md) and [documentation](docs/README.md). Check the [user guides](docs/users/README.md), [workflows](docs/users/common-workflows/README.md) and [maintainer guides](docs/maintainers/README.md) that cover the change.

- Update affected pages in the same PR. Check field names, defaults, when settings appear, inputs, outputs, errors and examples against the implementation. If the existing text is still accurate, leave it as it is.
- For every new feature, add documentation in the same plain English and Markdown style as the surrounding guides. Add a section to the relevant page or create a new page and link it from the guide. Show what the feature does, how to use it and how to check the result with a working example.
- For a new operation, add `docs/users/operations/<resource>/<operation>/README.md`. Follow a neighboring operation guide and link the page from its resource index and the operations table in the project README.
- Verify changed examples, expressions and links before finishing. Use test messages and remove private data from sample output.

## 🎯 Quick Reference for AI Agents

### Project Structure
- **Node entry point**: `nodes/Imap/Imap.node.ts`
- **Operations**: `nodes/Imap/operations/{resource}/functions/`
- **Tests**: `test/UnitTests/`, `test/SharedImap/`, `test/WithGreenmail/`, `test/WithDovecot/`, `test/WithImapflowMock/`
- **Credentials**: `credentials/ImapCredentials.credentials.ts`

### Key Commands
```bash
npm install          # Install dependencies
npm run build        # Build the project
npm test            # Run all tests
npm run test:watch  # Run tests in watch mode
```

### Adding New Operations
1. Create the function in `nodes/Imap/operations/{resource}/functions/`.
2. Register it in `nodes/Imap/operations/{resource}/OperationsList.ts`.
3. Give it an `action`, a `description` and an `effect`, and follow the [compatibility and AI agent safety rules](docs/maintainers/compatibility.md). They also apply when you add a parameter or change a default.
4. Add comprehensive tests.
5. Follow the [documentation rules](#keep-documentation-in-sync) to add the operation guide and update related pages.

### Commit Convention
Use Angular convention:
- `feat(scope): description` - New features
- `fix(scope): description` - Bug fixes
- `docs: description` - Documentation changes
- `test(scope): description` - Test additions/updates

### Important Notes
- ❌ **Never** update version numbers or `CHANGELOG.md` manually
- ❌ **Never** add a library to `dependencies` in `package.json`. Libraries ship inside `dist`: add them to `devDependencies` and `shippedLibraries` and follow [Packaging and updates](docs/maintainers/packaging.md)
- ✅ **Always** include tests for new functionality
- ✅ **Follow** existing code patterns and structure
- ✅ **Check** `CONTRIBUTING.md` for complete guidelines

### Resources
- Email operations: Handle email reading, searching, downloading
- Mailbox operations: Handle mailbox management, folder operations
