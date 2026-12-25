[User guide](README.md)

# Getting started

In this guide, you'll connect your email account to self-hosted n8n, list your folders and check one message. Before you start, get the IMAP settings from your email provider and put a test message in a folder.

## Install the community package

1. Sign in to n8n as the owner or an administrator. Open **Instance settings → Community nodes** and select **Install**.
2. Enter `n8n-nodes-imap` for the stable version. Check the package name, read the notice and select **Install**.
3. Create a workflow with a **Manual Trigger** and connect it to the **IMAP** action node.

See [n8n's installation guide](https://docs.n8n.io/integrations/community-nodes/installation-and-management/gui-installation/) for the requirements. You can also find the stable package name in the [project README](../../README.md#installation).

## Configure credentials

Set **Credential Type** to **IMAP** and create a new credential. Enter the settings your email provider gives you.

| Field | What to enter |
| --- | --- |
| User | Your IMAP username, usually your full email address. |
| Password | Your account password or an app password for IMAP. |
| Host | The address of your provider's IMAP server. |
| Port | The default is `993` for a connection that uses encryption from the start. |
| SSL/TLS | On by default. If your provider uses STARTTLS, turn this off and enter the port they specify, usually `143`. |
| Use STARTTLS | You'll see this setting when SSL/TLS is off. **Always** stops the connection if the server can't switch to encryption. **If Supported (default)** can continue without encryption if the server doesn't support STARTTLS. **Never (not recommended)** skips the switch. |
| Allow Self-Signed Certificates | Off by default. For normal use, leave it off so n8n checks the server's certificate. |

Choose an encrypted connection that your provider supports. See [TLS for mail access](https://www.rfc-editor.org/rfc/rfc8314.html). Save your password in n8n credentials. This node uses a username and password. It can't sign in if your provider only accepts OAuth2.

Already using the built-in **Email Trigger (IMAP)** node? Set **Credential Type** to **N8N IMAP Trigger Node** and select your saved [IMAP credential](https://docs.n8n.io/integrations/builtin/credentials/imap/). If that credential has SSL/TLS off, the IMAP node uses **If Supported (default)** for STARTTLS. To require STARTTLS, use the node's own **IMAP** credential and select **Always**.

## List folders

1. Set **Resource** to **Mailbox** and **Operation** to [Get Many](operations/mailbox/get-many/README.md).
2. Leave **Include Status Fields** empty and run the node.
3. Find `INBOX` or the folder with your test message. Each result shows the folder's `name` and full `path`.

## Inspect one message

1. In the same IMAP node, change **Resource** to **Email** and choose [Get Many](operations/email/get-many/README.md).
2. Select the folder with your test message.
3. Set **Limit** to `1`, leave the filters empty and run the node again.

You should see one item with `mailboxPath`, `uid` and details about the message, such as `subject` and `from`. An empty folder returns no items.

Keep the Manual Trigger connected directly to the IMAP node for this first search. If you feed the folder list into a search, n8n runs the search once for each folder in the list.

[Choose a workflow](common-workflows/README.md) · [Understand message identifiers](understanding-imap.md) · [Troubleshooting](troubleshooting.md)
