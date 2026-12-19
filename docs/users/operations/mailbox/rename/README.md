[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Rename

Change a folder name in the selected account. Every workflow that refers to the old path may need updating. Run once for the folder you intend to rename.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Select the existing folder explicitly. Use an ordinary test folder for the first run. |
| New Mailbox Name | Empty | Enter the desired destination name. For a nested folder, include the parent path and the server's separator. |

## Example

Select `Receipts` in **Mailbox**, enter `Invoices` in **New Mailbox Name** and execute **Rename**. The result contains the previous and new paths.

```json
{ "path": "Receipts", "newPath": "Invoices" }
```

Refresh [Get Many](../get-many/README.md) to verify the new path. To use the renamed folder immediately, set the next **Mailbox** selector to **Path** with `{{ $json.newPath }}`.

## If the rename is refused

Check for a name collision, an inaccessible parent or a provider-managed folder. Renaming `INBOX` has special IMAP semantics. Use [Move](../../email/move/README.md) to move selected messages into an existing folder.

[Create a folder](../create/README.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
