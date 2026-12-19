[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Download Attachment

Download one or more files from a single message. You get one item with the files in binary fields and a list of those files in JSON.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the folder that holds the message. |
| Email UID | Empty | Enter the UID of one message in this folder. |
| All Attachments | Off | Turn this on to find and download all attachments. |
| Attachment Part IDs | Empty | Required when **All Attachments** is off. Enter one MIME part ID from this message or separate several IDs with commas. |
| Include Inline Attachments | Off | With **All Attachments** on, include inline files such as images in the message body. |

## Example

1. Run [Get Many](../get-many/README.md) with **Include Message Parts → Attachments Info**.
2. Keep only items with at least one entry in `attachmentsInfo`. Set **Email UID** to `{{ $json.uid }}`.
3. Leave **All Attachments** off. To download the first attachment on the list, enter `{{ $json.attachmentsInfo[0].partId }}` in **Attachment Part IDs**.

In this example, the text file is part `2` of the message. Open the **Binary** tab to find it in `attachment_0`. Here's the JSON for the same item.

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

A second file in the same item would appear in `attachment_1`. Use `binaryFieldName` to match each file to its entry in the list.

The `size` field counts bytes after the node decodes the file. **Get Many** can show a different size because it measures the encoded file.

## If a file is missing

Each message has its own part IDs. Check the current message's MIME structure before you reuse an ID.

With **All Attachments** on, a message with no matching files returns `attachments: []`. Check that the list has an entry before you read the first one. To include embedded files, turn on **Include Inline Attachments**.

[Download attachments workflow](../../../common-workflows/download-attachments.md) · [Understanding MIME](../../../understanding-imap.md#eml-and-mime)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
