[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Set Flags

Change the flags on messages already in a folder. The node only changes the flags you add under **Flags**.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Mailbox | `INBOX` | Select the folder that contains the messages. |
| Email UID | Empty | Enter one UID from this folder or separate several UIDs with commas. |
| Allowed UID Input | List of UIDs | Choose **List and Ranges** to also accept ranges such as `10:20`. See [Choosing messages by UID](../README.md#email-uid). |
| Max Emails per Call | `10` | The node stops before it changes anything if **Email UID** selects more messages than this. |
| Flags | Empty | Choose **Add Flag** and select the flags you want to change. |

Each standard flag starts off when you add it. **On** sets the flag. **Off** clears it. To leave a flag as it is, leave it out of the list.

| Flag option | Effect when enabled |
| --- | --- |
| Seen | Mark as read. |
| Answered | Mark as replied to. |
| Flagged | Mark as important. |
| Draft | Mark as a draft. |
| Deleted | Set `\Deleted`. The server can permanently remove the message the next time it clears deleted mail (expunge). |
| Set Custom Flags | Add keywords such as `Reviewed`. Separate multiple keywords with spaces. |
| Remove Custom Flags | Remove keywords such as `Pending`. Separate multiple keywords with spaces. |

Both keyword fields start empty. If you enter the same keyword with the same spelling in both fields, the node adds it. Use the same capitalization throughout and check which keywords your server accepts.

## Example

1. Connect [Get Many](../get-many/README.md) to **Set Flags**. Use the same `INBOX` in both nodes. Filter by the UID of one test message and check the result before you change any flags.
2. Set **Email UID** to `{{ $json.uid }}`.
3. Add **Seen** and turn it on.
4. Enter `Reviewed` in **Set Custom Flags** and `Pending` in **Remove Custom Flags**. Run the node.

The result contains the UID you entered and the messages the node changed. Here's the output for the numeric UID `1`.

```json
{ "uid": 1, "uids": [1], "notFound": [] }
```

`notFound` lists UIDs from your list that weren't in the folder. If none of the UIDs exist, the node reports an error and changes nothing. A node of [version 1](../README.md#nodes-of-version-1) returns only `uid`.

To check the changes, search the folder again with **Search Filters → UID** and look at `flags`. If the server supports these keywords, you should see `\Seen` and `Reviewed`. The `Pending` keyword should be gone.

## If only some changes applied

The node first asks the server to add flags, then to remove flags. If the second request fails, check the current flags before you try again. Some servers limit which keywords you can add. If someone moved the message after your search, its UID may have changed.

[Process unread emails](../../../common-workflows/process-unread-emails.md) · [Flags and keywords](../../../understanding-imap.md#flags-and-keywords)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
