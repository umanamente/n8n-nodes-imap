[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Set Flags

Update the state of messages already in a folder. Only the settings added to **Flags** participate in the request.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Select the folder that contains the messages. |
| Email UID | Empty | Supply one UID or a comma-separated list from this folder. |
| Flags | Empty | Choose **Add Flag** and select the changes to make. |

Each system switch starts off when added. **On** adds the flag. **Off** removes it. Leave a switch out to keep the current state.

| Flag option | Effect when enabled |
| --- | --- |
| Seen | Mark as read. |
| Answered | Mark as replied to. |
| Flagged | Mark as important. |
| Draft | Mark as a draft. |
| Deleted | Set `\Deleted`. A later expunge can permanently remove the message. |
| Set Custom Flags | Add space-separated keywords such as `Reviewed`. |
| Remove Custom Flags | Remove space-separated keywords such as `Pending`. |

Both keyword fields start empty. When the same spelling appears in both lists, the explicit addition wins. Use consistent capitalization and check which keywords the server accepts.

## Example

Connect [Get Many](../get-many/README.md) to **Set Flags** on the same `INBOX`. Set **Email UID** to `{{ $json.uid }}`. Add **Seen** and switch it on, set **Set Custom Flags** to `Reviewed` and **Remove Custom Flags** to `Pending`.

For a numeric UID of `1` the result echoes the input.

```json
{ "uid": 1 }
```

To verify, search the folder again with **Search Filters → UID** and select **Include Message Parts → Flags**. On a server supporting these keywords, expect `\Seen` and `Reviewed`, with `Pending` absent.

## If only some changes applied

The node adds flags before removing flags. If the second request fails, read the current state before retrying. Some servers restrict new keywords. A message moved since the search may now have a different UID.

[Process unread emails](../../../common-workflows/process-unread-emails.md) · [Flags and keywords](../../../understanding-imap.md#flags-and-keywords)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
