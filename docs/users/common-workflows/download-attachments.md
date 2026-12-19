[User guide](../README.md) / [Common workflows](README.md)

# Download attachments

**Get Many → Filter → Download Attachment → Read/Write Files from Disk**

Save one attachment from each matching email. The disk example assumes a writable directory available to n8n. Replace `/tmp/lab/files` with an allowed path on your host or persistent container volume.

## Find messages with attachments

1. Use [Email → Get Many](../operations/email/get-many/README.md) in `INBOX` with **Include Message Parts → Attachments Info**. Start with **Limit** set to `1` and a known test message.
2. In a Filter node, keep items where the Boolean expression `{{ $json.attachmentsInfo.length > 0 }}` is true.
3. Connect [Email → Download Attachment](../operations/email/download-attachment/README.md) to that output. Use the same mailbox and **Email UID** `{{ $json.uid }}`. Set **Attachment Part IDs** to `{{ $json.attachmentsInfo[0].partId }}` with **All Attachments** off.

## Save the file

Choose **Write File to Disk** in [Read/Write Files from Disk](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.readwritefile/).

| Parameter | Test value |
| --- | --- |
| File Path and Name | `/tmp/lab/files/invoice.txt` |
| Input Binary Field | `{{ $json.attachments[0].binaryFieldName }}` |

For a message with one `invoice.txt` file in MIME part `2`, the expression selects `attachment_0`. Verify the saved bytes against the input file. This fixed path is for a single test. Use unique names for multiple messages and avoid using untrusted attachment names as paths.

## More than one attachment

Enable **All Attachments** to get all matching files on one item. Each entry in `attachments` points to a separate binary field. To save all files, iterate over the entries while keeping the corresponding binary data. Use the current entry's `binaryFieldName` for each write.

For embedded images, enable **Include Inline Attachments**. Skip the initial metadata filter for inline-only messages because `attachmentsInfo` lists parts marked as attachments. Check the resulting `attachments` array before saving.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
