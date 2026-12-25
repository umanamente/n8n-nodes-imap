[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Move

Move one or more messages to another folder in the same account. After the move, the messages leave the original folder. To keep them in both folders, use [Copy](../copy/README.md).

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Source Mailbox | `INBOX` | Choose the folder where you found the UIDs. |
| Email UID | Empty | Enter one UID from the source folder or separate several UIDs with commas. |
| Allowed UID Input | List of UIDs | Choose **List and Ranges** to also accept ranges such as `10:20`. See [Choosing messages by UID](../README.md#email-uid). |
| Max Emails per Call | `10` | The node stops before it changes anything if **Email UID** selects more messages than this. |
| Destination Mailbox | `INBOX` | Choose another folder that already exists in this account. |

## Example

1. Find an invoice in `INBOX` with [Get Many](../get-many/README.md). Check that it's the message you want to move.
2. Set **Source Mailbox** to `INBOX` and **Email UID** to `{{ $json.uid }}`.
3. Choose `Invoices` as the **Destination Mailbox**. Run **Move** once for each match.

If your server returns the old and new UIDs, you'll see a result like this.

```json
{
  "path": "INBOX",
  "destination": "Invoices",
  "uidMap": { "1": 1 },
  "uids": [1],
  "notFound": []
}
```

In `uidMap`, the key is the UID in the original folder. The value is the UID in the new folder. In this example, both folders happened to use the same number. The server may also return `uidValidity` for the new folder.

`uids` lists the messages the node moved, by their UID in the source folder. `notFound` lists UIDs from your list that weren't there. If none of the UIDs exist, the node reports an error and moves nothing. A node of [version 1](../README.md#nodes-of-version-1) doesn't return these two fields.

If you send several UIDs in one request, you still get one result item.

## If the move is interrupted

If the server doesn't support the IMAP `MOVE` command, the node copies the messages and then deletes the originals. On servers without `UIDPLUS`, that last step can also permanently remove other messages already marked for deletion in the source folder.

Check both folders before you try again. If the result doesn't show the new UID, search for the message in the destination folder. Use that folder and the UID you find there in later steps.

[Organize emails](../../../common-workflows/organize-emails.md) · [Copy across accounts](../../../common-workflows/transfer-between-accounts.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
