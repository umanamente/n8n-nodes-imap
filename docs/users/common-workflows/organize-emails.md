[User guide](../README.md) / [Common workflows](README.md)

# Organize emails

**Get Many → Move** puts invoices in their own folder. **Get Many → Copy** keeps a copy in both folders of the same account.

## Prepare the folder once

1. Run [Mailbox → Get Many](../operations/mailbox/get-many/README.md) and look for `Invoices`.
2. If the folder is missing, use [Mailbox → Create](../operations/mailbox/create/README.md). Leave **Top Level Mailbox** on and set **Mailbox Name** to `Invoices`.
3. Check the folder path in the result. Create the folder once, outside the loop that processes messages.

## Preview and file

1. In [Email → Get Many](../operations/email/get-many/README.md), set **Mailbox** to `INBOX`. Set **Search Filters → Subject Contains** to `Invoice` and **Limit** to `1`.
2. Check the subject and sender. If other messages might have a similar subject, add a sender filter before you run this on real mail.
3. Connect [Move](../operations/email/move/README.md) using the same credentials. Choose `INBOX` for **Source Mailbox**, enter `{{ $json.uid }}` in **Email UID** and choose `Invoices` for **Destination Mailbox**.

## Check the result

Find the invoice in `Invoices` and check that it's gone from `INBOX`. If you used [Copy](../operations/email/copy/README.md), you should see it in both folders.

After a copy, the next search can find the original again. If this workflow runs regularly, save the UIDs you've processed or add a keyword to those messages.

To copy messages to another account with different credentials, follow [Copy email between IMAP accounts](transfer-between-accounts.md).

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
