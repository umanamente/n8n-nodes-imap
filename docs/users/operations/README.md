[User guide](../README.md)

# Operations

Choose a **Resource**, then an **Operation**. For example, **Get Many** lists folders under **Mailbox** and finds messages under **Email**.

| Resource | Use it to |
| --- | --- |
| [Mailbox](mailbox/README.md) | Find folder paths, check message counts or storage limits, and create or rename folders. |
| [Email](email/README.md) | Find messages, download files, change flags, organize messages or save a complete email. |

## Reading the examples

- The node uses the same account, resource and operation for all input items. It runs that operation once per item. To run a search or change a folder just once, start with one item from a **Manual Trigger**.
- **Mailbox** defaults to `INBOX`. Choose **List** to pick a folder or **Path** to enter its full path on the server. You can find the path with [Mailbox → Get Many](mailbox/get-many/README.md).
- If the previous step returned one message from the same folder, set **Email UID** to `{{ $json.uid }}` in **Expression** mode. Read [how UIDs work](../understanding-imap.md#uids-and-uidvalidity) before you combine results from different accounts.
- Each JSON example shows the fields you need from one output item. Your server chooses the IDs and may return more fields. Look for files in the **Binary** tab of the same item.
- An optional setting takes its default value when you add it. To stop filtering by a field, remove that filter from the list.

[Common workflows](../common-workflows/README.md) · [Troubleshooting](../troubleshooting.md)
