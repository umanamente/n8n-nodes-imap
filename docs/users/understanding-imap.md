[User guide](README.md)

# Understanding IMAP

IMAP lets your workflow read and change email on a mail server. SMTP sends email. Saving a draft or adding an EML file to a folder doesn't send it to anyone.

## Accounts and mailboxes

Your credentials tell n8n which email account to use. A mailbox is a folder in that account. The names of folders like `Drafts`, `Sent` and `Trash` depend on your provider and language.

For example, a folder named `2024` inside Invoices might have the path `Invoices/2024` or `Invoices.2024`. Use the full `path` from [Mailbox → Get Many](operations/mailbox/get-many/README.md).

## UIDs and UIDVALIDITY

A UID is the number that identifies a message in one folder. The server also gives that folder a value called UIDVALIDITY. A saved UID identifies the same message in that folder as long as UIDVALIDITY stays the same.

A sequence number (`seq`) tells you the message's position in the folder. It can change when someone removes other messages.

To keep track of messages between runs, save the account ID, full folder path, `uidValidity` and `uid` together. You can get `uidValidity` from [Get Status](operations/mailbox/get-status/README.md). Keep large IDs as strings when the node returns them that way.

If UIDVALIDITY changes, stop using the old UIDs. List the folder's messages again and rebuild your list of UIDs before you continue.

For example, UID `1` in `INBOX` and UID `1` in `Archive` can refer to completely different messages. After you copy a message, use the UID the server returns for the copy. If it doesn't return one, look for the copy in the destination folder. The `Message-ID` header can help you check a match, but copies can share it and some messages have no such header.

## Internal date and Date header

| Timestamp | Where it comes from | Where to read it |
| --- | --- | --- |
| Internal date | The time the IMAP server stores for this copy, often the time it arrived | **Get Many** with **Output → Raw** and **Include Message Parts → Internal Date**, or **Download as EML → Include Internal Date** |
| Date header | The date and time the sender put in the message | `date` in **Get** and **Get Many**, or `envelope.date` with **Output → Raw**, if the server provides it |

Suppose the Date header says `Thu, 29 Feb 2024 23:45:00 -0800`. In UTC, that's `2024-03-01T07:45:00Z`. The message may have arrived later, at `08:10:00Z`. To keep that later time when you copy mail to another account, choose **Original Internal Date** in [Append Email](operations/email/append-email/README.md).

## Flags and keywords

| System flag | What it means |
| --- | --- |
| `\Seen` | Read |
| `\Answered` | Replied to |
| `\Flagged` | Marked as important |
| `\Draft` | Draft |
| `\Deleted` | Marked for permanent removal the next time the server clears deleted mail (expunge) |
| `\Recent` | Recent in this session. The server controls this flag, and some servers don't report it. |

A keyword is a custom flag, such as `Reviewed`. Whether you can save keywords depends on the account and folder. Choose where to work with flags based on what you want to do.

- **Get Many → Flags** lets you search by flag. Each result lists the message's flags in `flags`. With **Output → Raw**, select **Include Message Parts → Flags** to see them.
- [Set Flags](operations/email/set-flags/README.md) changes flags on a message that's already in the folder.
- [Append Email](operations/email/append-email/README.md#flags-and-keywords) sets flags when you save a new copy.

## EML and MIME

An EML file holds the whole message, including its headers and body. MIME describes how the message fits together. Plain text, HTML, embedded images and attachments can each have their own part.

A part ID only has meaning within one message. For example, part `2` might be the first file you download. In n8n you'll find it in the binary field `attachment_0`.

- Choose **Binary File** to keep every byte of the original message, even if it uses an older character encoding.
- Choose **RFC822 Text** if you already have the message as a UTF-8 string. Converting a message from another encoding to text can change its bytes.

If you want to [restore the message](common-workflows/restore-emails.md) with its IMAP date and flags, save those details separately from the EML file.

## Copy, move or append

| Goal | Operation | What happens to the source |
| --- | --- | --- |
| Keep a second copy in the same account | [Copy](operations/email/copy/README.md) | The original stays in its folder. |
| Put a message in another folder in the same account | [Move](operations/email/move/README.md) | The message leaves the original folder. |
| Import a file or copy mail between accounts | [Append Email](operations/email/append-email/README.md) | The original stays in place. |
| Write a draft using text fields | [Create Draft](operations/email/create-draft/README.md) | You get a new draft. |

For the full technical details, see [IMAP](https://www.rfc-editor.org/rfc/rfc9051.html) and [Internet Message Format](https://www.rfc-editor.org/rfc/rfc5322.html).
