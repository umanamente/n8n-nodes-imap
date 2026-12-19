[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Copy

Copy one or more messages to an existing folder in the same account. The originals stay in their folder.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Source Mailbox | `INBOX` | Choose the folder where you found the message IDs (UIDs). |
| Email UID | Empty | Enter one UID, a list of UIDs separated by commas, or an expression that uses the result of [Get Many](../get-many/README.md). |
| Destination Mailbox | `INBOX` | Choose where to put the copies. Check that you haven't selected the source folder by mistake. |

## Example

1. Create an empty folder called `Sandbox` for this test. Use a test account with a message you can safely copy.
2. Use **Get Many** to select one message in `INBOX`.
3. Connect **Copy** and set **Source Mailbox** to `INBOX`.
4. Set **Email UID** to `{{ $json.uid }}` and **Destination Mailbox** to `Sandbox`. Run the node once.

Each request returns one item. If your server returns UIDs, the result can look like this.

```json
{
  "path": "INBOX",
  "destination": "Sandbox",
  "uidMap": { "1": 1 }
}
```

In `uidMap`, each key is the original message's UID. Its value is the copy's UID. In this example, both folders use the same number for different copies. The server may also return the destination folder's `uidValidity` as a string.

Check that you can find the message in both folders.

## If no UID mapping is returned

Search the destination folder with **Get Many** before you try again. Running **Copy** twice can create duplicates. If the server rejects the request, check that you can write to the folder and have enough storage space.

[Move](../move/README.md) · [Copy between accounts](../../../common-workflows/transfer-between-accounts.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
