import { FetchQueryObject, ImapFlow } from "imapflow";
import { IBinaryKeyData, IDataObject, IExecuteFunctions, INodeExecutionData, Logger as N8nLogger } from "n8n-workflow";
import { IResourceOperationDef } from "../../../utils/CommonDefinitions";
import { getMailboxPathFromNodeParameter, parameterSelectMailbox } from "../../../utils/SearchFieldParameters";
import { ImapFlowErrorCatcher, NodeImapError } from '../../../utils/ImapUtils';
import { serializeInternalDate } from '../../../utils/EmailInternalDate';
import { getSingleEmailUid, singleEmailUidParameter } from '../../../utils/EmailUidSelection';

export const downloadOperation: IResourceOperationDef = {
  operation: {
    name: 'Download as EML',
    value: 'downloadEml',
    action: 'Download an email as EML',
    description: 'Download the complete source of an email as an EML file',
  },
  effect: 'read',
  returnsEmailContent: true,
  parameters: [
    {
      ...parameterSelectMailbox,
      description: 'Select the mailbox',
    },
    singleEmailUidParameter({
      description: 'UID of the email to download',
    }),
    {
      displayName: 'Output to Binary Data',
      name: 'outputToBinary',
      type: 'boolean',
      default: true,
      description: 'Whether to output the email as binary data or JSON as text',
      hint: 'If true, the email will be output as binary data. If false, the email will be output as JSON as text.',
    },
    {
      displayName: 'Put Output File in Field',
      name: 'binaryPropertyName',
      type: 'string',
      default: 'data',
      required: true,
      placeholder: 'e.g data',
      hint: 'The name of the output binary field to put the file in',
      displayOptions: {
        show: {
          outputToBinary: [true],
        },
      },
    },
    {
      displayName: 'Include Internal Date',
      name: 'includeInternalDate',
      type: 'boolean',
      default: false,
      description: 'Whether to include the original IMAP internalDate for use with Append Email',
    },
    {
      displayName: 'Include Flags',
      name: 'includeFlags',
      type: 'boolean',
      default: false,
      description: 'Whether to include message flags and custom keywords for use with Append Email',
    },
  ],
  async executeImapAction(context: IExecuteFunctions, logger: N8nLogger, itemIndex: number, client: ImapFlow): Promise<INodeExecutionData[] | null> {
    const mailboxPath = getMailboxPathFromNodeParameter(context, itemIndex);

    await client.mailboxOpen(mailboxPath, { readOnly: true });

    const emailUid = getSingleEmailUid(context, itemIndex);
    const outputToBinary = context.getNodeParameter('outputToBinary', itemIndex, true) as boolean;
    const binaryPropertyName = context.getNodeParameter('binaryPropertyName', itemIndex, 'data',) as string;

    // get source from the email
    const query: FetchQueryObject = {
      uid: true,
      source: true,
    };
    if (context.getNodeParameter('includeInternalDate', itemIndex, false)) query.internalDate = true;
    if (context.getNodeParameter('includeFlags', itemIndex, false)) query.flags = true;
    const emailInfo = await client.fetchOne(emailUid, query, { uid: true });

    if (!emailInfo || !emailInfo.source) {
      const errors = ImapFlowErrorCatcher.getInstance(client).stopAndGetErrorsList();
      throw new NodeImapError(context.getNode(), 'Failed to fetch email', errors);
    }

    let binaryFields: IBinaryKeyData | undefined = undefined;
    let jsonData: IDataObject = {
      uid: emailInfo.uid,
    };
    if (query.internalDate) jsonData.internalDate = serializeInternalDate(emailInfo.internalDate);
    if (query.flags) jsonData.flags = emailInfo.flags ? Array.from(emailInfo.flags) : null;

    if (outputToBinary) {
      // output to binary data
      const binaryData = await context.helpers.prepareBinaryData(emailInfo.source, mailboxPath + '_' + emailUid + '.eml', 'message/rfc822');
      binaryFields = {
        [binaryPropertyName]: binaryData,
      };
    } else {
      // output to JSON as text
      jsonData = {
        ...jsonData,
        emlContent: emailInfo.source.toString(),
      };
    }

    const newItem: INodeExecutionData = {
      json: jsonData,
      binary: binaryFields,
      pairedItem: {
        item: itemIndex,
      },
    };
    return [newItem];
  },
};
