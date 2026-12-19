[User guide](../README.md)

# Common workflows

Pick a task below. Each guide shows you what to put into the workflow and how to check the result. Start with a **Manual Trigger** and one test message. You can look up any setting in the [operation guides](../operations/README.md).

## Before you use a file example

The archive, restore and attachment examples use `/tmp/lab/files` as a test folder. Replace it throughout the workflow with an existing folder that n8n can read and write. In n8n 2.x, file access defaults to `~/.n8n-files`. Use the full path inside the container if you run n8n in Docker. See [file access settings](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.readwritefile/).

## Choose a workflow

| Task | Result |
| --- | --- |
| [Process unread emails](process-unread-emails.md) | Find unread messages and mark each one as read after processing. |
| [Download attachments](download-attachments.md) | Choose which files to save, even when a message has several attachments. |
| [Organize emails](organize-emails.md) | Find invoices by subject and put them in a folder. |
| [Archive emails](archive-emails.md) | Save complete messages as EML files and keep their IMAP dates and flags for later. |
| [Restore emails](restore-emails.md) | Load an EML file and choose which date to use for the restored message. |
| [Copy email between IMAP accounts](transfer-between-accounts.md) | Keep the original message bytes, delivery time and selected flags when you copy mail. |
| [Create email drafts](create-email-drafts.md) | Write a draft or save a complete message with attachments as a draft. |
| [Monitor mailboxes](monitor-mailboxes.md) | Check unread counts and storage use in two separate steps. |

[Getting started](../getting-started.md) · [Best practices](../best-practices.md)
