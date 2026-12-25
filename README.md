# <img src="nodes/Imap/node-imap-icon.svg"  height="40"> <img src="https://gist.githubusercontent.com/umanamente/3aec0274e0d5f029ab76a16627825c67/raw/n8n-nodes-imap-coverage-badge.svg" align="right"> n8n-nodes-imap

Connect your email account to [n8n](https://n8n.io/) using IMAP. You can read messages, download attachments, organize folders, create drafts and copy email between accounts.

[Getting started](docs/users/getting-started.md) · [Documentation](docs/users/README.md) · [Common workflows](docs/users/common-workflows/README.md) · [Troubleshooting](docs/users/troubleshooting.md)

## Features

- Find messages by sender, recipient, subject, body text, date or flags.
- Read plain text, HTML and message headers.
- Let an AI agent read and organize a mailbox, with limits that you set.
- Download selected attachments or all attachments at once.
- Save complete messages as EML files, including attachments.
- Restore messages from EML files.
- Copy or move messages between folders.
- Copy messages between accounts while keeping the original delivery time and selected flags.
- Set or clear standard flags and custom labels.
- Create drafts.
- Create and rename folders.
- Check message counts and storage space.

## Installation

To install the latest stable version in self-hosted n8n, open **Instance settings → Community nodes → Install**. Enter the package name below.

```text
n8n-nodes-imap
```

Review the notice and select **Install**.

[Installation guide](https://docs.n8n.io/integrations/community-nodes/installation-and-management/gui-installation/) · [Package on npm](https://www.npmjs.com/package/n8n-nodes-imap)

## n8n Cloud compatibility

Unfortunately, this node isn't available on n8n Cloud yet.

IMAP needs a direct network connection to your mail server. n8n Cloud accepts only [verified community nodes](https://docs.n8n.io/connect/create-nodes/build-your-node/reference/verification-guidelines/), and the n8n check for them doesn't allow the Node.js network modules (`net` and `tls`) that such a connection needs.

You can use this node if you host n8n yourself, including in Docker. We'd be happy to support n8n Cloud if the rules change.

<a name="credentials"></a>

## Connect your email account

You'll need a few details from your email provider.

- Your username, usually your email address
- Your password or an app password
- The address of your IMAP server
- The port and encryption settings

If you already use the built-in **Email Trigger (IMAP)** node, you can reuse its [IMAP credentials](https://docs.n8n.io/integrations/builtin/credentials/imap/).

This node uses a username and password. It doesn't support OAuth2 yet.

[Set up your connection](docs/users/getting-started.md)

## Operations

Choose a **Resource** in the IMAP node, then select an **Operation**.

- **Mailbox** lets you work with folders.
- **Email** lets you work with messages.

Click an operation name to see its settings, examples and results.

### Mailbox

| Operation | Description |
| --- | --- |
| [Get Many](docs/users/operations/mailbox/get-many/README.md) | List folders. You can also get message counts and other details for each folder. |
| [Get Quota](docs/users/operations/mailbox/get-quota/README.md) | Check how much space you've used and how much you have in total, if your server supports quotas. |
| [Get Status](docs/users/operations/mailbox/get-status/README.md) | See how many messages a folder contains and how many are unread. |
| [Create](docs/users/operations/mailbox/create/README.md) | Create a folder or subfolder. |
| [Rename](docs/users/operations/mailbox/rename/README.md) | Rename a folder. |

> [!NOTE]
> To help prevent accidental loss of email, this node doesn't let you delete folders.

### Email

| Operation | Description |
| --- | --- |
| [Get Many](docs/users/operations/email/get-many/README.md) | Find messages in a folder. Choose your search filters, how many messages to return and which details to include. |
| [Get](docs/users/operations/email/get/README.md) | Get one message with its text and a list of its attachments. |
| [Download as EML](docs/users/operations/email/download-as-eml/README.md) | Download a complete message with its attachments as an EML file or RFC822 text. You can also get the original delivery time and flags. |
| [Download Attachment](docs/users/operations/email/download-attachment/README.md) | Download selected attachments or all attachments from a message. You can include embedded images. |
| [Delete](docs/users/operations/email/delete/README.md) | Permanently delete one or more messages. |
| [Move](docs/users/operations/email/move/README.md) | Move messages to another folder in the same account. |
| [Copy](docs/users/operations/email/copy/README.md) | Copy messages to another folder in the same account. |
| [Set Flags](docs/users/operations/email/set-flags/README.md) | Set or clear flags. You can mark messages as read or important, or add your own labels. |
| [Create Draft](docs/users/operations/email/create-draft/README.md) *(Legacy)* | Create a draft by entering the sender, recipient, subject and message text, or use a complete message in RFC822 format (see [n8n-nodes-eml](https://github.com/umanamente/n8n-nodes-eml)). |
| [Append Email](docs/users/operations/email/append-email/README.md) | Add a message to a folder from an EML file or RFC822 text (see [n8n-nodes-eml](https://github.com/umanamente/n8n-nodes-eml)). You can set the date the server stores with the message, choose flags and custom labels, and save it as a draft. |

<a name="message-input-and-date"></a>
<a name="flags-and-keywords"></a>

### What's the difference between Create Draft and Append Email?

**Create Draft (Legacy)** lets you write a simple message directly in the node. It always saves the message as a draft. We continue to support this operation for existing workflows.

**Append Email** saves a complete message in a folder of your choice. We recommend it for importing or restoring messages, copying email between accounts and creating drafts from EML files.

To create messages with HTML and attachments, you can use [n8n-nodes-eml](https://github.com/umanamente/n8n-nodes-eml).

> [!IMPORTANT]
> Both operations save messages without sending them. To send a message, use the **Send Email** node in n8n.

<a name="copy-email-between-imap-accounts"></a>

## Common workflows

**[Browse step-by-step workflow examples →](docs/users/common-workflows/README.md)**

<a name="user-documentation"></a>

## Documentation

| Guide | What you'll learn |
| --- | --- |
| [Getting Started](docs/users/getting-started.md) | How to install the node, connect your account and read your first message. |
| [Operations](docs/users/operations/README.md) | What each operation does, which settings to use and what it returns. |
| [Common Workflows](docs/users/common-workflows/README.md) | How to build workflows for common email tasks. |
| [Use with AI Agents](docs/users/ai-agents.md) | How to add IMAP as a tool for an AI agent, what the node protects and which risks remain. |
| [Understanding IMAP](docs/users/understanding-imap.md) | What UIDs, flags and EML files are, and why the sent and received dates can differ. |
| [Best Practices](docs/users/best-practices.md) | How to process large amounts of email, save attachments and avoid duplicates. |
| [Troubleshooting](docs/users/troubleshooting.md) | How to fix common problems and use debug mode. |

<a name="troubleshooting--debug"></a>

## Having trouble?

Check the [troubleshooting guide](docs/users/troubleshooting.md) first. You may find a solution there.

<a name="reporting-issues"></a>

If you still need help, [open an issue on GitHub](https://github.com/umanamente/n8n-nodes-imap/issues/new/choose). Please include these details if you can.

- Your n8n version
- Your `n8n-nodes-imap` version
- Your email provider or IMAP server software
- The operation you tried
- What you expected and what happened instead

<a name="enable-debug-mode"></a>
<a name="getting-debug-information"></a>

Logs from [debug mode](docs/users/troubleshooting.md#enable-debug-mode) can help us find the cause.

> [!WARNING]
> Before sharing logs, remove passwords, email addresses, message contents and any other private information.

## Suggestions and feature requests

Have an idea for improving the node? [Request a feature on GitHub](https://github.com/umanamente/n8n-nodes-imap/issues/new/choose) and tell us what you'd like to do. An example from your workflow helps us understand what you need.

<a name="contributing--development"></a>

## For developers

We welcome contributions.

- [Contributing guide](CONTRIBUTING.md)
- [Developer quick start](DEVELOPER.md)
- [Maintainer documentation](docs/maintainers/README.md)

## Version history

See the [changelog](CHANGELOG.md) for new features, improvements and fixes.
