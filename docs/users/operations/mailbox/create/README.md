[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Create

Create a folder in your email account. The node creates one folder per input item. Run it once before you start processing a list of messages.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Top Level Mailbox | On | Leave this on to create a folder at the top level. Turn it off to create a subfolder. |
| Mailbox | `INBOX` | This setting appears when you create a subfolder. Choose the folder that will contain it. |
| Mailbox Name | Empty | Enter the new folder's name. For a subfolder, leave out the parent folder's path. |

## Example

Leave **Top Level Mailbox** on and set **Mailbox Name** to `Receipts`. When the server creates the folder, you'll see a result like this.

```json
{ "path": "Receipts", "created": true }
```

To create a subfolder inside an existing `Invoices` folder, follow these steps.

1. Turn off **Top Level Mailbox**.
2. Choose `Invoices` in **Mailbox**.
3. Set **Mailbox Name** to `2024` and run the node.

The server chooses the separator. If it uses `/`, the new folder's path is `Invoices/2024`.

## If creation fails

Use [Get Many](../get-many/README.md) to check the parent folder's path and see if a folder with that name already exists. Some providers only let you create subfolders under a specific folder. Check that you have permission to create folders there.

Before you put messages in the new folder, check `created` and the path the node returned.

[Rename a folder](../rename/README.md) · [Organize emails](../../../common-workflows/organize-emails.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
