[User guide](../README.md) / [Common workflows](README.md)

# Create email drafts

First, use [Mailbox → Get Many](../operations/mailbox/get-many/README.md) to find the folder your email app uses for drafts. Use that folder's full path in either workflow below. Both save the message for review without sending it.

## Compose a simple text draft

**Manual Trigger → Create Draft**

Choose [Create Draft](../operations/email/create-draft/README.md). This legacy operation lets you write a draft by filling in a few fields. Choose your drafts folder in **Mailbox**, set **Input Format** to **Fields** and enter the values below.

| Parameter | Example |
| --- | --- |
| From | `alice@example.test` |
| To | `pat@example.test` |
| Subject | `Invoice 1042` |
| Text | `Please review the invoice.` |

Run the node once. Look for one draft with the subject and text above. Existing workflows can also use **RFC822 Formatted Email** to pass the whole message as text.

## Store an existing draft with attachments

**Read File(s) From Disk → Append Email**

1. Read a complete EML file into the binary field `data`. You can use `invoices-1.eml` from [Archive emails](archive-emails.md).
2. Add [Append Email](../operations/email/append-email/README.md). Choose your drafts folder in **Destination Mailbox**. Set **Input Format** to **Binary File** and **Input Binary Field** to `data`.
3. Turn on **Mark as Draft**. Leave **Internal Date** set to **Server Time**. The server uses the time you save the draft.

If you already have the message as UTF-8 text in `emlContent`, choose **RFC822 Text** and enter `{{ $json.emlContent }}`. Both formats need the complete message, including any attachments.

## Check the result

Run [Get Many](../operations/email/get-many/README.md) in the drafts folder. Turn on **Flags → Is Draft** and select **Include Message Parts → Flags**. Check that the result includes `\Draft`. Before you send the message, open the draft in your email app and check the recipients and attachments.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
