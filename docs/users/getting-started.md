[User guide](README.md)

# Getting started

List folders and inspect one message in a self-hosted n8n instance. Have your provider's IMAP connection settings and a mailbox containing a test message ready.

## Install the community package

1. As an instance owner or administrator, open **Instance settings → Community nodes** and select **Install**.
2. Enter `n8n-nodes-imap` for the stable package. Check the package name, review the community node notice and complete installation.
3. Create a workflow with a **Manual Trigger**. Add the **IMAP** action node.

See [n8n's installation guide](https://docs.n8n.io/integrations/community-nodes/installation-and-management/gui-installation/) for instance requirements and [the project overview](../../README.md#installation) for release channels.

## Configure credentials

Set **Credential Type** to **IMAP** and create a credential. Use your provider's documented settings. The examples below describe the node's controls.

| Field | What to enter |
| --- | --- |
| User | IMAP login, often the full email address. |
| Password | Account or app password supplied for IMAP access. |
| Host | IMAP host name from the provider. |
| Port | Defaults to `993` for a connection secured from the start. |
| SSL/TLS | On by default. With a STARTTLS endpoint, turn this off and use the provider's port, commonly `143`. |
| Use STARTTLS | Visible with SSL/TLS off. **Always** requires a successful upgrade. **If Supported (default)** can continue without encryption if the server lacks STARTTLS. **Never (not recommended)** disables the upgrade. |
| Allow Self-Signed Certificates | Off by default. Keep certificate verification enabled for normal use. |

Prefer a provider-supported encrypted endpoint. See [TLS for mail access](https://www.rfc-editor.org/rfc/rfc8314.html). Store passwords in n8n credentials. This node uses username and password authentication. If the provider requires OAuth2 exclusively, these credentials cannot authenticate.

To reuse a saved core credential, select **N8N IMAP Trigger Node** under **Credential Type**, then choose your existing [IMAP credential](https://docs.n8n.io/integrations/builtin/credentials/imap/).

## List folders

Set **Resource** to **Mailbox** and **Operation** to [Get Many](operations/mailbox/get-many/README.md). Leave **Include Status Fields** empty. Execute the node. Each item should contain a folder `name` and its full `path`. Locate `INBOX` or another folder containing your test message.

## Inspect one message

In the same IMAP node, change **Resource** to **Email** and choose [Get Many](operations/email/get-many/README.md). Select the folder, set **Limit** to `1` and leave the filters empty. Execute again.

Expect one item with `mailboxPath`, `uid` and an `envelope`. If the folder is empty you get zero items. A direct connection from a folder listing would run the search once for each folder item, so for this first search keep the Manual Trigger as the input.

[Choose a workflow](common-workflows/README.md) · [Understand message identifiers](understanding-imap.md) · [Troubleshooting](troubleshooting.md)
