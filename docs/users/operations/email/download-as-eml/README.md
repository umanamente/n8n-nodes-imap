[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Download as EML

Download one complete message, including its headers, MIME structure and attachments. Binary output keeps the original bytes for archiving or copying to another account.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Use the folder where the UID was obtained. |
| Email UID | Empty | Supply a single UID, typically `{{ $json.uid }}` from [Get Many](../get-many/README.md). |
| Output to Binary Data | On | Turn off for UTF-8 text in `emlContent`. |
| Put Output File in Field | `data` | Visible for binary output. Enter a binary field name, such as `data`. |
| Include Internal Date | Off | Include the server timestamp in `internalDate`. |
| Include Flags | Off | Include message flags and custom keywords in `flags`. |

## Example

Connect **Get Many** to **Download as EML** on the same account. For an item with `uid` equal to `1` from `INBOX`, set **Email UID** to `{{ $json.uid }}`. Leave binary output on and enable both metadata options.

The result is one item. Its **Binary** tab contains `data` with MIME type `message/rfc822`. Its JSON can look like this.

```json
{
  "uid": 1,
  "internalDate": "2024-03-01T08:10:00.000Z",
  "flags": ["\\Flagged", "\\Seen", "Reviewed"]
}
```

Pass the field name `data` to **Append Email → Input Binary Field**. With text output, use `{{ $json.emlContent }}` in **RFC822 Formatted Email** instead. Text conversion can change non-UTF-8 bytes.

## Output and missing metadata

The default JSON contains only `uid`. The two metadata options request additional fields in the same fetch. A requested but unavailable field becomes `null`. Flags and the internal date describe the IMAP copy and travel alongside the file. An EML-only backup loses that association unless you save the metadata too.

## If the fetch fails

Check that the message still exists in the selected folder. After a move, retrieve the destination UID. For large messages, reduce the upstream limit and process small batches.

[Archive emails](../../../common-workflows/archive-emails.md) · [Copy between accounts](../../../common-workflows/transfer-between-accounts.md) · [Append Email](../append-email/README.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
