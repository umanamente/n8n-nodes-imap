[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Rename

Rename a folder in your email account. Run the node once for that folder. Afterwards, check any workflows that use the old path and update them as needed.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the folder you want to rename. For your first run, pick a test folder you created yourself. |
| New Mailbox Name | Empty | Enter the new name. For a subfolder, include the full path to its parent and the separator your server uses. |

## Example

Choose `Receipts` in **Mailbox**. Enter `Invoices` in **New Mailbox Name** and run **Rename**. The result shows both the old and new paths.

```json
{ "path": "Receipts", "newPath": "Invoices" }
```

Run [Get Many](../get-many/README.md) again to check the new path. To use the folder in the next node, set **Mailbox** to **Path** and enter `{{ $json.newPath }}`.

## If the rename is refused

Check if another folder already has that name. Make sure you can access the parent folder. Your provider may also restrict changes to certain folders. IMAP has special rules for renaming `INBOX`. If you only want to move selected messages into an existing folder, use [Move](../../email/move/README.md).

[Create a folder](../create/README.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
