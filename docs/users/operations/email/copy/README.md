[User guide](../../../README.md) / [Operations](../../README.md) / [Email](../README.md)

# Email → Copy

Make an additional copy of messages in an existing folder of the same account. The originals stay in their source folder.

## Parameters

| Parameter | Default | How to use it |
| --- | --- | --- |
| Source Mailbox | `INBOX` | Select the folder that owns the source UIDs. |
| Email UID | Empty | Enter a UID, a comma-separated list, or an expression from [Get Many](../get-many/README.md). |
| Destination Mailbox | `INBOX` | Select the target folder. Check this value to avoid copying into the source folder. |

## Example

For a disposable test, create an empty `Sandbox` folder. Select one message in `INBOX` using **Get Many**. Connect **Copy**, set **Source Mailbox** to `INBOX`, **Email UID** to `{{ $json.uid }}` and **Destination Mailbox** to `Sandbox`.

One request returns one result item. For a server that returns UID information, the result can include these fields.

```json
{
  "path": "INBOX",
  "destination": "Sandbox",
  "uidMap": { "1": 1 }
}
```

The keys in `uidMap` identify source messages and the values identify their new copies. UID numbers can coincide across folders. The server may provide the destination `uidValidity` as a string. Confirm that both folders contain the message.

## If no UID mapping is returned

Use **Get Many** on the destination to locate the copy. Repeating the operation can create duplicates. Check write access and available storage if the server refuses the request.

[Move](../move/README.md) · [Copy between accounts](../../../common-workflows/transfer-between-accounts.md)

[Common workflows](../../../common-workflows/README.md) · [Troubleshooting](../../../troubleshooting.md)
