[User guide](../../README.md) / [Operations](../README.md)

# Mailbox operations

Choose **Resource → Mailbox** to work with folders. For a first connection, run **Get Many** and keep the full `path` of each folder you plan to use.

| Operation | Description |
| --- | --- |
| [Get Many](get-many/README.md) | List mailbox paths and optionally request status fields. |
| [Get Quota](get-quota/README.md) | Check storage usage and limits when the server supports quotas. |
| [Get Status](get-status/README.md) | Get counts and UID information for one mailbox. |
| [Create](create/README.md) | Create a top-level mailbox or a subfolder. |
| [Rename](rename/README.md) | Change the name of an existing mailbox. |

A folder can have a different display name and path. For example, the path `Invoices/2024` has the name `2024`. Use the separator returned by your server. The node has no operation for deleting mailboxes.

[Monitor mailboxes](../../common-workflows/monitor-mailboxes.md) · [Email operations](../email/README.md)
