[User guide](../README.md) / [Common workflows](README.md)

# Copy email between IMAP accounts

Copy a message to another account and keep the time the original IMAP server received it. To work with two folders in the same account, use [Copy or Move](organize-emails.md).

```mermaid
flowchart TD
    A["Source · Get Many"] -->|uid| B["Source · Download as EML"]
    B -->|"binary.data + internalDate + flags"| C["Destination · Append Email"]
    C -->|"New UID available"| D["Destination · Get Many by UID"]
    C -->|"No UID returned"| E["Destination · Search by sender and subject"]
```

## 1. Select a message on the source

In [Email → Get Many](../operations/email/get-many/README.md), set **Mailbox** to `INBOX` and **Limit** to `1`. Add a filter that finds your test message. Run the node and check the UID and subject.

## 2. Download the original bytes

1. Connect [Download as EML](../operations/email/download-as-eml/README.md) using the same account. Choose `INBOX` and set **Email UID** to `{{ $json.uid }}`.
2. Leave **Output to Binary Data** on and **Put Output File in Field** set to `data`.
3. Turn on **Include Internal Date** and **Include Flags**. Run the node.

Look for the EML file under **Binary → data**. In the JSON, check that `internalDate` contains a date and time and `flags` is an array. If the date is missing, decide whether you can use the sender's date. The settings below stop the import when the original date is missing.

## 3. Store the copy on the destination

Connect [Append Email](../operations/email/append-email/README.md). Use the **destination credentials** and choose an existing folder such as `Archive`. Use the settings below. If the source didn't return a `flags` array, skip the last row.

| Parameter | Value |
| --- | --- |
| Input Format | Binary File |
| Input Binary Field | `data` |
| Internal Date | Original Internal Date |
| If Date Is Missing | Stop With Error |
| Mark as Draft | Off |
| Flags → Preserve Original Flags | Standard Flags |

**Standard Flags** keeps the original read, answered and flagged states. Choose **Standard Flags and Custom Keywords** only if the destination folder accepts your keywords.

## 4. Verify the copy

Check that `internalDateSource` is `original` and `dateFallbackUsed` is `false`. Then find the copy in the destination account.

- **If the server returned a UID**, use **Get Many**. Set **Mailbox** to `Archive` and **Search Filters → UID** to `{{ $json.uid }}`. Set **Output** to **Raw**. Under **Include Message Parts**, select **Internal Date**, **Flags** and **Attachments Info**.
- **If you didn't get a UID**, the server may still have saved the message. Search the destination by subject and sender. Compare the message IDs and contents to find the right copy.

Compare `internalDate` with the original time down to the second. A message that arrived at `2024-03-01T08:10:00Z` should keep that time even if the header says `07:45:00Z`. Check the subject, attachment list and flags too. To compare the actual files, run **Download Attachment** on both copies. The server may add `\Recent` even though the workflow doesn't copy it.

This workflow leaves the original in place. If the connection closed before you got a reply, check for a copy before you try again. Only consider moving the original after you've checked the copy.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
