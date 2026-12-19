[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Download as EML

Download one complete message with its headers, MIME structure and attachments. Keep binary output on to preserve the original bytes when you archive the message or copy it to another account.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the folder where you found the UID. |
| Email UID | Empty | Enter one UID. You can use `{{ $json.uid }}` from [Get Many](../get-many/README.md). |
| Output to Binary Data | On | Leave this on for an EML file. Turn it off to get UTF-8 text in `emlContent`. |
| Put Output File in Field | `data` | This appears when binary output is on. Enter the name of the binary field that will hold the file, such as `data`. |
| Include Internal Date | Off | Get the date and time the server stores for this message in `internalDate`. |
| Include Flags | Off | Get the message's flags and custom keywords in `flags`. |

## Example

Suppose **Get Many** found a message with `uid` equal to `1` in `INBOX`.

1. Connect **Get Many** to **Download as EML**. Use the same account and folder in both nodes.
2. Set **Email UID** to `{{ $json.uid }}` and leave **Output to Binary Data** on.
3. Turn on **Include Internal Date** and **Include Flags**, then run the node.

You'll get one item. Open the **Binary** tab to find the file in `data`. Its MIME type is `message/rfc822`. The JSON for the same item can look like this.

```json
{
  "uid": 1,
  "internalDate": "2024-03-01T08:10:00.000Z",
  "flags": ["\\Flagged", "\\Seen", "Reviewed"]
}
```

To save this file with **Append Email**, enter `data` in **Input Binary Field**. If you chose text output, use `{{ $json.emlContent }}` in **RFC822 Formatted Email**. Converting a message to text can change the original bytes if the message uses an encoding other than UTF-8.

## Output and missing metadata

With the default binary output, the JSON contains only `uid`. Turn off **Output to Binary Data** to get `emlContent` alongside the UID. If you ask for the internal date or flags, the node gets them in the same request as the message. If the server omits a date or flags you requested, that field is `null`. If the server returns an invalid date, the node reports an error.

The date and flags belong to this copy of the message on the IMAP server. The node returns them alongside the EML file. Save them separately with your backup if you want to restore them later.

## If the fetch fails

Check that the message is still in the folder you selected. If it moved, look up its UID in the new folder. For large messages, lower the limit in the search node and download messages in small batches.

[Archive emails](../../../common-workflows/archive-emails.md) · [Copy between accounts](../../../common-workflows/transfer-between-accounts.md) · [Append Email](../append-email/README.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
