[User guide](../../README.md) / [Operations](../README.md)

# Email operations

Choose **Resource → Email** to work with messages. Use **Get Many** to find a message's ID (UID). If you already have a complete message to save, start with **Append Email**.

| Operation | Description |
| --- | --- |
| [Get Many](get-many/README.md) | Search by date, flags or text. Choose which parts of each message you want. |
| [Download as EML](download-as-eml/README.md) | Download the whole message as a binary EML file or RFC822 text. You can also get its internal date and flags. |
| [Download Attachment](download-attachment/README.md) | Download selected parts of a message (MIME parts) or all attachments as binary files. |
| [Delete](delete/README.md) | Permanently delete messages by UID. |
| [Move](move/README.md) | Move messages to another folder in the same account. |
| [Copy](copy/README.md) | Copy messages to another folder in the same account. |
| [Set Flags](set-flags/README.md) | Add or remove standard flags and custom labels (keywords) on existing messages. |
| [Create Draft](create-draft/README.md) *(Legacy)* | Write a draft using separate fields or RFC822 text. This always sets `\Draft`. |
| [Append Email](append-email/README.md) *(Recommended for imports)* | Save an EML file or RFC822 message. Choose the internal date, flags and keywords, and decide whether to save it as a draft. |

## Which operation fits?

- **Within one account**, use **Copy** to keep the original in its folder or **Move** to put it in another folder.
- **Between accounts**, connect **Download as EML** to **Append Email**. Use the destination account's credentials for the second node. [Follow the transfer guide](../../common-workflows/transfer-between-accounts.md).
- **For a draft**, use **Create Draft** to fill in a few fields. If you have a complete EML file, use **Append Email** with **Mark as Draft** on. Both save the message without sending it.

[Mailbox operations](../mailbox/README.md) · [Common workflows](../../common-workflows/README.md)
