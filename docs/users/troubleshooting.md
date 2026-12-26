[User guide](README.md)

# Troubleshooting & Debug

Try to reproduce the problem with a **Manual Trigger** and one test message with made-up data. Run [Mailbox → Get Many](operations/mailbox/get-many/README.md) with the same credentials first. If it lists your folders, check the input for the operation that's failing. Make sure you have the right permissions for the folder.

## Connection and discovery

| Symptom | What to check |
| --- | --- |
| I can't find an operation | Choose the **IMAP** action node and check **Resource**. Look up your installed package version in the [release history](../../CHANGELOG.md). |
| The server rejects my login | Check that IMAP is on for your account and that your username is correct. Ask your provider which sign-in methods it allows and whether you can use an app password. See [how to set up credentials](getting-started.md#configure-credentials). |
| The connection closes or TLS fails | Use the port your provider lists for SSL/TLS or STARTTLS. Check that the n8n worker can reach the server and trusts its certificate. |
| I can't find a folder | Refresh the folder list using the same account. Enter the full path with the separator your provider uses. Ask your provider if you have access to the folder. |
| Get Quota returns no items | Ask your provider if the server supports IMAP QUOTA. The [quota guide](operations/mailbox/get-quota/README.md) explains why you might get no results. |

## Finding and downloading messages

| Symptom | What to check |
| --- | --- |
| Get Many returns nothing | Remove one filter at a time. Each message must match every filter. Check the [date range](operations/email/get-many/README.md#date-range), especially the time and time zone of **Before**. |
| Read messages are missing | Remove **Is Seen (Read)** to find both read and unread messages. If you add the filter and turn it off, you get only unread messages. |
| A UID no longer works | Search the same account and folder again. Check whether the message moved or the folder's [UIDVALIDITY](understanding-imap.md#uids-and-uidvalidity) changed. |
| An attachment is missing | Check the `attachments` list that **Get Many** returns for this message. To download embedded files, turn on **All Attachments** and **Include Inline Attachments**. |
| Get Many has no Include Message Parts setting | Set **Output** to **Raw**. The setting appears only for raw output. |
| `envelope`, `textContent` or `attachmentsInfo` is missing | These fields belong to the raw output of **Get Many**. Set **Output** to **Raw**, or use the fields of the [simplified output](operations/email/get-many/README.md#simplified-output). |
| Since or Before is not a date | The expression in the date field returned something else. Check its result and use a date such as `2026-01-31` or `2026-01-31T09:30:00Z`. |
| Characters change during import | Keep the file in binary form all the way from **Download as EML** to **Append Email**. Converting it to UTF-8 text can change the original bytes. |
| n8n runs out of memory on large messages | Lower the search limit, request fewer parts of each message and work in [small batches](best-practices.md#control-how-much-data-enters-the-workflow). |

## Changing messages

| Symptom | What to check |
| --- | --- |
| Email UID contains a range | Enter one UID or a list such as `12,15,19`. To use ranges such as `10:20`, set **Allowed UID Input** to **List and Ranges**. Ranges are never accepted when an AI model fills in **Email UID**. |
| Email UID selects more emails than the limit | Send fewer UIDs per item or raise **Max Emails per Call**. See [Choosing messages by UID](operations/email/README.md#email-uid). |
| No email with this UID was found | UIDs belong to one folder. Check that the UID comes from this folder and that nobody moved or deleted the message after your search. |
| I can't find IMAP Tool for my AI Agent | Update the package and see [Add IMAP as a tool](ai-agents.md#add-imap-as-a-tool). Older n8n versions need an environment variable for community nodes. |

## Storing messages

| Symptom | What to check |
| --- | --- |
| Input binary field was not found | Open the **Binary** tab in the previous step's output. Use the same name for **Put Output File in Field** and **Input Binary Field**, usually `data`. |
| Imported mail shows today's date | Turn on **Include Internal Date** in **Download as EML**. Choose **Original Internal Date** in **Append Email**. Check `internalDateSource` and `dateFallbackUsed` in the result. |
| Original internal date is missing | Check that the input JSON still has `internalDate`. If you can use another date, choose a [fallback](operations/email/append-email/README.md#choosing-a-timestamp) for missing dates. |
| Invalid Date header | Look for an empty or repeated Date header, an impossible date or a missing time zone. If you know the correct date and time, you can enter them as a **Custom Date**. |
| A message appears as a draft | **Create Draft** always sets the draft flag. For a regular message, use **Append Email** and leave **Mark as Draft** off. Check which folder you saved it in, too. |
| A keyword is missing | Check the spelling and whether your account supports the keyword. **Standard Flags** leaves out keywords. Choose **Standard Flags and Custom Keywords** to copy them. |
| APPEND failed or the connection closed | Check that you can write to the folder and have enough storage space. Check the server's message size limit. If you didn't get a clear reply, look for the copy before you try again to avoid duplicates. |
| The message was saved but I didn't get a UID | The server can save a message without returning its UID. Search the destination folder and compare the copy with the original. |

## Enable Debug Mode

Set these environment variables where n8n loads the node and runs your workflow. If you use separate workers, apply the settings to the main instance and the workers, then restart them.

```text
N8N_NODES_DEBUG_ENABLED=true
N8N_LOG_LEVEL=debug
```

The first setting adds a **Debug Output** branch to the IMAP node. The second turns on detailed IMAP logs. The **Enable Debug IMAP Logs** switch alone won't turn on these logs.

The log can contain email addresses and subjects. When an operation fails, the log becomes part of the error, so it's saved with the execution and passed to your error workflow.

## Getting Debug Information

1. Open the IMAP node. Under **Output Formats**, choose **Log as Text**, **Log as JSON** or both. Both are on by default.
2. Run the simplest workflow that still shows the problem.
3. If the node succeeds, open **Debug Output** and look for `logAsText` and `logAsJson`. If the node fails, open the error and expand **From IMAP** under **Error details**. **Error data** shows the last 200 lines of the log. If **Settings → On Error** lets the workflow continue, check the individual items and any error output too. Older n8n versions call this **Continue On Fail**.
4. When you have the logs you need, restore your usual environment settings and restart n8n.

## Reporting Issues

Choose one of the [issue templates](../../.github/ISSUE_TEMPLATE/). Include the details below so we can try the same steps.

- Your n8n version and the version of this package
- Your mail server type
- The operation and settings you used
- What you expected and what happened

A short example with made-up data usually helps more than a full workflow export.

> [!WARNING]
> Review logs before sharing them. Remove credentials, account details, private host names, message contents and any headers that could identify someone.
