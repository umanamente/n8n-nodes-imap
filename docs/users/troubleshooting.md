[User guide](README.md)

# Troubleshooting & Debug

Reproduce the issue with one synthetic message and a Manual Trigger. Start with [Mailbox → Get Many](operations/mailbox/get-many/README.md) using the same credentials. If that succeeds, check the operation's input and the permissions on the selected folder.

## Connection and discovery

| Symptom | What to check |
| --- | --- |
| The operation is missing | Check the installed package version against the [release history](../../CHANGELOG.md). Confirm you selected the **IMAP** action node and the correct **Resource**. |
| The server rejects the login | Check IMAP access, login name, provider requirements and app password support. See [credentials](getting-started.md#configure-credentials). |
| Connection closes or TLS negotiation fails | Match the provider's port to SSL/TLS or STARTTLS. Check certificate trust and network reachability from the n8n worker. |
| A folder is missing | Refresh the mailbox list using the same account. Enter the full path with the provider's delimiter. Confirm permissions with the provider. |
| Get Quota returns no items | Check whether the server supports IMAP QUOTA. The [quota guide](operations/mailbox/get-quota/README.md) explains missing results. |

## Finding and downloading messages

| Symptom | What to check |
| --- | --- |
| Get Many returns nothing | Remove filters one at a time. All filters have to match. **Before** excludes the chosen day. |
| Read messages are missing | Remove **Is Seen (Read)** entirely to allow both read and unread messages. An explicit off setting selects unread mail. |
| A UID no longer works | Search the same account and folder again. Check for a move or a changed [UIDVALIDITY](understanding-imap.md#uids-and-uidvalidity). |
| An attachment is missing | Inspect **Attachments Info** for the current message. In **All Attachments** mode, enable **Include Inline Attachments** for embedded files. |
| Characters change during import | Keep binary data from **Download as EML** through **Append Email**. A UTF-8 conversion may already have changed the bytes. |
| Large messages exhaust memory | Lower the search limit, select fewer parts and process files in [small batches](best-practices.md#control-how-much-data-enters-the-workflow). |

## Storing messages

| Symptom | What to check |
| --- | --- |
| Input binary field was not found | Check the preceding item's **Binary** tab. **Put Output File in Field** and **Input Binary Field** must match, usually `data`. |
| Imported mail shows today's date | Enable **Include Internal Date** on download and select **Original Internal Date** on append. Inspect `internalDateSource` and `dateFallbackUsed`. |
| Original internal date is missing | Confirm the input JSON still contains `internalDate`. If appropriate, choose a [fallback](operations/email/append-email/README.md#choosing-a-timestamp) for missing values. |
| Invalid Date header | Check for an empty or repeated header, an impossible date or a missing time zone. Choose a verified **Custom Date** to supply a separate timestamp. |
| A message appears as a draft | **Create Draft** always sets the draft flag. Use **Append Email** with **Mark as Draft** off to import ordinary messages. Check the destination folder too. |
| A keyword is missing | Check account support and spelling. **Standard Flags** omits keywords. Select **Standard Flags and Custom Keywords** to copy them. |
| APPEND failed or the connection closed | Check write permission, quota and message size. If confirmation is uncertain, inspect the destination before retrying to avoid a duplicate. |
| Success without a UID | A server can accept the message without returning its UID. Search the destination folder and compare the message with the source. |

## Enable Debug Mode

Set these environment variables on the n8n instance that runs the workflow and restart it.

```text
N8N_NODES_DEBUG_ENABLED=true
N8N_LOG_LEVEL=debug
```

The first setting enables the IMAP node's **Debug Output** branch. The second enables detailed IMAP logging. Use a test workflow because debug mode can report execution failures through that extra branch.

## Getting Debug Information

1. Open the IMAP node and choose **Log as Text** or **Log as JSON** under **Output Formats**.
2. Run the smallest example that reproduces the issue.
3. Inspect **Debug Output** for `logAsText`, `logAsJson` and any `error` details. If **Continue On Fail** is in use, inspect the individual output items as well.
4. Restore your normal environment settings and restart after collecting the information.

## Reporting Issues

Use the [issue templates](../../.github/ISSUE_TEMPLATE/) and include your n8n and package versions, server type, operation, relevant settings and expected result. Review logs before sharing. Remove credentials, account details, private host names, message contents and identifying headers. A short reproduction with synthetic data is usually easier to investigate than a full workflow export.
