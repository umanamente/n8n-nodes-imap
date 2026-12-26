[User guide](../../README.md) / [Operations](../README.md)

# Email operations

Choose **Resource → Email** to work with messages. Use **Get Many** to find a message's ID (UID). If you already have a complete message to save, start with **Append Email**.

| Operation | Description |
| --- | --- |
| [Get Many](get-many/README.md) | Search by date, flags or text. Get a compact summary of each message or the raw IMAP data. |
| [Get](get/README.md) | Get one message by UID with its text and a list of its attachments. |
| [Download as EML](download-as-eml/README.md) | Download the whole message as a binary EML file or RFC822 text. You can also get its internal date and flags. |
| [Download Attachment](download-attachment/README.md) | Download selected parts of a message (MIME parts) or all attachments as binary files. |
| [Delete](delete/README.md) | Permanently delete messages by UID. |
| [Move](move/README.md) | Move messages to another folder in the same account. |
| [Copy](copy/README.md) | Copy messages to another folder in the same account. |
| [Set Flags](set-flags/README.md) | Add or remove standard flags and custom labels (keywords) on existing messages. |
| [Create Draft](create-draft/README.md) *(Legacy)* | Write a draft using separate fields or RFC822 text. This always sets `\Draft`. |
| [Append Email](append-email/README.md) *(Recommended for imports)* | Save an EML file or RFC822 message. Choose the internal date, flags and keywords, and decide whether to save it as a draft. |

## Which operation fits?

- **To read a message**, use **Get**. To keep the original file, use **Download as EML**.
- **Within one account**, use **Copy** to keep the original in its folder or **Move** to put it in another folder.
- **Between accounts**, connect **Download as EML** to **Append Email**. Use the destination account's credentials for the second node. [Follow the transfer guide](../../common-workflows/transfer-between-accounts.md).
- **For a draft**, use **Create Draft** to fill in a few fields. If you have a complete EML file, use **Append Email** with **Mark as Draft** on. Both save the message without sending it.

<a name="email-uid"></a>

## Choosing messages by UID

**Delete**, **Move**, **Copy** and **Set Flags** work on the messages you name in **Email UID**. These operations share two settings and report what they did in the same way.

| Parameter | Default | How to use it |
| --- | --- | --- |
| Allowed UID Input | List of UIDs | **List of UIDs** accepts one UID or several UIDs separated by commas, such as `12,15,19`. **List and Ranges** also accepts ranges such as `10:20` or `1:*`. One range can select a whole folder. |
| Max Emails per Call | `10` | If **Email UID** selects more messages than this, the node stops before it changes anything. Raise the number for larger batches. |

You can't set these two fields with an expression, and an AI model can't change them.

Before the node changes anything, it asks the server which of the messages exist. It then works on exactly those messages. The result shows what happened.

- `uids` lists the UIDs of the messages the node worked on.
- `notFound` lists the UIDs from your list that don't exist in the folder. Ranges don't add entries here.

If none of the messages exist, the node reports an error such as `No email with UID 999 was found in mailbox "INBOX". Nothing was changed.` With a range such as `500:*`, the node works only on messages whose UID is 500 or higher.

When an AI model fills in **Email UID**, ranges are never accepted. See [Use with AI agents](../../ai-agents.md).

### Nodes of version 1

These settings belong to node version 1.1. A node that was in your workflow before this version keeps version 1 and works as before. It sends **Email UID** to the server as you entered it, ranges included. It doesn't check which messages exist, so the result has no `uids` or `notFound` and reports success even when no message matched. To see a node's version, open the node and look at the bottom of its **Settings** tab. To use the new settings, add a new IMAP node.

[Mailbox operations](../mailbox/README.md) · [Use with AI agents](../../ai-agents.md) · [Common workflows](../../common-workflows/README.md)
