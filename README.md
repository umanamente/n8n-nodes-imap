# <img src="nodes/Imap/node-imap-icon.svg"  height="40"> <img src="https://gist.githubusercontent.com/umanamente/3aec0274e0d5f029ab76a16627825c67/raw/n8n-nodes-imap-coverage-badge.svg" align="right"> n8n-nodes-imap

This is an n8n community node that adds support for [IMAP](https://en.wikipedia.org/wiki/Internet_Message_Access_Protocol) email servers.

* [n8n Cloud compatibility](#n8n-cloud-compatibility)
* [Installation](#installation)  
* [Operations](#operations)  
* [Copy email between IMAP accounts](#copy-email-between-imap-accounts)
* [Credentials](#credentials)
* [Troubleshooting & Debug](#troubleshooting--debug)
* [Version history](CHANGELOG.md)
* **For Developers**: [Contributing Guide](CONTRIBUTING.md) | [Developer Quick Start](DEVELOPER.md)

## n8n Cloud compatibility

> [!IMPORTANT]
> Under n8n's current [community node verification guidelines](https://docs.n8n.io/connect/create-nodes/build-your-node/reference/verification-guidelines/), `n8n-nodes-imap` cannot currently be accepted as a verified community node for n8n Cloud because verified packages may not include external dependencies. This node requires these direct runtime dependencies:
>
> * `imapflow`
> * `mailparser`
> * `nodemailer`
>
> The node remains available and intended for self-hosted n8n installations. Cloud eligibility could change if n8n changes this policy or explicitly permits the required libraries. No such policy change or approval by n8n is implied or promised.

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation.

Use `n8n-nodes-imap` in N8N settings to install the stable version.

To install beta version, use `n8n-nodes-imap@beta`.

NPMJS: [n8n-nodes-imap](https://www.npmjs.com/package/n8n-nodes-imap)


## Operations

* Mailbox
  * Get list of mailboxes (including status information like number of messages)
  * Get status of a mailbox (number of messages, etc.)
  * Create a mailbox
  * Rename a mailbox
  * ~Delete a mailbox~ (disabled due to danger of accidental data loss and no apparent use case)
* Email
  * Get list of emails in a mailbox (with configurable limit to prevent memory issues)
    * Select **Internal Date** under **Include Message Parts** to get the server timestamp without downloading the EML.
  * Download as EML, optionally including the original internal date and flags
  * Append Email from a binary EML file or RFC822 text, with a choice of internal date and flags
  * Download attachments from an email
  * Permanently delete an email from a mailbox
  * Move an email to another mailbox
  * Copy an email into another mailbox
  * Set/remove flags on an email ("seen", "answered", "flagged", "deleted", "draft")
  * Create email draft in a mailbox
    * Use `n8n-nodes-eml` node to create complex emails. It supports attachments and other features.

## Copy email between IMAP accounts

Use **Download as EML** and **Append Email** with different credentials. This stores a copy in an existing folder without sending the message or changing the source. For two folders on the same account, use **Copy** or **Move**.

1. On the source account, choose **Email → Download as EML**. Set **Email UID** to the source UID (for example, `{{ $json.uid }}` after **Get Many**). Leave binary output on and the output field set to `data`. Enable **Include Internal Date** and **Include Flags**.
2. On the destination account, choose **Email → Append Email**. Select **Destination Mailbox** and leave **Input Format** set to **Binary File**, **Input Binary Field** set to `data`, and **Mark as Draft** off.
3. Choose **Original Internal Date** and add **Flags → Preserve Original Flags → Standard Flags** to keep the received time and read, answered and flagged states. No extra Set Flags step is needed.

The two metadata options on Download are off by default. They add `internalDate` (ISO 8601 UTC) and `flags` (array) to the same item as the message. A requested field missing from the server response is `null`.

### Message input and date

**Binary File** passes the original bytes to IMAP, including attachments and non-UTF-8 content. The whole message must fit in memory. Use small batches for large archives. **RFC822 Text** defaults to `{{ $json.emlContent }}` and encodes the complete message as UTF-8. For composing drafts from individual fields, use **Create Draft** as before.

| Internal Date | What the server receives |
| --- | --- |
| Server Time (default) | No explicit date. The destination chooses the current time. |
| Original Internal Date | The input item's `internalDate` from the source IMAP server. |
| Date Header | The sender's timestamp from the outer `Date` header. This can differ from the received time. |
| Custom Date | A date and time from the picker or an expression with a time zone, such as `2024-03-01T08:10:00Z`. |

**If Date Is Missing** defaults to **Stop With Error**. When **Original Internal Date** or **Custom Date** is missing, you can choose **Use Date Header** or **Use Server Time**. If **Date Header** is the primary source, only **Use Server Time** is available as a fallback. **Server Time** needs no fallback.

A missing, null or blank input timestamp counts as missing. A `Date` header counts as missing only when it is absent. The node reads folded headers and handles nested comments and escaped parentheses without rewriting the message. Invalid dates, empty or duplicate `Date` headers and malformed comments in the selected date fail before APPEND. The node tries at most one fallback. For example, if **Use Date Header** is selected and that header is absent, the item fails.

Each successful item reports how the date was chosen.

| Output field | Meaning |
| --- | --- |
| `internalDateSource` | Source actually used, one of `original`, `custom`, `header` or `server`. |
| `requestedInternalDate` | Timestamp sent to IMAP in ISO 8601 UTC at one-second precision, or `null` when the server chooses the time. The node does not fetch the stored date after APPEND. |
| `dateFallbackUsed` | `true` when the primary date was missing and the selected fallback was used. |

### Flags and keywords

Append requests no flags by default. **Mark as Draft** controls `\Draft` independently. Use **Flags → Add Flag Option** to combine settings.

* **Preserve Original Flags** reads the input `flags` array. Choose **Standard Flags** for `\Seen`, `\Answered` and `\Flagged`, or **Standard Flags and Custom Keywords** to also copy keywords. The node never inherits `\Deleted`, `\Recent` or `\Draft`.
* **Seen**, **Answered** and **Flagged** override individual source states. For example, turn **Seen** off to make the copy unread. Explicitly enabling **Deleted** marks the new copy for deletion and the server may purge it.
* **Mailbox Keyword Names or IDs** lists keywords advertised by the selected folder. Loading this list needs read access. You can also use **Set Custom Flags** to enter space-separated keywords such as `$label1 Reviewed` without loading the list.
* **Remove Custom Flags** excludes keywords from the copied flags. Explicit additions win over removals. Keywords are case-insensitive and must be valid IMAP atoms. Support for new keywords depends on the destination server.

The result contains `destination` and, when available, the new `uid` and `uidValidity`. A successful APPEND can lack a UID. The source UID belongs to the original mailbox. If the connection drops before confirmation, check the destination before retrying. Repeating APPEND can create a duplicate.

## Credentials

Currently, this node supports only basic authentication (username and password).  
OAuth2 authentication is not supported yet.  

> NOTE: You can reuse core [N8N IMAP Trigger node](https://docs.n8n.io/integrations/builtin/credentials/imap/) credentials for this node.

## Troubleshooting & Debug

If you encounter issues with the IMAP node, you can enable debug mode to get detailed logs and diagnostic information:

### Enable Debug Mode

Set the following environment variable before starting n8n:

```bash
N8N_NODES_DEBUG_ENABLED=true
```

When debug mode is enabled:
- The IMAP node will create an additional **"debug"** output containing detailed logs
- Enhanced error messages and diagnostic information will be available
- Connection and operation details will be logged for troubleshooting

### Getting Debug Information

1. **Set environment variables**:
   ```bash
   N8N_LOG_LEVEL=debug
   N8N_NODES_DEBUG_ENABLED=true
   ```

2. **Restart your n8n instance**

3. **Execute your workflow** - the IMAP node will now provide debug output

4. **Check the debug output** - connect the debug output to a Set node or similar to view the diagnostic information

### Reporting Issues

When reporting bugs or issues:
- Always enable debug mode first
- Include the debug output in your issue report
- Remove any sensitive information (passwords, email addresses, etc.) from logs
- Use our [issue templates](.github/ISSUE_TEMPLATE/) for structured bug reports
