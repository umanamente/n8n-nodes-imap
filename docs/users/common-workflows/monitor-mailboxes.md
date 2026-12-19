[User guide](../README.md) / [Common workflows](README.md)

# Monitor mailboxes

**Manual Trigger → Get Status** and **Manual Trigger → Get Quota**

Start with two independent branches. This lets the count check run even if the quota request produces no items.

## Check unread messages

Choose [Mailbox → Get Status](../operations/mailbox/get-status/README.md) with **Mailbox** set to `INBOX`. In an IF node, use the Boolean expression `{{ $json.unseen > 0 }}` and test for true. An inbox with one unread message follows the true branch. A value of zero follows the false branch.

For several folders, use [Mailbox → Get Many](../operations/mailbox/get-many/README.md) and add **Message Count** and **Unseen Count**. Read `status.unseen` on each item where the server supplies it. Alternatively, connect **Get Status** and set **Mailbox → Path** to `{{ $json.path }}` to query each folder in turn.

## Check storage

Choose [Mailbox → Get Quota](../operations/mailbox/get-quota/README.md) with **Mailbox** set to `INBOX`. Check for numeric `storage.usage` and a positive `storage.limit` before applying a threshold.

Use `{{ $json.storage.usage >= $json.storage.limit * 0.9 }}` as a Boolean condition for 90% usage. A quota of 100 MiB with 1 KiB in use returns false. Do not sum quotas for folders sharing one quota root.

## Check the result

Compare each result with the provider's mailbox and storage displays. If quota information is missing, treat the check as unavailable. Once verified, replace the manual trigger with a schedule and choose how to handle each branch. Record the last alert state to avoid repeated notifications.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
