[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Download Attachment

Retrieve one or more files from one message. The operation returns a single item containing binary fields and a JSON inventory.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Select the source folder. |
| Email UID | Empty | Supply one UID from this folder. |
| All Attachments | Off | Enable to discover and download all attachment parts. |
| Attachment Part IDs | Empty | Required when **All Attachments** is off. Enter a MIME part ID or comma-separated IDs from the message. |
| Include Inline Attachments | Off | When downloading all, also retrieve parts marked inline, such as embedded images. |

## Example

1. Run [Get Many](../get-many/README.md) with **Include Message Parts → Attachments Info**.
2. Keep items with at least one entry in `attachmentsInfo`. Set **Email UID** to `{{ $json.uid }}`.
3. Leave **All Attachments** off. Use `{{ $json.attachmentsInfo[0].partId }}` for **Attachment Part IDs** to download the first listed attachment.

For a message with a text attachment in part `2`, the file is available as `attachment_0` in the **Binary** tab. The corresponding JSON includes these fields.

```json
{
  "attachments": [
    {
      "partId": "2",
      "binaryFieldName": "attachment_0",
      "filename": "invoice.txt",
      "contentType": "text/plain",
      "size": 13
    }
  ]
}
```

The next file in this item would be `attachment_1`. Use `binaryFieldName` to find each file. The downloaded `size` counts decoded bytes, which may differ from the encoded size in **Get Many**.

## If a file is missing

Part IDs belong to one message. Check the current message's MIME structure before reusing an ID. In all-attachments mode, a message without matching parts yields `attachments: []`. Enable inline parts if you need embedded files. Check for an empty array before reading its first element.

[Download attachments workflow](../../../common-workflows/download-attachments.md) · [Understanding MIME](../../../understanding-imap.md#eml-and-mime)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
