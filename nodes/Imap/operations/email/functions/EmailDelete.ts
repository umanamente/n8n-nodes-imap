import { ImapFlow } from 'imapflow';
import { IExecuteFunctions, INodeExecutionData, Logger as N8nLogger } from 'n8n-workflow';
import { IResourceOperationDef } from '../../../utils/CommonDefinitions';
import { getMailboxPathFromNodeParameter, parameterSelectMailbox } from '../../../utils/SearchFieldParameters';
import { ImapFlowErrorCatcher, NodeImapError } from '../../../utils/ImapUtils';
import { describeSelection, emailUidSelectionParameters, selectEmails } from '../../../utils/EmailUidSelection';

export const deleteEmailOperation: IResourceOperationDef = {
  operation: {
    name: 'Delete',
    value: 'deleteEmail',
    action: 'Delete an email',
    description: 'Permanently delete one or more emails from a mailbox',
  },
  effect: 'destructive',
  parameters: [
    {
      ...parameterSelectMailbox,
      description: 'Select the mailbox containing the email to delete',
    },
    ...emailUidSelectionParameters({
      description: 'UID of the email to delete',
      hint: 'You can use a comma separated list of UIDs to delete multiple emails at once',
      required: true,
    }),
  ],
  async executeImapAction(
    context: IExecuteFunctions,
    logger: N8nLogger,
    itemIndex: number,
    client: ImapFlow,
  ): Promise<INodeExecutionData[] | null> {
    const returnData: INodeExecutionData[] = [];

    const mailboxPath = getMailboxPathFromNodeParameter(context, itemIndex);

    await client.mailboxOpen(mailboxPath, { readOnly: false });

    const selection = await selectEmails(context, client, itemIndex, mailboxPath);

    logger.info(`Deleting email "${describeSelection(selection)}" from "${mailboxPath}"`);

    ImapFlowErrorCatcher.getInstance(client).startErrorCatching();
    const isDeleted = await client.messageDelete(selection.range, {
      uid: true,
    });

    if (!isDeleted) {
      const errorsList = ImapFlowErrorCatcher.getInstance(client).stopAndGetErrorsList();
      throw new NodeImapError(context.getNode(), 'Unable to delete email', errorsList);
    }

    returnData.push({
      json: {
        uid: selection.input as string,
        deleted: true,
        ...selection.report,
      },
    });

    return returnData;
  },
};
