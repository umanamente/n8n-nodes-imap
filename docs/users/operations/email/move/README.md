[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Move

File one or more messages in another folder on the same account. A successful move removes the selected messages from the source. For an additional copy, use [Copy](../copy/README.md).

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Source Mailbox | `INBOX` | Folder in which you obtained the UIDs. |
| Email UID | Empty | One UID or a comma-separated list of UIDs in the source folder. |
| Destination Mailbox | `INBOX` | Select a different, existing folder on this account. |

## Example

Find an invoice with [Get Many](../get-many/README.md) in `INBOX`. Inspect the match, then choose `INBOX` as **Source Mailbox**, `{{ $json.uid }}` as **Email UID** and `Invoices` as **Destination Mailbox**. Run once per matching item.

A server that supplies UID mappings can return the following fields.

```json
{
  "path": "INBOX",
  "destination": "Invoices",
  "uidMap": { "1": 1 }
}
```

The key in `uidMap` is the source UID. The value is the destination UID. Here both folders happened to assign the same number. The server can also supply `uidValidity` for the destination. A single request with several UIDs yields one result item.

## If the move is interrupted

Check both folders before retrying. A server may implement movement through several steps. If the mapping is absent, search the destination for the moved message. Use the destination folder and its current UID for subsequent operations.

[Organize emails](../../../common-workflows/organize-emails.md) · [Copy across accounts](../../../common-workflows/transfer-between-accounts.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
