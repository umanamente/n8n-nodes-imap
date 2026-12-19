# <img src="nodes/Imap/node-imap-icon.svg"  height="40"> <img src="https://gist.githubusercontent.com/umanamente/3aec0274e0d5f029ab76a16627825c67/raw/n8n-nodes-imap-coverage-badge.svg" align="right"> n8n-nodes-imap

Use IMAP in self-hosted [n8n](https://n8n.io/) to find, download, organize and store email. Connect an existing account to a workflow and choose a mailbox or email operation.

[Getting started](docs/users/getting-started.md) · [Operations](#operations) · [Common workflows](#common-workflows) · [Troubleshooting](#troubleshooting--debug) · [Documentation](docs/README.md)

## Features

- Search mail by date, flags, addresses or content. Fetch only the parts you need.
- Download individual attachments or archive complete messages as EML files.
- Organize mail with folders, flags and keywords. Preserve the original receipt time when copying between accounts.

## Installation

In a self-hosted n8n instance, open **Instance settings → Community nodes → Install**. Enter `n8n-nodes-imap` for the stable version. To try the beta channel, check the version tagged `beta` on npm before installing `n8n-nodes-imap@beta`. It can be older than the stable release.

[Installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) · [npm package](https://www.npmjs.com/package/n8n-nodes-imap) · [Browse the project on GitHub](https://github.com/umanamente/n8n-nodes-imap#operations)

## n8n Cloud compatibility

This package is available for self-hosted n8n. It uses `imapflow`, `mailparser` and `nodemailer`. The current [n8n verification guidelines](https://docs.n8n.io/connect/create-nodes/build-your-node/reference/verification-guidelines/) exclude external dependencies, so the package is ineligible for verified use on n8n Cloud.

## Credentials

Use IMAP credentials with a username and password, or reuse credentials from the built-in [n8n IMAP Trigger](https://docs.n8n.io/integrations/builtin/credentials/imap/). OAuth2 is currently unsupported. Follow [Getting started](docs/users/getting-started.md) to configure the connection and inspect one message.

## Operations

Select **Resource** and then **Operation**. Each name below opens its settings, example and output fields.

### Mailbox

| Operation | Description |
| --- | --- |
| [Get Many](docs/users/operations/mailbox/get-many/README.md) | List mailbox paths and optionally request status fields. |
| [Get Quota](docs/users/operations/mailbox/get-quota/README.md) | Check storage usage and limits when the server supports quotas. |
| [Get Status](docs/users/operations/mailbox/get-status/README.md) | Get counts and UID information for one mailbox. |
| [Create](docs/users/operations/mailbox/create/README.md) | Create a top-level mailbox or a subfolder. |
| [Rename](docs/users/operations/mailbox/rename/README.md) | Change the name of an existing mailbox. |

Mailbox deletion is disabled to prevent accidental data loss.

### Email

| Operation | Description |
| --- | --- |
| [Get Many](docs/users/operations/email/get-many/README.md) | Find messages by date, flags or search terms and choose which parts to retrieve. |
| [Download as EML](docs/users/operations/email/download-as-eml/README.md) | Download a complete message as binary EML or RFC822 text, optionally with its internal date and flags. |
| [Download Attachment](docs/users/operations/email/download-attachment/README.md) | Retrieve selected MIME parts or all attachments as binary files. |
| [Delete](docs/users/operations/email/delete/README.md) | Permanently delete messages by UID. |
| [Move](docs/users/operations/email/move/README.md) | Move messages to another mailbox in the same account. |
| [Copy](docs/users/operations/email/copy/README.md) | Copy messages to another mailbox in the same account. |
| [Set Flags](docs/users/operations/email/set-flags/README.md) | Add or remove system flags and custom keywords on existing messages. |
| [Create Draft](docs/users/operations/email/create-draft/README.md) *(Legacy)* | Compose a draft from individual fields or RFC822 text. Always sets `\Draft`. |
| [Append Email](docs/users/operations/email/append-email/README.md) *(Recommended for imports)* | Store an EML file or RFC822 message with control over the internal date, draft status, flags and keywords. |

**Create Draft** remains available for composing simple drafts from fields. Use **Append Email** for prepared messages, including drafts with attachments. Both operations store messages without sending them.

## Common workflows

- [Process unread emails](docs/users/common-workflows/process-unread-emails.md) · [Download attachments](docs/users/common-workflows/download-attachments.md)
- [Organize emails](docs/users/common-workflows/organize-emails.md) · [Monitor mailboxes](docs/users/common-workflows/monitor-mailboxes.md)
- [Archive emails](docs/users/common-workflows/archive-emails.md) · [Restore emails](docs/users/common-workflows/restore-emails.md)
- [Create email drafts](docs/users/common-workflows/create-email-drafts.md) · [Copy between accounts](docs/users/common-workflows/transfer-between-accounts.md)

## Copy email between IMAP accounts

Use **Download as EML** on the source and **Append Email** with the destination credentials. The [step-by-step guide](docs/users/common-workflows/transfer-between-accounts.md) includes verification of the copy.

### Message input and date

Keep the binary field `data`, enable **Include Internal Date** and choose **Original Internal Date**. See [date sources and fallbacks](docs/users/operations/email/append-email/README.md#choosing-a-timestamp).

### Flags and keywords

Enable **Include Flags** on download and add **Preserve Original Flags** on append. Leave **Mark as Draft** off for regular mail. See [flag options](docs/users/operations/email/append-email/README.md#flags-and-keywords).

## User documentation

[User guide](docs/users/README.md) · [Understanding IMAP](docs/users/understanding-imap.md) · [Best practices](docs/users/best-practices.md)

## Troubleshooting & Debug

Start with [common problems and solutions](docs/users/troubleshooting.md).

### Enable Debug Mode

Set `N8N_NODES_DEBUG_ENABLED=true` on a test instance and restart n8n. See [debug settings](docs/users/troubleshooting.md#enable-debug-mode).

### Getting Debug Information

Reproduce the problem with a test message and inspect [Debug Output](docs/users/troubleshooting.md#getting-debug-information) for errors.

### Reporting Issues

[Prepare a reproducible report](docs/users/troubleshooting.md#reporting-issues) and remove private data from logs before sharing.

## Contributing & development

[Maintainer resources](docs/maintainers/README.md) · [Contributing guide](CONTRIBUTING.md) · [Developer quick start](DEVELOPER.md)

## Version history

See the [changelog](CHANGELOG.md) for released features and fixes.
