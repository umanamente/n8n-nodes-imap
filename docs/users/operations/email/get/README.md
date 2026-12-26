[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Get

Get one message by its UID. You get the sender, recipients, subject, date, flags, a list of attachments and the message text in one compact item.

Use **Get** when a later step or an AI agent needs to read a message. To get the original file, use [Download as EML](../download-as-eml/README.md).

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the folder where you found the UID. |
| Email UID | Empty | Required. Enter the UID of one message. You can use `{{ $json.uid }}` from [Get Many](../get-many/README.md). Lists and ranges aren't accepted. |
| Max Text Length | `20000` | The node cuts longer message text after this many characters. An expression or an AI model can't change this setting. |

## Example

Suppose **Get Many** found a message with `uid` equal to `4217` in `INBOX`.

1. Connect **Get Many** to **Get**. Use the same account and folder in both nodes.
2. Set **Email UID** to `{{ $json.uid }}` and run the node.

You get one item for the message.

```json
{
  "uid": 4217,
  "mailboxPath": "INBOX",
  "date": "2024-03-01T08:10:00.000Z",
  "subject": "Invoice 1042",
  "from": [{ "name": "Anna Example", "address": "anna@example.com" }],
  "to": [{ "address": "you@example.com" }],
  "cc": [],
  "replyTo": [],
  "messageId": "<1042@example.com>",
  "flags": ["\\Seen"],
  "size": 18230,
  "attachments": [{ "partId": "2", "filename": "invoice.pdf", "type": "application/pdf", "size": 15012 }],
  "text": "Hello,\n\nplease find invoice 1042 attached.",
  "textTruncated": false
}
```

## Output

| Field | What it holds |
| --- | --- |
| `uid`, `mailboxPath` | The message's UID and the folder it's in. Use both in later steps. |
| `date` | The date from the message's `Date` header in UTC, or `null` if the server doesn't provide one. |
| `subject` | The subject line. |
| `from`, `to`, `cc` | Lists of addresses. Each entry has an `address` and, if the message gives one, a `name`. |
| `replyTo` | The addresses that replies should go to. The list is empty when replies go to the sender. |
| `messageId` | The value of the `Message-ID` header, or `null`. |
| `flags` | The flags and keywords on the server, such as `\Seen`. |
| `size` | The size of the message in bytes, or `null`. |
| `attachments` | One entry per attachment with its `partId`, `filename`, `type` and `size`. Use `partId` in [Download Attachment](../download-attachment/README.md). |
| `text` | The message text. See below. |
| `textTruncated` | `true` when the text was longer than **Max Text Length** and the node cut it. |

### Message text

If the message has a plain text body, `text` holds that body. If it has only an HTML body, the node converts it to the text a person would see in a mail program. Links keep their address in square brackets, for example `Pay now [https://example.com/pay]`.

The node leaves out scripts, styles, comments, elements hidden with the `hidden` attribute or with inline styles such as `display: none`, and invisible characters. Subject, names and file names are kept on one line.

A message with no text body gives an empty `text`.

## If the message isn't found

The node reports an error such as `No email with UID 4217 was found in mailbox "INBOX".` UIDs belong to one folder. Check that the UID comes from this folder and that nobody moved or deleted the message after your search.

Getting a message doesn't mark it as read.

[Use with AI agents](../../../ai-agents.md) · [Get Many](../get-many/README.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
