[User guide](../README.md)

# Operations

Choose **Resource** first, then **Operation**. The resource determines what **Get Many** lists.

| Resource | Use it to |
| --- | --- |
| [Mailbox](mailbox/README.md) | Discover folder paths, check counts or quotas, create a folder or rename it. |
| [Email](email/README.md) | Find messages, download content, change flags, file messages or store a prepared email. |

## Reading the examples

- Each incoming n8n item runs the operation once. Use a single manual trigger item for a single search or folder change.
- **Mailbox** selectors default to `INBOX`. Use **List** to choose a folder or **Path** to enter its full server path. Get paths from [Mailbox → Get Many](mailbox/get-many/README.md).
- Set **Email UID** to the expression `{{ $json.uid }}` when the previous step returned one message from the same mailbox. Check the [UID rules](../understanding-imap.md#uids-and-uidvalidity) before combining results from several accounts.
- JSON examples show the relevant fields of one output item. Your server assigns identifiers and may supply additional fields. Files appear in the **Binary** tab of the same item.
- Defaults in optional collections apply when you add a setting. Removing a filter from the collection clears that restriction.

[Common workflows](../common-workflows/README.md) · [Troubleshooting](../troubleshooting.md)
