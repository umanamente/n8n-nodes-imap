import { ImapFlow } from "imapflow";
import { IExecuteFunctions, INodeExecutionData, Logger as N8nLogger } from "n8n-workflow";
import { IResourceOperationDef } from "../../../utils/CommonDefinitions";
import { getMailboxPathFromNodeParameter, parameterSelectMailbox } from '../../../utils/SearchFieldParameters';
import { ImapFlowErrorCatcher, NodeImapError } from "../../../utils/ImapUtils";
import { cloneImapResultForJson } from '../../../utils/ImapSerialization';
import { describeSelection, emailUidSelectionParameters, selectEmails } from '../../../utils/EmailUidSelection';



const PARAM_NAME_SOURCE_MAILBOX = 'sourceMailbox';
const PARAM_NAME_DESTINATION_MAILBOX = 'destinationMailbox';

export const moveEmailOperation: IResourceOperationDef = {
  operation: {
    name: 'Move',
    value: 'moveEmail',
    action: 'Move an email',
    description: 'Move one or more emails to another mailbox',
  },
  effect: 'write',
  parameters: [
    {
      ...parameterSelectMailbox,
      displayName: 'Source Mailbox',
      description: 'Select the source mailbox',
      name: PARAM_NAME_SOURCE_MAILBOX,
    },
    ...emailUidSelectionParameters({
      description: 'UID of the email to move',
      hint: 'You can use comma separated list of UIDs to move multiple emails at once',
    }),
    {
      ...parameterSelectMailbox,
      displayName: 'Destination Mailbox',
      description: 'Select the destination mailbox',
      name: PARAM_NAME_DESTINATION_MAILBOX,
    },
  ],
  async executeImapAction(context: IExecuteFunctions, logger: N8nLogger, itemIndex: number, client: ImapFlow): Promise<INodeExecutionData[] | null> {
    var returnData: INodeExecutionData[] = [];

    const sourceMailboxPath = getMailboxPathFromNodeParameter(context, itemIndex, PARAM_NAME_SOURCE_MAILBOX);
    const destinationMailboxPath = getMailboxPathFromNodeParameter(context, itemIndex, PARAM_NAME_DESTINATION_MAILBOX);

    await client.mailboxOpen(sourceMailboxPath, { readOnly: false });

    const selection = await selectEmails(context, client, itemIndex, sourceMailboxPath);

    logger.info(`Moving email "${describeSelection(selection)}" from "${sourceMailboxPath}" to "${destinationMailboxPath}"`);

    ImapFlowErrorCatcher.getInstance(client).startErrorCatching();

    const resp = await client.messageMove(selection.range, destinationMailboxPath, {
      uid: true,
    });

    if (!resp) {
      const errorsList = ImapFlowErrorCatcher.getInstance(client).stopAndGetErrorsList();
      throw new NodeImapError(
        context.getNode(),
        "Unable to move email",
        errorsList
      );
    }

    var item_json = { ...cloneImapResultForJson(resp), ...selection.report };

    returnData.push({
      json: item_json,
    });

    return returnData;
  },
};
