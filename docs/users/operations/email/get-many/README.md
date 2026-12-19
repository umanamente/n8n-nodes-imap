[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Get Many

Find messages in one folder. Each match gives you one item with a UID you can use in later steps. Start with the message summary (the envelope). Add the body or other details when you need them.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the folder to search. The UIDs you get belong to that folder. |
| Date Range | Unrestricted | The server checks the message's internal date by whole days. **Since** includes the day you choose. **Before** leaves that day out. |
| Flags | No filter | Choose which flags to check. If you leave a flag out, messages with or without that flag can match. |
| Search Filters | No filter | Add one or more conditions. Each message must match all of them. |
| Limit | `50` | Set the maximum number of messages to get per input item. The minimum is `1`. The node uses the first matching UIDs the server returns. |
| Include Message Parts | Empty | Choose the extra fields you want. See the output table below. |
| Include All Headers | On | You'll see this when you select **Headers**. Turn it off to choose specific headers. |
| Headers to Include | Empty | With **Include All Headers** off, enter header names separated by commas, such as `message-id,subject`. |

### Flags

Choose **Flags → Add Flag**. Turn a flag on to find messages that have it. Turn it off to find messages without it. For example, to find only unread mail, add **Is Seen (Read)** and leave it off.

- **Is Answered**, **Is Deleted**, **Is Draft** and **Is Seen (Read)** are off when you add them.
- **Is Flagged** and **Is Recent** start on. Which messages count as recent depends on the server and your session.
- For **Custom Flag (Set)** or **Custom Flag (Not Set)**, enter one keyword such as `Reviewed`.

### Search filters

Your mail server runs the search.

- To search addresses, use **From Contains**, **To Contains**, **CC Contains** or **BCC Contains**. Some messages have no BCC header.
- To search the subject, use **Subject Contains**. To search the body, use **Text Contains**.
- To look up specific messages, enter one UID or a list of UIDs separated by commas in **UID**. Use UIDs from the folder you're searching.

## Output

Each match includes `uid`, `mailboxPath` and the message envelope if the server provides it. For example, `envelope.subject` is the subject line and `envelope.from` tells you who sent the message. If nothing matches, you get no items.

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

## Example

To find up to ten unread invoices, use these settings.

1. Choose `INBOX`, add **Flags → Is Seen (Read)** and leave it off.
2. Set **Search Filters → Subject Contains** to `Invoice` and **Limit** to `10`.
3. Under **Include Message Parts**, select **Internal Date** and **Attachments Info**.

Here's one message that matches the search.

```json
{
  "uid": 1,
  "mailboxPath": "INBOX",
  "envelope": { "subject": "Invoice 1042" },
  "internalDate": "2024-03-01T08:10:00.000Z",
  "attachmentsInfo": [{ "partId": "2", "filename": "invoice.txt" }]
}
```

Use `{{ $json.uid }}` in [Download as EML](../download-as-eml/README.md) or [Download Attachment](../download-attachment/README.md).

## If results are unexpected

Check the folder and the start and end days. Remove filters one at a time to see which one affects the results.

The node applies **Limit** after the server finishes the search. Running the same search again can give you the same messages. If many messages match, narrow the search before you request their contents.

[Process unread emails](../../../common-workflows/process-unread-emails.md) · [Organize emails](../../../common-workflows/organize-emails.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
