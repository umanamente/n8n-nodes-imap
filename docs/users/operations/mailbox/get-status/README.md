[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Get Status

Check the message counts and UID details for one folder. You can see if there's unread mail without downloading the messages.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose a folder. If [Get Many](../get-many/README.md) gives you a list of folders, select **Path** and enter `{{ $json.path }}` to check each one. |

## Example

Connect a **Manual Trigger** to **Mailbox → Get Status**. Run it on an inbox with one unread message. One input item gives you one result.

```json
{
  "path": "INBOX",
  "messages": 1,
  "unseen": 1,
  "uidNext": 2,
  "uidValidity": "1797709947"
}
```

- `messages` counts all messages. `unseen` counts unread messages. Here an **IF** node with `{{ $json.unseen > 0 }}` takes the true branch.
- `uidNext` is the next UID the server expects to use. To get the UIDs of messages already in the folder, use [Email → Get Many](../../email/get-many/README.md).
- Save `uidValidity` with your UIDs. Your server chooses this value, so yours may differ from the example. The node returns `uidValidity` and `highestModseq` as strings to keep all their digits.
- Some servers also return `recent` and `highestModseq`.

## If counts look wrong

Check that **Mailbox** matches the folder you're viewing in your email app. Use `unseen` for the unread count. The value of `recent` depends on the server and your current session. Counts can change between checks if another app updates the folder.

[Monitor mailboxes](../../../common-workflows/monitor-mailboxes.md) · [UIDs and UIDVALIDITY](../../../understanding-imap.md#uids-and-uidvalidity)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
