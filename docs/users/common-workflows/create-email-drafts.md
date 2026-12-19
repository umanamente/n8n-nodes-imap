[User guide](../README.md) / [Common workflows](README.md)

# Create email drafts

Use [Mailbox → Get Many](../operations/mailbox/get-many/README.md) to find the folder your mail client uses for drafts. Select the returned path in the steps below. Both approaches store mail for later review without sending it.

## Compose a simple text draft

**Manual Trigger → Create Draft**

Choose [Create Draft](../operations/email/create-draft/README.md), the legacy operation for composing from fields. Set **Mailbox** to the drafts folder and **Input Format** to **Fields**.

| Parameter | Example |
| --- | --- |
| From | `alice@example.test` |
| To | `pat@example.test` |
| Subject | `Invoice 1042` |
| Text | `Please review the invoice.` |

Run once. Expect one draft with the subject and text above. Existing workflows can also pass **RFC822 Formatted Email** as text.

## Store an existing draft with attachments

**Read File(s) From Disk → Append Email**

1. Read a complete EML file into binary field `data`, for example `invoices-1.eml` from [Archive emails](archive-emails.md).
2. Select [Append Email](../operations/email/append-email/README.md) with **Destination Mailbox** set to your drafts folder, **Input Format** set to **Binary File** and **Input Binary Field** set to `data`.
3. Enable **Mark as Draft**. Keep **Internal Date** set to **Server Time** for a newly stored draft.

To use a prepared UTF-8 message in `emlContent` instead, choose **RFC822 Text** and use `{{ $json.emlContent }}`. Both inputs must contain the complete message, including any attachment parts.

## Check the result

Choose [Get Many](../operations/email/get-many/README.md) in the drafts folder with **Flags → Is Draft** on and **Include Message Parts → Flags**. Confirm that the item has `\Draft`. Open the copy in your mail client and check the recipients and attachments before sending.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
