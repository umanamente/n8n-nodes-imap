[User guide](../README.md) / [Common workflows](README.md)

# Archive emails

**Get Many → Download as EML → Write File to Disk → Convert to File → Write File to Disk**

Save each message as two files. The EML file holds the email and its attachments. The JSON file holds the details you'll need to restore its delivery time and flags. To copy mail directly to another account, see [Copy email between IMAP accounts](transfer-between-accounts.md).

## Prepare a small export

Replace `/tmp/lab/files` in both file paths with [a folder n8n can use](README.md#before-you-use-a-file-example). Check your [file access settings](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.readwritefile/).

For a long-term archive, use storage that keeps your files when n8n restarts. Keep files from different accounts, mailboxes and UIDVALIDITY values in separate locations. Save these three details with your archive. **Download as EML** doesn't include them in its JSON.

1. Run [Get Many](../operations/email/get-many/README.md) in `Invoices` with **Limit** set to `1`. Choose a message you'll recognize.
2. Add [Download as EML](../operations/email/download-as-eml/README.md) and name the node `Export`. Choose `Invoices` and set **Email UID** to `{{ $json.uid }}`. Keep the binary file in `data`. Turn on **Include Internal Date** and **Include Flags**.
3. In **Read/Write Files from Disk**, choose **Write File to Disk**. Set **Input Binary Field** to `data`. Use the expression `/tmp/lab/files/invoices-{{ $json.uid }}.eml` for **File Path and Name**.

## Save the matching metadata

4. Check that the JSON from the previous step still contains `uid`, `internalDate` and `flags`. Add **Convert to File → Convert to JSON**. Set **Mode** to **Each Item to Separate File** and **Put Output File in Field** to `data`.
5. Add a second **Write File to Disk** step. Set **Input Binary Field** to `data`. Enter `/tmp/lab/files/invoices-{{ $('Export').item.json.uid }}.json` as the path expression. It looks up the original UID in `Export` so the two files have matching names.

## Check the result

For UID `1`, look for two files.

- Open `invoices-1.eml` in your email app and check the attachment.
- Open `invoices-1.json` and compare the UID, internal date and flags with the output of **Export**.

Mark the backup as complete only after n8n saves both files. Try [restoring the message](restore-emails.md) in a separate folder before you rely on the archive.

A UID only identifies a message in one folder while its UIDVALIDITY stays the same. Before you run another export, check whether the file pair already exists. If UIDVALIDITY changes, the same UID can refer to a different message. Keep the old backup when you save the new one.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
