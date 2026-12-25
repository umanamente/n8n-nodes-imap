[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Delete

Permanently delete one or more messages from a folder.

> [!WARNING]
> You may not be able to undo **Delete**. If you might need the messages later, use [Move](../move/README.md) to put them in your account's Trash folder.
>
> Some servers can't permanently remove just the messages you select. On these servers, deleting a message can also remove **other messages already marked for deletion** in that folder. This happens when the server doesn't support selective expunge.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Choose the folder that holds the messages. Double-check its full path. |
| Email UID | Empty | Required. Enter one UID from this folder or separate several UIDs with commas. |
| Allowed UID Input | List of UIDs | Choose **List and Ranges** to also accept ranges such as `10:20`. See [Choosing messages by UID](../README.md#email-uid). |
| Max Emails per Call | `10` | The node stops before it changes anything if **Email UID** selects more messages than this. |

## Example with a disposable copy

1. In a test account, [copy](../copy/README.md) a test message to an empty folder called `Sandbox`.
2. Run [Get Many](../get-many/README.md) in `Sandbox`. Make sure you see only the test copy. Check its subject and UID.
3. Set **Mailbox** to `Sandbox` and **Email UID** to `{{ $json.uid }}`. Run **Delete** once on that item.

If the message has the numeric UID `1`, a successful request returns one item.

```json
{ "uid": 1, "deleted": true, "uids": [1], "notFound": [] }
```

Run [Mailbox → Get Status](../../mailbox/get-status/README.md) again for `Sandbox`. It should now contain zero messages. The original stays in the other folder.

## If the result is unclear

The `uid` field repeats what you entered, including the full list if you supplied several UIDs. `uids` lists the messages the node deleted. `notFound` lists UIDs from your list that weren't in the folder.

If none of the UIDs exist, the node reports an error and deletes nothing. If **Email UID** selects more messages than **Max Emails per Call**, the node also stops before it deletes anything.

A node of [version 1](../README.md#nodes-of-version-1) returns only `uid` and `deleted`. Its success result tells you the server accepted the command. To see which messages it removed, compare the folder contents before and after the run.

If the server refuses the command, check that you have permission to mark messages for deletion and remove them permanently (expunge).

Before the server removes a message, you can use [Set Flags](../set-flags/README.md) to set or clear `\Deleted`.

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
