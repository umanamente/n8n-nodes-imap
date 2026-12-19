[User guide](../README.md) / [Common workflows](README.md)

# Organize emails

**Get Many → Move** for filing, or **Get Many → Copy** for a second copy in the same account.

## Prepare the folder once

Run [Mailbox → Get Many](../operations/mailbox/get-many/README.md). If `Invoices` is missing, use [Mailbox → Create](../operations/mailbox/create/README.md) with **Top Level Mailbox** on and **Mailbox Name** set to `Invoices`. Confirm the returned path. Keep folder creation outside the per-message loop.

## Preview and file

1. Choose [Email → Get Many](../operations/email/get-many/README.md) with **Mailbox** `INBOX`, **Search Filters → Subject Contains** `Invoice` and **Limit** `1`.
2. Check the returned subject and sender. With real mail, add a sender filter if a subject alone would match unrelated messages.
3. In [Move](../operations/email/move/README.md) set **Source Mailbox** to `INBOX`, **Email UID** to `{{ $json.uid }}` and **Destination Mailbox** to `Invoices`. Use the same credentials.

## Check the result

Search `Invoices` for the invoice and confirm it has left `INBOX`. If you used [Copy](../operations/email/copy/README.md), expect it in both folders. Copying leaves the source eligible for the next search. For a recurring copy job, record completed UIDs or use a processing keyword.

To file into an account with different credentials, follow [Copy email between IMAP accounts](transfer-between-accounts.md).

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
