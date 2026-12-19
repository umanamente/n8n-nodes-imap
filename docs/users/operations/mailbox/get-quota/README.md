[User guide](../../../README.md) / [Operations](../../README.md) / [Mailbox](../README.md)

# Mailbox → Get Quota

Check how much storage the account has used. One input item requests the quota that applies to one folder. Several folders can share the same quota.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Start with the inbox for account-wide storage. Select a different path if your provider sets per-folder limits. |

## Example

Run **Mailbox → Get Quota** once with **Mailbox** set to `INBOX`. Here the server reports 1 KiB used out of 100 MiB.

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

`storage.usage` and `storage.limit` are bytes. The displayed percentage is rounded. For an alert, compare the numeric values. For example, `{{ $json.storage.usage >= $json.storage.limit * 0.9 }}` evaluates to `false` here. Use this expression only when both numbers exist and the limit is positive.

## If the output is empty

A server without IMAP QUOTA support or a failed quota request can produce zero items. A response can also contain a path without storage figures. Treat the quota as unknown in either case. Check support with the provider and use [Get Status](../get-status/README.md) separately for message counts.

[Monitor mailboxes](../../../common-workflows/monitor-mailboxes.md) · [IMAP QUOTA extension](https://www.rfc-editor.org/rfc/rfc9208.html)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
