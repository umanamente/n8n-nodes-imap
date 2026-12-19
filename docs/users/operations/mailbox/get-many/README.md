[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Get Many

Discover the folder structure of the connected account. Use the returned paths to select folders in other IMAP nodes. A single input item lists the account once.

## Parameters

**Include Status Fields** starts empty. Adding counts can take longer on accounts with many folders. Each choice requests one field under `status` when the server provides it.

| Choice | Field | Meaning |
| --- | --- | --- |
| Message Count | `messages` | Total messages in this folder |
| Recent Count | `recent` | Messages reported as recent for the session |
| Unseen Count | `unseen` | Messages without the Seen flag |
| UID Next | `uidNext` | Predicted next UID |
| UID Validity | `uidValidity` | Identifier for this folder's current UID assignment |
| Highest Modseq | `highestModseq` | Highest modification sequence reported by the server |

## Example

1. Connect a Manual Trigger and choose **Mailbox → Get Many**.
2. Add **Message Count** and **Unseen Count** under **Include Status Fields**.
3. Run once. Inspect one item per folder. The following example shows an empty subfolder.

```json
{
  "path": "Invoices/2024",
  "name": "2024",
  "status": { "messages": 0, "unseen": 0 }
}
```

Use `{{ $json.path }}` in **Mailbox → Path** on the next node. A direct connection processes every returned folder. Filter by `path` first to select just one.

## If a folder or count is missing

Check which folders the authenticated user can list. Keep the exact delimiter and spelling from `path`. Some servers list container folders that cannot hold messages. For a single folder's counts, try [Get Status](../get-status/README.md).

[Monitor mailboxes](../../../common-workflows/monitor-mailboxes.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
