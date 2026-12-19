[User guide](../README.md) / [Common workflows](README.md)

# Restore emails

**Read metadata → Extract From JSON → Read EML → Edit Fields → Append Email**

Restore one message from the [archive example](archive-emails.md). Use a test destination such as `Archive` and check it for previous copies before starting.

## Restore a matching EML and JSON pair

1. In [Read/Write Files from Disk](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.readwritefile/), choose **Read File(s) From Disk**. Set **File(s) Selector** to `/tmp/lab/files/invoices-1.json`. Use binary field `data`.
2. Add **Extract from File → Extract From JSON** and name the node `Metadata`. Set **Input Binary Field** and **Destination Output Field** to `data`. Check that `data.uid` matches the file you plan to restore.
3. Read `/tmp/lab/files/invoices-1.eml` with a second **Read File(s) From Disk** node. Keep its binary output in `data`.
4. In **Edit Fields (Set)**, enable **Include Other Input Fields**. Add these two fields with expressions. Confirm the output still has the EML under **Binary → data**.

| Field | Type | Expression |
| --- | --- | --- |
| `internalDate` | String | `{{ $('Metadata').item.json.data.internalDate }}` |
| `flags` | Array | `{{ $('Metadata').item.json.data.flags }}` |

5. In [Append Email](../operations/email/append-email/README.md), choose `Archive`, **Binary File**, `data` and **Original Internal Date**. Under **Flags**, add **Preserve Original Flags → Standard Flags and Custom Keywords** if supported, or choose **Standard Flags** for a server with restricted keywords. Leave **Mark as Draft** off.

## Restore an EML file alone

Read the EML as in step 3 and connect it directly to **Append Email**. Leave **Flags** empty. Choose **Date Header** for the sender's timestamp or **Server Time** for the time of import. For a missing header, choose a known **Custom Date** or explicitly allow **Use Server Time**.

## Check the result

Read the destination with **Get Many → Include Message Parts → Internal Date** and **Flags**. The archived example uses `08:10:00Z` as the receipt time on March 1, 2024. The header `Thu, 29 Feb 2024 23:45:00 -0800` yields `07:45:00Z` on March 1 instead. Check that the date matches your chosen source.

For multiple messages, pair each file by its archive key before appending. Independent wildcard reads can produce different orders or extra items. Rerunning a restore creates additional copies.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
