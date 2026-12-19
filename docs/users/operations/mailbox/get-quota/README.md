[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Get Quota

Check how much storage you've used and how much your provider allows. This limit is your quota. Each input item checks the quota for one folder. Several folders can share a quota.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Start with the inbox to check storage for the whole account. If your provider sets a limit for each folder, choose the folder you want to check. |

## Example

Set **Mailbox** to `INBOX` and run **Mailbox → Get Quota** once. In this example, the account has used 1 KiB of its 100 MiB limit.

```json
{
  "path": "INBOX",
  "quotaRoot": "User quota",
  "storage": {
    "usage": 1024,
    "limit": 104857600,
    "status": "0%"
  }
}
```

The node reports `storage.usage` and `storage.limit` in bytes. It rounds the percentage, so even a folder with mail can show 0%.

For an alert at 90%, compare the two numbers with `{{ $json.storage.usage >= $json.storage.limit * 0.9 }}`. The result here is `false`. Only use this expression if both numbers are present and the limit is greater than zero.

## If the output is empty

You may get no items if the server doesn't support IMAP QUOTA or if the request fails. You may also get a folder path without any storage figures. In both cases, you don't know how much storage is available.

Ask your provider if the server supports quotas. To check message counts separately, use [Get Status](../get-status/README.md).

[Monitor mailboxes](../../../common-workflows/monitor-mailboxes.md) · [IMAP QUOTA extension](https://www.rfc-editor.org/rfc/rfc9208.html)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
