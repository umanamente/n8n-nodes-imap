[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Append Email

**Recommended for imports.** Store one complete message per input item in an existing mailbox. Use this operation to transfer messages between accounts, restore EML backups or save prepared drafts. It sends no mail and leaves the source message in place.

## Message input and date

| Parameter | Default | How to use it |
| --- | --- | --- |
| Destination Mailbox | `INBOX` | Choose an existing folder in the destination account. |
| Input Format | Binary File | Choose **Binary File** for original EML bytes or **RFC822 Text** for a complete UTF-8 message. |
| Input Binary Field | `data` | In binary mode, enter the field name containing the message. |
| RFC822 Formatted Email | `{{ $json.emlContent }}` | In text mode, supply the headers, a blank line and the body. |
| Internal Date | Server Time | Choose the timestamp the destination uses for the stored message. |
| Custom Date | Empty | Visible for **Custom Date**. Use the picker or an ISO 8601 expression with a time zone. |
| If Date Is Missing | Stop With Error | Visible for the three sources that request a date. |
| Mark as Draft | Off | Enable to request `\Draft`, independently of the original flags. |
| Flags | Empty | Add the desired options. By default the node requests no flags. |

### Choosing a timestamp

| Internal Date | Source | Available fallback |
| --- | --- | --- |
| Server Time | The server assigns the current time. | None needed |
| Original Internal Date | Input `internalDate` from [Download as EML](../download-as-eml/README.md) with **Include Internal Date** on. | Use Date Header or Use Server Time |
| Date Header | The sender's timestamp from the outer `Date` header. | Use Server Time |
| Custom Date | A supplied timestamp such as `2024-03-01T08:10:00Z`. | Use Date Header or Use Server Time |

**Stop With Error** is the default whenever a date is required. An absent, null or blank input timestamp counts as missing. A header counts as missing only if it is absent. An empty header, duplicate headers, malformed comments or invalid calendar dates cause an error before storage when that source is used.

The node tries one fallback at most. If **Use Date Header** is selected and that header is absent, the item fails. Folded headers, nested comments and escaped parentheses are supported. Choosing a date leaves the message headers intact.

## Flags and keywords

Under **Flags → Add Flag Option**, add only the controls you need.

| Option | Default when added | Behavior |
| --- | --- | --- |
| Preserve Original Flags | Standard Flags | Requires the input `flags` array for either copy mode. Enable **Include Flags** when downloading. |
| Seen | On | Mark the copy as read. |
| Answered | On | Mark the copy as replied to. |
| Flagged | On | Mark the copy as important. |
| Deleted | Off | Enabling this can cause the server to purge the new copy on expunge. |
| Mailbox Keyword Names or IDs | Empty | Select keywords advertised by the destination folder. Loading the list requires read access. |
| Set Custom Flags | Empty | Add space-separated keywords, for example `Reviewed Imported`. |
| Remove Custom Flags | Empty | Exclude specified keywords from copied flags. |

**Standard Flags** copies `\Seen`, `\Answered` and `\Flagged`. **Standard Flags and Custom Keywords** also copies user keywords. **None** skips preservation. The node never inherits `\Draft`, `\Recent` or `\Deleted`.

Explicit switches override preserved states. For example, add **Seen** and turn it off to make the copy unread. Explicit keyword additions win over removals. Keywords are case-insensitive IMAP atoms. Use ordinary names without spaces or backslashes and check destination support. The operation can append without opening the folder for reading.

## Example

With [Download as EML](../download-as-eml/README.md) on the source account, request binary `data`, the original date and flags. Suppose the JSON alongside the file contains these fields.

```json
{
  "uid": 1,
  "internalDate": "2024-03-01T08:10:00.000Z",
  "flags": ["\\Flagged", "\\Seen", "Reviewed"]
}
```

On the destination account choose `Archive`, **Binary File** and **Original Internal Date**. Leave **Mark as Draft** off. Add **Preserve Original Flags → Standard Flags** to copy the two system flags and omit `Reviewed`.

## Output

A successful append can return the following fields.

```json
{
  "destination": "Archive",
  "uid": 1,
  "internalDateSource": "original",
  "requestedInternalDate": "2024-03-01T08:10:00.000Z",
  "dateFallbackUsed": false
}
```

- `destination` is the target folder. The new `uid` and `uidValidity` are optional server results. The UID in this example belongs to the destination.
- `internalDateSource` shows the effective source, one of `original`, `custom`, `header` or `server`.
- `requestedInternalDate` shows the timestamp sent to IMAP in UTC at whole-second precision. It is `null` for server time. Fetch the new copy to check the actual stored date.
- `dateFallbackUsed` is true when the selected fallback supplied the date or delegated it to the server.

## If an append fails

An empty file, missing binary field or invalid selected date stops the item before APPEND. Check the destination path, write permissions, message size limit and account quota for server refusals. If confirmation is lost, inspect the destination before repeating the operation. The server may already have stored a copy.

[Copy across accounts](../../../common-workflows/transfer-between-accounts.md) · [Restore emails](../../../common-workflows/restore-emails.md) · [Create Draft](../create-draft/README.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
