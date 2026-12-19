[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Append Email

**Recommended for imports.** Use **Append Email** to copy messages between accounts, restore EML backups or save drafts you've already written. For each input item, the node saves one complete message in an existing folder. The node leaves the original in place and doesn't send any email.

## Message input and date

| Parameter | Default | How to use it |
| --- | --- | --- |
| Destination Mailbox | `INBOX` | Choose an existing folder in the destination account. |
| Input Format | Binary File | Choose **Binary File** to keep the original bytes of an EML file. Choose **RFC822 Text** if you already have a complete message as UTF-8 text. |
| Input Binary Field | `data` | For binary input, enter the name of the field that holds the EML file. |
| RFC822 Formatted Email | `{{ $json.emlContent }}` | For text input, enter the message headers, a blank line and then the body. |
| Internal Date | Server Time | Choose the date and time the server will store with this copy. |
| Custom Date | Empty | Appears when you select **Custom Date**. Use the date picker or an expression that returns an ISO 8601 timestamp with a time zone. |
| If Date Is Missing | Stop With Error | Choose what to do if the date is missing. You'll see this for all three date sources other than **Server Time**. |
| Mark as Draft | Off | Turn this on to set `\Draft`. You control this flag separately from the original message's flags. |
| Flags | Empty | Choose the flags you want to set. By default, the node asks for no flags. |

### Choosing a timestamp

| Internal Date | Where the date comes from | Options if the date is missing |
| --- | --- | --- |
| Server Time | The server uses the current time. | None needed |
| Original Internal Date | The `internalDate` field from [Download as EML](../download-as-eml/README.md). Turn on **Include Internal Date** when you download the message. | Use Date Header or Use Server Time |
| Date Header | The time the sender put in the message's outer `Date` header. | Use Server Time |
| Custom Date | A date and time you enter, such as `2024-03-01T08:10:00Z`. | Use Date Header or Use Server Time |

Choosing an internal date leaves the message headers unchanged. If the date you chose is missing, the default is **Stop With Error**.

- **Missing input date** means the field is absent, null, empty or contains only whitespace.
- **Missing header** means the message has no Date header at all.
- **Invalid date** means the node stops before saving the message. If you use the Date header, it must appear exactly once and include a time zone. An empty Date header, a malformed comment or an impossible date like February 31 causes an error.

The node tries only one fallback. If you choose **Use Date Header** as the fallback and there's no Date header, the item fails.

The node can read headers split across lines (folded headers), nested comments and escaped parentheses.

## Flags and keywords

Open **Flags → Add Flag Option** and add the settings you need.

| Option | Default when added | Behavior |
| --- | --- | --- |
| Preserve Original Flags | Standard Flags | Both options that copy flags need a `flags` array in the input. Turn on **Include Flags** when you download the message. |
| Seen | On | Mark the copy as read. |
| Answered | On | Mark the copy as replied to. |
| Flagged | On | Mark the copy as important. |
| Deleted | Off | Mark the new copy for deletion. The server may permanently remove it when it clears deleted mail (expunge). |
| Mailbox Keyword Names or IDs | Empty | Choose from the keywords the destination folder offers. You need read access to load the list. |
| Set Custom Flags | Empty | Enter the keywords to add, separated by spaces. For example, `Reviewed Imported` adds two keywords. |
| Remove Custom Flags | Empty | Enter the keywords you want to leave out when copying flags. |

Under **Preserve Original Flags**, choose how much to copy.

- **Standard Flags** copies `\Seen`, `\Answered` and `\Flagged`.
- **Standard Flags and Custom Keywords** includes those three flags and your custom keywords.
- **None** leaves out all the original flags.

The node never copies `\Draft`, `\Recent` or `\Deleted` from the original. Use **Mark as Draft** to create a draft. Only turn on **Deleted** if you want the server to mark the copy for removal. The destination server can add `\Recent` on its own.

Your choices override the flags you copy. For example, add **Seen** and turn it off to make the copy unread. If you add and remove the same keyword, the node adds it.

IMAP treats each keyword as a single name (an atom) and ignores letter case. Use printable ASCII names such as `Reviewed`. Spaces separate keywords. A backslash or a special character such as `*` or `%` causes an error. Check which keywords the destination supports. You can save a message without opening the folder for reading.

## Example

On the source account, run [Download as EML](../download-as-eml/README.md). Leave binary output on, keep the file in `data` and turn on **Include Internal Date** and **Include Flags**. Suppose you get this JSON alongside the file.

```json
{
  "uid": 1,
  "internalDate": "2024-03-01T08:10:00.000Z",
  "flags": ["\\Flagged", "\\Seen", "Reviewed"]
}
```

In **Append Email**, use the destination account's credentials.

1. Set **Destination Mailbox** to `Archive` and **Input Format** to **Binary File**.
2. Choose **Original Internal Date** and leave **Mark as Draft** off.
3. Add **Preserve Original Flags → Standard Flags**. This copies the two standard flags and leaves out `Reviewed`.

## Output

After the server saves the message, you can get a result like this.

```json
{
  "destination": "Archive",
  "uid": 1,
  "internalDateSource": "original",
  "requestedInternalDate": "2024-03-01T08:10:00.000Z",
  "dateFallbackUsed": false
}
```

- `destination` is the folder where the server saved the copy. The server may also return the new `uid` and `uidValidity`. The UID in this example belongs to the destination folder.
- `internalDateSource` tells you which date source the node used. Its value can be `original`, `custom`, `header` or `server`.
- `requestedInternalDate` shows the UTC time the node sent to the server. The node drops milliseconds. For server time, the value is `null`. Read the new copy to check the date the server actually saved.
- `dateFallbackUsed` is true if the node used the fallback to get a date or let the server choose the time.

## If an append fails

- **Before upload**, the node checks the file, binary field and date. An empty file, a missing binary field or an invalid date stops the item before the APPEND command.
- **If the server rejects the message**, check the folder path, write permissions, message size limit and available storage (quota).
- **If you lose the connection before you get a reply**, check the destination folder before you try again. The server may already have saved the message.

[Copy across accounts](../../../common-workflows/transfer-between-accounts.md) · [Restore emails](../../../common-workflows/restore-emails.md) · [Create Draft](../create-draft/README.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
