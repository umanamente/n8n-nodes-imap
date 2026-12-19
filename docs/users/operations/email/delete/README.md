[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Delete

Permanently remove one or more messages from a folder.

> [!WARNING]
> **Delete** can be irreversible. For a recoverable filing step, use [Move](../move/README.md) with the account's Trash folder. On servers without selective expunge support, a purge can also remove other messages already flagged for deletion in the same folder.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Select the folder containing the messages. Confirm its full path. |
| Email UID | Empty | Required. Supply one UID or a comma-separated list from that folder. |

## Example with a disposable copy

1. In a test account, [copy](../copy/README.md) a synthetic message to an otherwise empty folder named `Sandbox`.
2. Use [Get Many](../get-many/README.md) in `Sandbox`. Inspect the subject and UID of the single test copy.
3. Set **Mailbox** to `Sandbox` and **Email UID** to `{{ $json.uid }}`. Run once against the verified item.

For a numeric UID of `1`, the successful command returns one item.

```json
{ "uid": 1, "deleted": true }
```

Run [Mailbox → Get Status](../../mailbox/get-status/README.md) for `Sandbox` again. The count should now be zero. The original in the other folder is unaffected.

## If the result is unclear

`uid` echoes the supplied value, including a list if provided. A successful command reports the request outcome. Check the folder to verify which messages were present and removed. If the server refuses the command, verify delete and expunge permissions.

[Set Flags](../set-flags/README.md) can set or clear `\Deleted` before a purge.

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
