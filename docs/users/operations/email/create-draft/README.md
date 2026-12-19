[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Create Draft

**Legacy** · Supported for existing workflows and composing simple drafts from individual fields. The operation stores each message with `\Draft` and lets the server assign the internal date. It sends no email.

For a prepared EML file or control over the date and flags, use [Append Email](../append-email/README.md).

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the account's existing drafts folder. The Draft flag alone does not select a folder. |
| Input Format | Fields | Choose **Fields** or **RFC822 Formatted Email**. |
| Subject | Empty | In **Fields**, enter the subject line. |
| From | Empty | In **Fields**, enter the sender address. |
| To | Empty | In **Fields**, enter the recipient address. |
| Text | Empty | In **Fields**, supply the plain text body. |
| RFC822 Formatted Email | Empty | Required in RFC822 mode. Supply the full message as text, including headers and a blank line before the body. |

## Example

Run once with **Mailbox** set to `Drafts` and **Input Format** set to **Fields**. Use `alice@example.test` for **From**, `pat@example.test` for **To**, `Invoice 1042` for **Subject** and `Please review the invoice.` for **Text**.

One output item contains the destination and any identifiers supplied by the server. For example, the second message in a test folder returned these fields.

```json
{ "destination": "Drafts", "uid": 2 }
```

Check the folder with [Get Many](../get-many/README.md) using **Flags → Is Draft** on. For a complete UTF-8 message from [Download as EML](../download-as-eml/README.md) with binary output off, select **RFC822 Formatted Email** and use `{{ $json.emlContent }}`.

## If a draft is hard to find

Check the actual folder name with [Mailbox → Get Many](../../mailbox/get-many/README.md). A client may display only its configured drafts folder. Verify both folder access and the Draft flag. For multipart composition, see [n8n-nodes-eml](https://github.com/umanamente/n8n-nodes-eml).

[Create email drafts](../../../common-workflows/create-email-drafts.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
