[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Create Draft

**Legacy** · You can still use **Create Draft** in existing workflows or write a simple draft by filling in a few fields. The node always sets `\Draft` and lets the server choose the internal date. It saves the message without sending it.

Use [Append Email](../append-email/README.md) if you have an EML file or want to choose the date and flags yourself.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the drafts folder that already exists in your account. Setting the Draft flag doesn't select this folder for you. |
| Input Format | Fields | Choose **Fields** to write a message or **RFC822 Formatted Email** to provide a complete one. |
| Subject | Empty | In **Fields**, enter the subject line. |
| From | Empty | In **Fields**, enter the sender's email address. |
| To | Empty | In **Fields**, enter the recipient's email address. |
| Text | Empty | In **Fields**, write the message in plain text. |
| RFC822 Formatted Email | Empty | Required in RFC822 mode. Enter the complete message as text, with the headers first, a blank line and then the body. |

## Example

1. Set **Mailbox** to `Drafts` and **Input Format** to **Fields**.
2. Enter `alice@example.test` in **From** and `pat@example.test` in **To**.
3. Enter `Invoice 1042` in **Subject** and `Please review the invoice.` in **Text**.
4. Run the node once.

You'll get one item with the folder name and any IDs the server returns. Here's the result for the second message in a test folder.

```json
{ "destination": "Drafts", "uid": 2 }
```

To find the draft, run [Get Many](../get-many/README.md) in that folder with **Flags → Is Draft** on.

You can also start with a complete UTF-8 message from [Download as EML](../download-as-eml/README.md). Turn off binary output on download. In **Create Draft**, choose **RFC822 Formatted Email** and enter `{{ $json.emlContent }}`.

## If a draft is hard to find

Some email apps only show drafts from one folder. Use [Mailbox → Get Many](../../mailbox/get-many/README.md) to find its exact name. Make sure you can access that folder and the message has the Draft flag.

To build a message with several parts, such as HTML and attachments, see [n8n-nodes-eml](https://github.com/umanamente/n8n-nodes-eml).

[Create email drafts](../../../common-workflows/create-email-drafts.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
