[User guide](../../README.md) / [Operations](../README.md)

# Email operations

Choose **Resource → Email** to work with messages. Start with **Get Many** to find a UID, or supply a complete message to **Append Email**.

| Operation | Description |
| --- | --- |
| [Get Many](get-many/README.md) | Find messages by date, flags or search terms and choose which parts to retrieve. |
| [Download as EML](download-as-eml/README.md) | Download a complete message as binary EML or RFC822 text, optionally with its internal date and flags. |
| [Download Attachment](download-attachment/README.md) | Retrieve selected MIME parts or all attachments as binary files. |
| [Delete](delete/README.md) | Permanently delete messages by UID. |
| [Move](move/README.md) | Move messages to another mailbox in the same account. |
| [Copy](copy/README.md) | Copy messages to another mailbox in the same account. |
| [Set Flags](set-flags/README.md) | Add or remove system flags and custom keywords on existing messages. |
| [Create Draft](create-draft/README.md) *(Legacy)* | Compose a draft from individual fields or RFC822 text. Always sets `\Draft`. |
| [Append Email](append-email/README.md) *(Recommended for imports)* | Store an EML file or RFC822 message with control over the internal date, draft status, flags and keywords. |

## Which operation fits?

- For messages already in the same account, use **Copy** to keep the original or **Move** to file it elsewhere.
- For another account, connect **Download as EML** to **Append Email** with different credentials. [Follow the transfer guide](../../common-workflows/transfer-between-accounts.md).
- To prepare a draft from a few fields, use **Create Draft**. For a complete EML file, use **Append Email** with **Mark as Draft** on. Both operations store messages without sending them.

[Mailbox operations](../mailbox/README.md) · [Common workflows](../../common-workflows/README.md)
