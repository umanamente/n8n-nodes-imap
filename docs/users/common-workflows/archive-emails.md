[User guide](../README.md) / [Common workflows](README.md)

# Archive emails

**Get Many → Download as EML → Write File to Disk → Convert to File → Write File to Disk**

Save a message and a companion JSON file so that a future restore can recover the receipt time and flags. For direct transfers, use [Copy email between IMAP accounts](transfer-between-accounts.md).

## Prepare a small export

Choose an existing directory that the n8n worker can write to. The example uses `/tmp/lab/files` for a temporary test. For a lasting archive, use persistent storage and a separate location per account, mailbox and UIDVALIDITY. Check your [file access settings](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.readwritefile/).

1. Use [Get Many](../operations/email/get-many/README.md) in `Invoices` with **Limit** set to `1`. Select a message you can recognize.
2. Name the [Download as EML](../operations/email/download-as-eml/README.md) node `Export`. Select `Invoices`, set **Email UID** to `{{ $json.uid }}` and keep binary output in `data`. Enable **Include Internal Date** and **Include Flags**.
3. In **Read/Write Files from Disk → Write File to Disk**, set **Input Binary Field** to `data` and **File Path and Name** to the expression `/tmp/lab/files/invoices-{{ $json.uid }}.eml`.

## Save the matching metadata

4. Check that the file writer's JSON still includes `uid`, `internalDate` and `flags`. Add **Convert to File → Convert to JSON**. Choose **Each Item to Separate File** for **Mode** and `data` for **Put Output File in Field**.
5. Add another **Write File to Disk** step with **Input Binary Field** `data`. Use `/tmp/lab/files/invoices-{{ $('Export').item.json.uid }}.json` as the path expression. The reference to `Export` retrieves the original UID after the conversion.

## Check the result

For UID `1` expect `invoices-1.eml` and `invoices-1.json`. Open the EML in a mail reader and check the attachment. The JSON file should contain the same UID and the metadata shown in **Export**. Record a successful backup only after both writes complete. Test [restoration](restore-emails.md) in a separate folder before relying on the archive.

A UID is local to a mailbox and its current UIDVALIDITY. When exporting repeatedly, check for an existing pair and avoid overwriting a previous archive from a different mailbox generation.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
