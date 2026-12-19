[User guide](README.md)

# Best practices

## Start with one known message

Run [Get Many](operations/email/get-many/README.md) with **Limit** set to `1`. Check the account, folder, sender, subject and UID. Preview the exact set before connecting a step that changes messages. Use an isolated test folder for [Delete](operations/email/delete/README.md) and prefer [Move](operations/email/move/README.md) to the account's Trash folder when recovery matters.

## Control how much data enters the workflow

- Start with the envelope. Select **Attachments Info** for file names and part IDs. Download only the parts you need.
- Narrow searches by date, flags and sender. **Limit** restricts fetched messages after the search. It does not implement pagination. Repeating a search without changing the selection can keep returning the same UIDs.
- Use [Loop Over Items](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.splitinbatches/) with a small **Batch Size** between the search and expensive downloads. Return the last processing step to the loop. Use its done output for the final summary.
- A single binary EML must fit in memory for **Append Email**. A smaller batch limits simultaneous work but cannot shrink an individual file.

## Keep message identity across steps

Store the account, full path, UIDVALIDITY and UID in your processing record. After a move or copy, use the destination's identifiers. A linked-item expression such as `{{ $('Find unread').item.json.uid }}` can recover the source UID when another step replaces its JSON. Give the search node that exact name and retain one-to-one item links. See [Process unread emails](common-workflows/process-unread-emails.md).

## Make retries predictable

1. Check your processing record before a copy, import or archive write. Avoid concurrent workers claiming the same source item.
2. Save the destination identifiers after success. If confirmation was lost, inspect the destination before retrying. An APPEND request may have succeeded even if its reply was lost.
3. Compare the stored timestamp, expected flags and attachment content before marking the source as processed. A missing destination UID alone does not prove a failure.

## Preserve originals and protect data

Use [binary EML plus metadata](common-workflows/archive-emails.md) when dates, flags and encodings matter. Use unique file paths under an allowed directory and keep backups on persistent storage. Treat addresses, message content, attachments and debug logs as private. Use synthetic messages when sharing an example.

[Understanding IMAP](understanding-imap.md) · [Troubleshooting](troubleshooting.md)
