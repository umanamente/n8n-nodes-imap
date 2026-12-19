[User guide](../README.md) / [Common workflows](README.md)

# Download attachments

**Get Many → Filter → Download Attachment → Read/Write Files from Disk**

Save one attachment from each matching email. You'll need a folder where n8n can write files. Replace `/tmp/lab/files` with [an allowed path](README.md#before-you-use-a-file-example) on your host or on a persistent volume in your container.

## Find messages with attachments

1. In [Email → Get Many](../operations/email/get-many/README.md), choose `INBOX`. Use **Search Filters → UID** to select one test message with an attachment. Select **Include Message Parts → Attachments Info** and set **Limit** to `1`. The limit applies before the **Filter** node checks for files.
2. Add a **Filter** node. Keep items where the Boolean expression `{{ $json.attachmentsInfo.length > 0 }}` is true.
3. Connect [Email → Download Attachment](../operations/email/download-attachment/README.md) to the filtered output. Choose the same folder and set **Email UID** to `{{ $json.uid }}`. Leave **All Attachments** off. Set **Attachment Part IDs** to `{{ $json.attachmentsInfo[0].partId }}` to get the first attachment.

## Save the file

Choose **Write File to Disk** in [Read/Write Files from Disk](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.readwritefile/).

| Parameter | Test value |
| --- | --- |
| File Path and Name | `/tmp/lab/files/invoice.txt` |
| Input Binary Field | `{{ $json.attachments[0].binaryFieldName }}` |

Suppose the message has one file named `invoice.txt` in MIME part `2`. The expression selects `attachment_0`. Compare the saved file with the original byte for byte.

Use this fixed path for one test only. Choose a unique file name for each download. Avoid using file names from incoming email directly as paths, since the sender controls those names.

## More than one attachment

Turn on **All Attachments** to get all matching files in one item. Each entry in `attachments` points to its own binary field. Loop over the entries and keep the matching binary data with each one. Use the current entry's `binaryFieldName` when you save the file.

For embedded images, turn on **Include Inline Attachments**. Skip the first filter if some messages have only inline files. The filter checks `attachmentsInfo`, which lists only parts marked as attachments. Check the `attachments` array from the download before you save any files.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
