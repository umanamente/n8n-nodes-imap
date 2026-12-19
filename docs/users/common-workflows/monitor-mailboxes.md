[User guide](../README.md) / [Common workflows](README.md)

# Monitor mailboxes

**Manual Trigger → Get Status** and **Manual Trigger → Get Quota**

Connect both nodes directly to the **Manual Trigger**. That way, you still get message counts even if the server returns no storage information.

## Check unread messages

1. In [Mailbox → Get Status](../operations/mailbox/get-status/README.md), set **Mailbox** to `INBOX`.
2. Add an **IF** node. Use the Boolean expression `{{ $json.unseen > 0 }}` and check whether it's true.
3. Run the workflow. With one unread message, the workflow takes the true branch. With none, it takes the false branch.

To check several folders, use [Mailbox → Get Many](../operations/mailbox/get-many/README.md). Add **Message Count** and **Unseen Count**. Look for `status.unseen` in each item if your server provides it.

You can also connect **Get Status** to the list and set **Mailbox → Path** to `{{ $json.path }}`. This checks each folder in turn.

## Check storage

In [Mailbox → Get Quota](../operations/mailbox/get-quota/README.md), set **Mailbox** to `INBOX`. Check that `storage.usage` and `storage.limit` are numbers. The limit must be greater than zero.

Use `{{ $json.storage.usage >= $json.storage.limit * 0.9 }}` as a Boolean condition. It's true when you've used at least 90% of your storage. With 1 KiB used out of 100 MiB, it's false.

If several folders share the same storage limit (quota root), count it only once.

## Check the result

Compare both results with the counts and storage figures your provider shows. If the server gives you no quota information, the storage check is unavailable.

Once the results look right, replace the manual trigger with a schedule. Decide what each branch should do. Save the last alert state so you don't send the same notification on every run.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
