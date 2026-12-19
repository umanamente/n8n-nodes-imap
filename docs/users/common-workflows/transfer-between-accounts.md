[User guide](../README.md) / [Common workflows](README.md)

# Copy email between IMAP accounts

Copy a message to a central account and keep its IMAP receipt time. For folders in one account, use [Copy or Move](organize-emails.md).

```mermaid
flowchart TD
    A["Source · Get Many"] -->|uid| B["Source · Download as EML"]
    B -->|"binary.data + internalDate + flags"| C["Destination · Append Email"]
    C -->|"New UID available"| D["Destination · Get Many by UID"]
    C -->|"No UID returned"| E["Destination · Search by sender and subject"]
```

## 1. Select a message on the source

Choose [Email → Get Many](../operations/email/get-many/README.md) with **Mailbox** `INBOX`, **Limit** `1` and a filter that identifies your test message. Confirm the UID and subject.

## 2. Download the original bytes

Connect [Download as EML](../operations/email/download-as-eml/README.md) on the same account. Select `INBOX` and set **Email UID** to `{{ $json.uid }}`. Keep **Output to Binary Data** on and **Put Output File in Field** set to `data`. Enable **Include Internal Date** and **Include Flags**.

Inspect the item. Look for the EML under **Binary → data**, a timestamp in `internalDate` and an array in `flags`. If the timestamp is unavailable, decide whether using the sender's date is acceptable.

## 3. Store the copy on the destination

Connect [Append Email](../operations/email/append-email/README.md) using the **destination credentials**. Choose an existing folder such as `Archive`.

| Parameter | Value |
| --- | --- |
| Input Format | Binary File |
| Input Binary Field | `data` |
| Internal Date | Original Internal Date |
| If Date Is Missing | Stop With Error |
| Mark as Draft | Off |
| Flags → Preserve Original Flags | Standard Flags |

This copies the read, answered and flagged states. Select **Standard Flags and Custom Keywords** only if the destination accepts your keywords.

## 4. Verify the copy

Check `internalDateSource` is `original` and `dateFallbackUsed` is `false`. If the server returned a UID, use a destination **Get Many** node with **Mailbox** `Archive`, **Search Filters → UID** `{{ $json.uid }}` and **Include Message Parts** set to **Internal Date** and **Flags**.

Compare `internalDate` with the source time at whole-second precision. Confirm the subject, attachments and expected flags. A copy of an email received at `2024-03-01T08:10:00Z` should retain that time even if its header says `07:45:00Z`. The source remains intact.

A successful append can lack a UID. In that case search the destination by subject and sender and compare message identifiers and content. If confirmation was lost, check for an existing copy before retrying. Only consider moving the source after verification.

[Best practices](../best-practices.md) · [Troubleshooting](../troubleshooting.md)
