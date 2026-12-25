[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Get Many

Find messages in one folder. Each match gives you one item with a UID you can use in later steps. Start with the compact summary. Add the message text when you need it, or switch to the raw IMAP data.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the folder to search. The UIDs you get belong to that folder. |
| Date Range | Unrestricted | Use **Since** and **Before** to filter by the date the server stores with the message. See [how dates work](#date-range) below. |
| Flags | No filter | Choose which flags to check. If you leave a flag out, messages with or without that flag can match. |
| Search Filters | No filter | Add one or more conditions. Each message must match all of them. |
| Limit | `50` | Set the maximum number of messages to get per input item. The minimum is `1`. **Order** decides which matches the node keeps. |
| Order | Newest First | **Newest First** returns the messages that arrived in the folder last, newest at the top. **Oldest First** returns the messages that arrived first. |
| Output | Simplified | **Simplified** returns a compact summary of each message. **Raw** returns the IMAP data as the server sends it, with the parts you choose. You can't set this field with an expression. |
| Include Text | Off | You'll see this with **Output → Simplified**. Turn it on to add the message text to each match. The node makes one more request per message. |
| Max Text Length | `2000` | You'll see this when **Include Text** is on. The node cuts longer message text after this many characters. You can't set this field with an expression. |
| Include Message Parts | Empty | You'll see this with **Output → Raw**. Choose the extra fields you want. See [Raw output](#raw-output) below. |
| Include All Headers | On | You'll see this when you select **Headers**. Turn it off to choose specific headers. |
| Headers to Include | Empty | With **Include All Headers** off, enter header names separated by commas, such as `message-id,subject`. |

**Order**, **Output**, **Include Text** and **Max Text Length** belong to node version 1.1. See [nodes of version 1](#nodes-of-version-1) if you don't see them.

### Date range

For a standard IMAP date search, the node converts each date and time to UTC. **Since** includes that day. **Before** at midnight UTC excludes that day. For a later **Before** time, the node uses the next day as the cutoff.

For example, to search for March 1, 2024, set **Since** to `2024-03-01T00:00:00Z` and **Before** to `2024-03-02T00:00:00Z`.

If an expression gives **Since** or **Before** a value that isn't a date, the node reports an error such as `Since "next week" is not a date. Use a date such as 2026-01-31 or 2026-01-31T09:30:00Z.`

If your server supports the IMAP `WITHIN` extension, it can filter by the age of each message in seconds. The time of day then matters.

For an exact time range, start with a wider search that covers all the messages you need. Choose **Output → Raw**, include **Internal Date** and check `internalDate` in a **Filter** node. Remember that **Limit** applies before this filter.

### Flags

Choose **Flags → Add Flag**. Turn a flag on to find messages that have it. Turn it off to find messages without it. For example, to find only unread mail, add **Is Seen (Read)** and leave it off.

- **Is Answered**, **Is Deleted**, **Is Draft** and **Is Seen (Read)** are off when you add them.
- **Is Flagged** and **Is Recent** start on. Which messages count as recent depends on the server and your session.
- For **Custom Flag (Set)** or **Custom Flag (Not Set)**, enter one keyword such as `Reviewed`.

### Search filters

Your mail server runs the search. Text filters ignore letter case.

- To search addresses, use **From Contains**, **To Contains**, **CC Contains** or **BCC Contains**. Some messages have no BCC header.
- To search the subject, use **Subject Contains**. To search the body, use **Text Contains**.
- To look up specific messages, enter one UID or a list of UIDs separated by commas in **UID**. Use UIDs from the folder you're searching.

The node leaves out a text filter that is empty, for example because an expression has no value. If the search has no other filter, it matches every message in the folder.

## Output

If nothing matches, you get no items.

### Simplified output

Each match is a compact summary with `uid`, `mailboxPath`, `date`, `subject`, `from`, `to`, `cc`, `replyTo`, `messageId`, `flags`, `size` and `attachments`. With **Include Text** on, you also get `text` and `textTruncated`. The fields are the same as in [Get](../get/README.md#output), where you can read what each one holds.

### Raw output

Each match includes `uid`, `mailboxPath` and the message envelope if the server provides it. For example, `envelope.subject` is the subject line and `envelope.from` tells you who sent the message.

| Include Message Parts | Additional output |
| --- | --- |
| Text Content | `textContent`, or `null` if the message has no plain text part |
| HTML Content | `htmlContent`, or `null` if the message has no HTML part |
| Attachments Info | `attachmentsInfo` with MIME part IDs, file names when available and other details about each attachment |
| Flags | `flags`, a list of standard flags and keywords on the server |
| Internal Date | `internalDate` in UTC or `null` when unavailable |
| Size | `size` in bytes for the message |
| Body Structure | `bodyStructure`, a tree showing how the MIME parts fit together |
| Headers | `headers`, an object with the values the node read from each header, such as `headers["message-id"]` |

When you request text, HTML or attachment details, the node also fetches `bodyStructure`. You may see this field even if you didn't select **Body Structure**. Only parts marked as attachments appear in `attachmentsInfo`. You can download inline files with **Download Attachment → All Attachments → Include Inline Attachments**.

## Example

To find up to ten unread invoices, use these settings.

1. Choose `INBOX`, add **Flags → Is Seen (Read)** and leave it off.
2. Set **Search Filters → Subject Contains** to `Invoice` and **Limit** to `10`.
3. Leave **Order** on **Newest First** and **Output** on **Simplified**.

Here's one message that matches the search.

```json
{
  "uid": 1,
  "mailboxPath": "INBOX",
  "date": "2024-03-01T08:10:00.000Z",
  "subject": "Invoice 1042",
  "from": [{ "name": "Anna Example", "address": "anna@example.com" }],
  "to": [{ "address": "you@example.com" }],
  "cc": [],
  "replyTo": [],
  "messageId": "<1042@example.com>",
  "flags": [],
  "size": 1830,
  "attachments": [{ "partId": "2", "filename": "invoice.txt", "type": "text/plain", "size": 412 }]
}
```

Use `{{ $json.uid }}` in [Get](../get/README.md), [Download as EML](../download-as-eml/README.md) or [Download Attachment](../download-attachment/README.md).

With **Output → Raw** and **Include Message Parts** set to **Internal Date** and **Attachments Info**, the same message looks like this.

```json
{
  "uid": 1,
  "mailboxPath": "INBOX",
  "envelope": { "subject": "Invoice 1042" },
  "internalDate": "2024-03-01T08:10:00.000Z",
  "attachmentsInfo": [{ "partId": "2", "filename": "invoice.txt" }]
}
```

## If results are unexpected

Check the folder and the start and end days. Remove filters one at a time to see which one affects the results.

The node applies **Limit** after the server finishes the search. Running the same search again can give you the same messages. If many messages match, narrow the search before you request their contents.

## Nodes of version 1

A **Get Many** node that was in your workflow before node version 1.1 keeps version 1 and works as before. It has no **Order**, **Output**, **Include Text** or **Max Text Length** settings. It always returns the [raw output](#raw-output), keeps the first matching UIDs the server returns, and ignores a **Since** or **Before** value that isn't a date. A search fails if its only filter is an empty text filter. To see a node's version, open the node and look at the bottom of its **Settings** tab. To use the new settings, add a new IMAP node.

[Process unread emails](../../../common-workflows/process-unread-emails.md) · [Organize emails](../../../common-workflows/organize-emails.md) · [Use with AI agents](../../../ai-agents.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
