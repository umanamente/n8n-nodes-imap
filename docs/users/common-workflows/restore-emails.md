[User guide](../README.md) / [Common workflows](README.md)

# Restore emails

**Read metadata → Extract From JSON → Read EML → Edit Fields → Append Email**

Start with one message from the [archive example](archive-emails.md). Use the [same file location](README.md#before-you-use-a-file-example) you used for the export. Pick an existing test folder such as `Archive` and check whether it already contains a copy.

## Restore a matching EML and JSON pair

1. Open [Read/Write Files from Disk](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.readwritefile/) and choose **Read File(s) From Disk**. Set **File(s) Selector** to `/tmp/lab/files/invoices-1.json`. Read the file into the binary field `data`.
2. Add **Extract from File → Extract From JSON**. Name this node `Metadata` so the expressions below can find it. Set both **Input Binary Field** and **Destination Output Field** to `data`. Check that `data.uid` matches the message you want to restore.
3. Add a second **Read File(s) From Disk** node. Read `/tmp/lab/files/invoices-1.eml` and keep the binary file in `data`.
4. In **Edit Fields (Set)**, turn on **Include Other Input Fields**. Add the two fields below. Run the step and check that you can still see the EML file under **Binary → data**.

| Field | Type | Expression |
| --- | --- | --- |
| `internalDate` | String | `{{ $('Metadata').item.json.data.internalDate }}` |
| `flags` | Array | `{{ $('Metadata').item.json.data.flags }}` |

5. Add [Append Email](../operations/email/append-email/README.md) and choose the settings below.

   - Set **Destination Mailbox** to `Archive` and **Input Format** to **Binary File**.
   - Enter `data` in **Input Binary Field**. Choose **Original Internal Date** for **Internal Date**.
   - Under **Flags**, add **Preserve Original Flags → Standard Flags and Custom Keywords** if your server accepts those keywords. If it limits the keywords you can use, choose **Standard Flags**.
   - Leave **Mark as Draft** off for a regular message. To restore a draft, turn it on. The node never copies the original Draft flag automatically.

## Restore an EML file alone

Read the EML file as in step 3. Connect the file reader directly to **Append Email** and leave **Flags** empty. Choose which date to use.

- **Date Header** uses the time the sender put in the message.
- **Server Time** uses the time you import the message.

If the header is missing, you can enter a known **Custom Date**. You can also keep **Date Header** and set **If Date Is Missing** to **Use Server Time**.

## Check the result

Run **Get Many** in the destination folder. Set **Output** to **Raw**. Under **Include Message Parts**, select **Internal Date** and **Flags**. Check the flags and compare the stored time with the date source you chose.

- The archive example shows that the message arrived at `08:10:00Z` on March 1, 2024.
- The sender's header says `Thu, 29 Feb 2024 23:45:00 -0800`. In UTC, that's `07:45:00Z` on March 1.

If you're restoring several messages, pair each EML file with its matching JSON file first. Match them by file name, including the UID. Two separate wildcard searches can return files in different orders or include extra files. Running the restore again creates more copies.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
