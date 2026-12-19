[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Get Status

Read the current counts and identifiers for one folder. This is a lightweight way to check for unread mail before fetching message details.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Select the folder to inspect. To process a folder list, use **Path** with `{{ $json.path }}` from [Get Many](../get-many/README.md). |

## Example

Connect a Manual Trigger to **Mailbox → Get Status** and run it against an inbox containing one unread message. One input returns one status item.

```json
{
  "path": "INBOX",
  "messages": 1,
  "unseen": 1,
  "uidNext": 2,
  "uidValidity": "1797709947"
}
```

- `messages` and `unseen` are total and unread counts. An IF node with `{{ $json.unseen > 0 }}` follows the true branch here.
- `uidNext` predicts a future UID. Use [Email → Get Many](../../email/get-many/README.md) to obtain the UIDs of actual messages.
- Retain `uidValidity` with saved UIDs. The node serializes large integer identifiers as strings.
- The server can also report `recent` and `highestModseq`. Support varies.

## If counts look wrong

Check **Mailbox** against the folder open in your mail client. Use `unseen` for unread mail. `recent` depends on session and server behavior. A later search may see a different count if another client changes the mailbox.

[Monitor mailboxes](../../../common-workflows/monitor-mailboxes.md) · [UIDs and UIDVALIDITY](../../../understanding-imap.md#uids-and-uidvalidity)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
