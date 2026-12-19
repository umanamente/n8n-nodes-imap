[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Create

Create a folder in the connected account. Use one input item per folder. Run this setup step once before processing a list of messages.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Top Level Mailbox | On | Leave on for a folder at the account root. Turn off to select a parent. |
| Mailbox | `INBOX` | Visible for a child folder. Choose the existing parent. |
| Mailbox Name | Empty | Enter the name of the new folder. For a child, enter only the last component. |

## Example

With **Top Level Mailbox** on, set **Mailbox Name** to `Receipts`. A successful creation returns an item like this.

```json
{ "path": "Receipts", "created": true }
```

To create a child under an existing `Invoices` folder, turn **Top Level Mailbox** off, select `Invoices` in **Mailbox** and set **Mailbox Name** to `2024`. On a server using `/`, the returned path is `Invoices/2024`. The server supplies the separator.

## If creation fails

Check [Get Many](../get-many/README.md) for the actual parent and an existing folder of that name. Some accounts allow children only under a particular root. Confirm the account can create folders there. Check `created` and the returned path before routing mail into the folder.

[Rename a folder](../rename/README.md) · [Organize emails](../../../common-workflows/organize-emails.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
