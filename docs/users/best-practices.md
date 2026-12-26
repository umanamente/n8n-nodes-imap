[User guide](README.md)

# Best practices

## Start with one known message

1. Set **Limit** to `1` in [Get Many](operations/email/get-many/README.md). Check the account, folder, sender, subject and UID.
2. Review the list of matching messages before you connect a step that changes messages.
3. Test [Delete](operations/email/delete/README.md) in a separate test folder. If you might need the messages later, use [Move](operations/email/move/README.md) to put them in the account's Trash folder.

## Control how much data enters the workflow

- Start with the compact summary that **Get Many** returns. Its `attachments` list shows file names and part IDs. Download only the parts you need.
- Filter by date, flags and sender. The server runs the search first. **Limit** then controls how many matches you get. It doesn't move the search to the next page. If you repeat the same search, you may get the same UIDs.
- For large downloads, put [Loop Over Items](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.splitinbatches/) between the search and the download. Choose a small **Batch Size**. Connect your last processing step back to the loop and use the **done** output for the final summary.
- **Append Email** needs enough memory for one complete binary EML file. Smaller batches reduce the number of files you work on at once. Each file still needs to fit in memory.

## Keep message identity across steps

For each message you process, save the account, full folder path, UIDVALIDITY and UID together. After you move or copy a message, use its IDs in the destination folder.

If a later step replaces the original JSON, use `{{ $('Find unread').item.json.uid }}` to get the source UID. Name the search node exactly `Find unread` and keep each result linked to one original item. See [Process unread emails](common-workflows/process-unread-emails.md).

## Make retries predictable

1. Before you copy, import or archive a message, check whether you've already processed it. Make sure two workers can't pick up the same message at the same time.
2. After a successful run, save the IDs from the destination. If you didn't get a reply, check the destination before you try again. The server may have completed the APPEND request even if the reply never reached n8n.
3. Compare the stored date and time, flags and attachment contents with what you expected. Only then mark the original as processed. A server can save a copy without returning its UID.

## Preserve originals and protect data

- Save [binary EML files with their metadata](common-workflows/archive-emails.md) to keep the original dates, flags and character encodings.
- Give each file a unique path in a folder n8n can use. Keep backups on storage that survives restarts.
- Keep email addresses, message contents, attachments and debug logs private. Use made-up test messages when you share an example.

[Understanding IMAP](understanding-imap.md) · [Troubleshooting](troubleshooting.md)
