[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Get Many

List the folders in your email account. Each input item gives you one full list. Use the paths in the results to select folders in other IMAP nodes.

## Parameters

By default, **Include Status Fields** is empty. Each option adds one field under `status` if your server provides it. Asking for message counts can take longer when you have many folders.

| Choice | Field | Meaning |
| --- | --- | --- |
| Message Count | `messages` | Total messages in this folder |
| Recent Count | `recent` | Messages the server marks as recent for this session |
| Unseen Count | `unseen` | Unread messages (those without the Seen flag) |
| UID Next | `uidNext` | The next UID the server expects to use |
| UID Validity | `uidValidity` | A value that tells you whether saved UIDs still apply to this folder |
| Highest Modseq | `highestModseq` | The highest change number (modification sequence) the server reports |

## Example

1. Connect a **Manual Trigger** to the IMAP node and choose **Mailbox → Get Many**.
2. Add **Message Count** and **Unseen Count** under **Include Status Fields**.
3. Run the node once. You'll see one item per folder. Here's an empty subfolder.

```json
{
  "path": "Invoices/2024",
  "name": "2024",
  "status": { "messages": 0, "unseen": 0 }
}
```

In the next node, set **Mailbox → Path** to `{{ $json.path }}`. If you connect the nodes directly, the next node runs for every folder. To use just one folder, filter by `path` first.

## If a folder or count is missing

Check which folders your account can list. Copy the spelling and separator exactly as they appear in `path`. Some folders can only hold other folders, so they have no messages to count. For counts from one folder, try [Get Status](../get-status/README.md).

[Monitor mailboxes](../../../common-workflows/monitor-mailboxes.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
