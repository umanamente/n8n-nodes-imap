[User guide](../README.md) / [Common workflows](README.md)

# Process unread emails

**Manual Trigger → Find unread → Process the message → Set Flags**

Mark each message as read only after you've finished processing it successfully. For your first run, use one unread test message with `Invoice` in the subject.

## 1. Find work

1. Add [Email → Get Many](../operations/email/get-many/README.md) and name the node `Find unread`. A later step uses this exact name.
2. Choose `INBOX`. Add **Flags → Is Seen (Read)** and leave the switch off.
3. Set **Search Filters → Subject Contains** to `Invoice` and **Limit** to `1`.

Run just this node first. Check `mailboxPath`, `uid` and `envelope.subject`. If you get no items, no message matched the search.

## 2. Process each match

For example, [download and save an attachment](download-attachments.md). Add **Include Message Parts → Attachments Info** to **Find unread** and connect it to the **Filter** step in that guide. Connect the next step only to the successful file write. Some nodes, including **Download Attachment**, can replace the JSON that held the original UID.

## 3. Mark the source as read

Add [Email → Set Flags](../operations/email/set-flags/README.md). Use the same credentials and choose `INBOX` again.

| Parameter | Value |
| --- | --- |
| Email UID | `{{ $('Find unread').item.json.uid }}` |
| Flags → Seen | On |

The expression follows the [link to the original item](https://docs.n8n.io/data/data-mapping/data-item-linking/item-linking-errors/) to get the UID from the search result.

If you split a message into several files, collect the results for all the files first. Mark the message as read once, after n8n has saved every file successfully.

## Check the result

Run **Find unread** again. The invoice you processed should be gone from the results. To check the flag, run a separate search for the UID without the unread filter. Select **Include Message Parts → Flags** and look for `\Seen`.

Another email app can mark the same message as read or unread. If you need to process each message exactly once, keep a separate record of the messages you've handled.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
