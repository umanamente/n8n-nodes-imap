import { IExecuteFunctions, INodeExecutionData, Logger as N8nLogger } from 'n8n-workflow';
import { ImapFlow } from 'imapflow';
import { IResourceOperationDef } from '../../../utils/CommonDefinitions';
import { getMailboxPathFromNodeParameter, parameterSelectMailbox } from '../../../utils/SearchFieldParameters';
import { cloneImapResultForJson } from '../../../utils/ImapSerialization';

export const getMailboxStatusOperation: IResourceOperationDef = {
  operation: {
    name: 'Get Status',
    value: 'getMailboxStatus',
    description: 'Get status of a single mailbox',
    action: 'Get the status of a mailbox',
  },
  effect: 'read',
  parameters: [
    {
      ...parameterSelectMailbox,
      description: 'Select the mailbox',
    },
  ],
  async executeImapAction(context: IExecuteFunctions, logger: N8nLogger, itemIndex: number, client: ImapFlow): Promise<INodeExecutionData[] | null> {
    var returnData: INodeExecutionData[] = [];
    var statusQuery = {
      messages: true,
      recent: true,
      unseen: true,
      uidNext: true,
      uidValidity: true,
      highestModseq: true,
    };
    const mailboxPath = getMailboxPathFromNodeParameter(context, itemIndex);

    const mailbox = await client.status(mailboxPath, statusQuery);
    var item_json = cloneImapResultForJson(mailbox);
    returnData.push({
      json: item_json,
    });
    return returnData;
  },
};
