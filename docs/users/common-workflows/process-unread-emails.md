[User guide](../README.md) / [Common workflows](README.md)

# Process unread emails

**Manual Trigger → Find unread → Process the message → Set Flags**

Mark a message as read only after the downstream step succeeds. For a first run, use one disposable unread message with a subject containing `Invoice`.

## 1. Find work

Name an [Email → Get Many](../operations/email/get-many/README.md) node `Find unread`. Select `INBOX`, add **Flags → Is Seen (Read)** and leave the switch off. Add **Search Filters → Subject Contains** with `Invoice`. Start with **Limit** set to `1`.

Run this node alone first. Check `mailboxPath`, `uid` and `envelope.subject`. An empty result means there is no matching work.

## 2. Process each match

For example, [download and save an attachment](download-attachments.md). Connect only the success path to the next step. A node such as **Download Attachment** can replace the JSON that contained the UID.

## 3. Mark the source as read

Use [Email → Set Flags](../operations/email/set-flags/README.md) with the same credentials and `INBOX`.

| Parameter | Value |
| --- | --- |
| Email UID | `{{ $('Find unread').item.json.uid }}` |
| Flags → Seen | On |

The expression follows the [linked item](https://docs.n8n.io/data/data-mapping/data-item-linking/item-linking-errors/) back to the search. If you split a message into multiple files, gather the file results first and update the source once all saves have succeeded.

## Check the result

Run **Find unread** again. The processed invoice drops out of the search. You can also query its UID with **Include Message Parts → Flags** to verify `\Seen`. Another mail client can change read status, so consider a separate processing record for jobs that must run exactly once.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
