import { ImapFlow } from 'imapflow';
import { IExecuteFunctions, INodeExecutionData, Logger as N8nLogger, NodeOperationError } from 'n8n-workflow';
import { IResourceOperationDef } from '../../../utils/CommonDefinitions';
import { getSingleEmailUid, singleEmailUidParameter } from '../../../utils/EmailUidSelection';
import { ImapFlowErrorCatcher } from '../../../utils/ImapUtils';
import { getMailboxPathFromNodeParameter, parameterSelectMailbox } from '../../../utils/SearchFieldParameters';
import {
  buildSimplifiedEmail,
  getMaxTextLength,
  maxTextLengthParameter,
  SIMPLIFIED_EMAIL_FETCH_QUERY,
} from '../../../utils/SimplifiedEmail';

const DEFAULT_MAX_TEXT_LENGTH = 20000;

export const getEmailOperation: IResourceOperationDef = {
  operation: {
    name: 'Get',
    value: 'getEmail',
    action: 'Get an email',
    description: 'Get one email with its text and a list of its attachments',
  },
  effect: 'read',
  returnsEmailContent: true,
  parameters: [
    {
      ...parameterSelectMailbox,
      description: 'Select the mailbox that holds the email',
    },
    singleEmailUidParameter({
      description: 'UID of the email to get',
      hint: 'Email → Get Many returns the UID of each email',
      required: true,
    }),
    maxTextLengthParameter(DEFAULT_MAX_TEXT_LENGTH),
  ],
  async executeImapAction(
    context: IExecuteFunctions,
    logger: N8nLogger,
    itemIndex: number,
    client: ImapFlow,
  ): Promise<INodeExecutionData[] | null> {
    const mailboxPath = getMailboxPathFromNodeParameter(context, itemIndex);
    const emailUid = getSingleEmailUid(context, itemIndex, { strict: true });
    const maxTextLength = getMaxTextLength(context, itemIndex, DEFAULT_MAX_TEXT_LENGTH);

    logger.info(`Getting email "${emailUid}" from "${mailboxPath}"`);

    await client.mailboxOpen(mailboxPath, { readOnly: true });

    const email = await client.fetchOne(emailUid, SIMPLIFIED_EMAIL_FETCH_QUERY, { uid: true });
    if (!email) {
      // the server answers a missing UID with an empty result, not with an error
      ImapFlowErrorCatcher.getInstance(client).stopAndGetErrorsList();
      throw new NodeOperationError(
        context.getNode(),
        `No email with UID ${emailUid} was found in mailbox "${mailboxPath}".`,
        {
          itemIndex,
          description: 'UIDs belong to one mailbox. Check that the UID comes from this mailbox and that the email was not moved or deleted.',
        },
      );
    }

    const simplified = await buildSimplifiedEmail(context, client, email, mailboxPath, {
      includeText: true,
      maxTextLength,
    });
    return [{ json: simplified }];
  },
};
