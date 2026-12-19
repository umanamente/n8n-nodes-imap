[User guide](README.md)

# Understanding IMAP

IMAP lets a workflow inspect and change mail stored on a server. SMTP handles sending. Saving a draft or appending an EML file places a message in a mailbox without delivering it to recipients.

## Accounts and mailboxes

Credentials select an account. A mailbox is a folder within it. Names such as `Drafts`, `Sent` and `Trash` vary by provider and language. A nested folder named `2024` might have a path such as `Invoices/2024` or `Invoices.2024`. Use the full `path` returned by [Mailbox → Get Many](operations/mailbox/get-many/README.md).

## UIDs and UIDVALIDITY

A UID identifies a message within a mailbox for as long as its UIDVALIDITY stays the same. A sequence number (`seq`) can change as other messages are removed.

For a durable processing record, keep the account identifier, mailbox path, `uidValidity` and `uid` together. Get `uidValidity` from [Get Status](operations/mailbox/get-status/README.md). If it changes, refresh the folder listing and rebuild your UID lookup before resuming. Keep large identifiers in their returned string form.

For example, UID `1` in `INBOX` and UID `1` in `Archive` can refer to unrelated messages. After copying, use the destination UID from the result or locate the copy in that folder. The `Message-ID` header can help with verification, but copies can share it and some messages lack it.

## Internal date and Date header

| Timestamp | Where it comes from | Where to read it |
| --- | --- | --- |
| Internal date | IMAP metadata for this copy, often the original receipt time | **Get Many → Include Message Parts → Internal Date**, or **Download as EML → Include Internal Date** |
| Date header | The sender's declared message time | `envelope.date` when available, or the original message header |

A message dated `Thu, 29 Feb 2024 23:45:00 -0800` has a sender time of `2024-03-01T07:45:00Z`. The mailbox may have received it at `08:10:00Z`. Choose **Original Internal Date** in [Append Email](operations/email/append-email/README.md) to carry that later time across accounts.

## Flags and keywords

| System flag | Meaning |
| --- | --- |
| `\Seen` | Read |
| `\Answered` | Replied to |
| `\Flagged` | Marked for attention |
| `\Draft` | Draft |
| `\Deleted` | Marked for removal on expunge |
| `\Recent` | Server-managed session state on servers that report it |

A keyword such as `Reviewed` is a custom flag. Support for storing keywords varies by account and folder. The three flag controls serve different purposes.

- **Get Many → Flags** filters the search. **Include Message Parts → Flags** requests the current states in the result.
- [Set Flags](operations/email/set-flags/README.md) changes an existing message.
- [Append Email](operations/email/append-email/README.md#flags-and-keywords) sets the initial state of a new copy.

## EML and MIME

An EML file stores the complete message, including headers and body. MIME describes its parts, such as plain text, HTML, inline images and attachments. An attachment's part ID is local to that message. A part such as `2` can become the first downloaded binary field `attachment_0`.

**Binary File** keeps the original bytes, including older character encodings. **RFC822 Text** is convenient for messages already represented as UTF-8 strings. Conversion through text can change non-UTF-8 content. Save server metadata separately if you need it for [restoration](common-workflows/restore-emails.md).

## Copy, move or append

| Goal | Operation | What happens to the source |
| --- | --- | --- |
| Keep a second copy in the same account | [Copy](operations/email/copy/README.md) | Remains in place |
| File an existing message elsewhere in that account | [Move](operations/email/move/README.md) | Leaves the original folder |
| Import a file or transfer between accounts | [Append Email](operations/email/append-email/README.md) | Remains in place |
| Compose a draft directly from text fields | [Create Draft](operations/email/create-draft/README.md) | Creates a new draft |

For protocol details, see [IMAP](https://www.rfc-editor.org/rfc/rfc9051.html) and [Internet Message Format](https://www.rfc-editor.org/rfc/rfc5322.html).
