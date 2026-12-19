[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Get Many

Search one folder and return one item per matching message. Use this operation to get UIDs for later steps. Start with only the envelope, then add content as needed.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Select the folder whose UIDs you need. |
| Date Range | Unrestricted | Set **Since** for an inclusive start day and **Before** for an exclusive end day. IMAP searches the internal date at day precision. |
| Flags | No filter | Add each required message state. An omitted flag allows either state. |
| Search Filters | No filter | Add one or more conditions. Messages must satisfy all of them. |
| Limit | `50` | Maximum number fetched per input, minimum `1`. The node takes the first matching UIDs returned by the server. |
| Include Message Parts | Empty | Request optional fields described below. |
| Include All Headers | On | Appears when **Headers** is selected. Turn off to choose specific headers. |
| Headers to Include | Empty | When **Include All Headers** is off, enter comma-separated names such as `message-id,subject`. |

### Flags

Under **Flags → Add Flag**, turn a condition on to require a state or off to exclude it. For unread mail, explicitly add **Is Seen (Read)** and leave it off.

- **Is Answered**, **Is Deleted**, **Is Draft** and **Is Seen (Read)** start off when added.
- **Is Flagged** and **Is Recent** start on. Recent depends on the server and session.
- **Custom Flag (Set)** and **Custom Flag (Not Set)** each take one keyword such as `Reviewed`.

### Search filters

Use **From Contains**, **To Contains**, **CC Contains** or **BCC Contains** to search address fields. A message may lack a BCC header. **Subject Contains** searches the subject and **Text Contains** searches the body. Use **UID** for a single UID or a comma-separated list from this mailbox. The server performs the search.

## Output

Each matching item includes `uid`, `mailboxPath` and the message envelope when supplied. For example, `envelope.subject` is the subject and `envelope.from` contains sender details. With zero matches the operation returns zero items.

| Include Message Parts | Additional output |
| --- | --- |
| Text Content | `textContent`, or `null` if a plain text part is unavailable |
| HTML Content | `htmlContent`, or `null` if an HTML part is unavailable |
| Attachments Info | `attachmentsInfo` with MIME part IDs, file names when available and metadata for attachment parts |
| Flags | `flags` array with system flags and server keywords |
| Internal Date | `internalDate` in UTC or `null` when unavailable |
| Size | `size` in bytes for the message |
| Body Structure | `bodyStructure` describing the MIME tree |
| Headers | `headers` object with parsed values, such as `headers["message-id"]` |

## Example

In `INBOX`, add **Flags → Is Seen (Read)** and set it to off. Set **Search Filters → Subject Contains** to `Invoice` and **Limit** to `10`. Select **Internal Date** and **Attachments Info**. An unread invoice can return these fields.

```json
{
  "uid": 1,
  "mailboxPath": "INBOX",
  "envelope": { "subject": "Invoice 1042" },
  "internalDate": "2024-03-01T08:10:00.000Z",
  "attachmentsInfo": [{ "partId": "2", "filename": "invoice.txt" }]
}
```

Use `{{ $json.uid }}` in [Download as EML](../download-as-eml/README.md) or [Download Attachment](../download-attachment/README.md).

## If results are unexpected

Remove filters one at a time, check the folder and allow for day boundaries. **Limit** applies after the server search. Repeating an unchanged search can return the same items. Narrow a large search before selecting body parts.

[Process unread emails](../../../common-workflows/process-unread-emails.md) · [Organize emails](../../../common-workflows/organize-emails.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
