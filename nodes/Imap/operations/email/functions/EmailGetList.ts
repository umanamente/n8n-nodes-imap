import { FetchMessageObject, FetchQueryObject, ImapFlow } from "imapflow";
import { IDataObject, IExecuteFunctions, INodeExecutionData, Logger as N8nLogger } from "n8n-workflow";
import { IResourceOperationDef } from "../../../utils/CommonDefinitions";
import { getMailboxPathFromNodeParameter, parameterSelectMailbox } from "../../../utils/SearchFieldParameters";
import { emailSearchParameters, getEmailSearchParametersFromNode } from "../../../utils/EmailSearchParameters";
import { downloadPartAsText, EmailBodyParts, findEmailBodyParts } from "../../../utils/EmailParts";
import { cloneImapResultForJson } from "../../../utils/ImapSerialization";
import { parseEmailHeaders } from "../../../utils/EmailHeaders";
import { ImapFlowErrorCatcher, NodeImapError } from "../../../utils/ImapUtils";
import { serializeInternalDate } from '../../../utils/EmailInternalDate';
import { conditionalSinceVersion, getIntroducingVersion, getVersionedParameter, sinceVersion, versionedParameter } from '../../../utils/NodeVersions';
import { buildSimplifiedEmail, getMaxTextLength, maxTextLengthParameter, SIMPLIFIED_EMAIL_FETCH_QUERY } from '../../../utils/SimplifiedEmail';


export enum EmailParts {
  BodyStructure = 'bodyStructure',
  Flags = 'flags',
  InternalDate = 'internalDate',
  Size = 'size',
  AttachmentsInfo = 'attachmentsInfo',
  TextContent = 'textContent',
  HtmlContent = 'htmlContent',
  Headers = 'headers',
}

export enum EmailOutputFormat {
  /** Compact, cleaned fields. See `SimplifiedEmail.ts`. */
  Simplified = 'simplified',
  /** The IMAP data as the server returned it, with the parts chosen in Include Message Parts. */
  Raw = 'raw',
}

export enum EmailOrder {
  NewestFirst = 'newestFirst',
  /** Version 1 behaviour: the emails with the lowest UIDs. */
  OldestFirst = 'oldestFirst',
}

const PARAM_NAME_OUTPUT = 'output';
const PARAM_NAME_EMAIL_ORDER = 'emailOrder';
const PARAM_NAME_INCLUDE_TEXT = 'includeText';
const DEFAULT_MAX_TEXT_LENGTH = 2000;

/** Decides what to fetch for each email and how to turn a fetched email into an output item. */
interface EmailFormatter {
  fetchQuery: FetchQueryObject;
  formatEmail(email: FetchMessageObject): Promise<IDataObject>;
}

export const getEmailsListOperation: IResourceOperationDef = {
  operation: {
    name: 'Get Many',
    value: 'getEmailsList',
    action: 'Get many emails',
    description: 'Search a mailbox and get the emails that match',
  },
  effect: 'read',
  returnsEmailContent: true,
  parameters: [
    {
      ...parameterSelectMailbox,
      description: 'Select the mailbox',
    },
    ...emailSearchParameters,
    {
      displayName: 'Limit',
      name: 'limit',
      type: 'number',
      typeOptions: {
        minValue: 1,
      },
      default: 50,
      description: 'Max number of results to return',
      hint: 'Limiting the number of emails helps prevent memory issues and long execution times',
    },
    versionedParameter(PARAM_NAME_EMAIL_ORDER, {
      displayName: 'Order',
      type: 'options',
      description: 'Which emails to return first. Decides which emails are left out when more emails match than Limit allows.',
      options: [
        {
          name: 'Newest First',
          value: EmailOrder.NewestFirst,
          description: 'Emails that arrived in the mailbox last',
        },
        {
          name: 'Oldest First',
          value: EmailOrder.OldestFirst,
          description: 'Emails that arrived in the mailbox first',
        },
      ],
    }),
    versionedParameter(PARAM_NAME_OUTPUT, {
      displayName: 'Output',
      type: 'options',
      noDataExpression: true,
      description: 'How much of each email to return',
      options: [
        {
          name: 'Simplified',
          value: EmailOutputFormat.Simplified,
          description: 'Sender, recipients, subject, date, flags and attachments in a compact form. Recommended for AI agents.',
        },
        {
          name: 'Raw',
          value: EmailOutputFormat.Raw,
          description: 'The IMAP data as the server returns it, with the message parts you choose',
        },
      ],
    }),
    ...sinceVersion(getIntroducingVersion(PARAM_NAME_OUTPUT), [
      {
        displayName: 'Include Text',
        name: PARAM_NAME_INCLUDE_TEXT,
        type: 'boolean',
        default: false,
        description: 'Whether to add the message text to each email. This takes one more request per email.',
        displayOptions: {
          show: {
            [PARAM_NAME_OUTPUT]: [EmailOutputFormat.Simplified],
          },
        },
      },
      {
        ...maxTextLengthParameter(DEFAULT_MAX_TEXT_LENGTH),
        displayOptions: {
          show: {
            [PARAM_NAME_OUTPUT]: [EmailOutputFormat.Simplified],
            [PARAM_NAME_INCLUDE_TEXT]: [true],
          },
        },
      },
    ]),
    // In version 1 the output is always raw, so its nodes always show the parts to include.
    ...conditionalSinceVersion(getIntroducingVersion(PARAM_NAME_OUTPUT), { [PARAM_NAME_OUTPUT]: [EmailOutputFormat.Raw] }, [
    {
      displayName: 'Include Message Parts',
      name: 'includeParts',
      type: 'multiOptions',
      placeholder: 'Add Part',
      default: [],
      options: [
        {
          name: 'Text Content',
          value: EmailParts.TextContent,
        },
        {
          name: 'HTML Content',
          value: EmailParts.HtmlContent,
        },
        {
          name: 'Attachments Info',
          value: EmailParts.AttachmentsInfo,
        },
        {
          name: 'Flags',
          value: EmailParts.Flags,
        },
        {
          name: 'Internal Date',
          value: EmailParts.InternalDate,
          description: 'The original IMAP timestamp, which can differ from the sender’s Date header',
        },
        {
          name: 'Size',
          value: EmailParts.Size,
        },
        {
          name: 'Body Structure',
          value: EmailParts.BodyStructure,
        },
        {
          name: 'Headers',
          value: EmailParts.Headers,
        },
      ],
    },
    {
      displayName: 'Include All Headers',
      name: 'includeAllHeaders',
      type: 'boolean',
      default: true,
      description: 'Whether to include all headers in the output',
      displayOptions: {
        show: {
          includeParts: [
            EmailParts.Headers,
          ],
        },
      },
    },
    {
      displayName: 'Headers to Include',
      name: 'headersToInclude',
      type: 'string',
      default: '',
      description: 'Comma-separated list of headers to include',
      placeholder: 'received,authentication-results,return-path',
      displayOptions: {
        show: {
          includeParts: [
            EmailParts.Headers,
          ],
          includeAllHeaders: [
            false,
          ],
        },
      },
    },
    ]),
  ],
  async executeImapAction(context: IExecuteFunctions, logger: N8nLogger, itemIndex: number, client: ImapFlow): Promise<INodeExecutionData[] | null> {
    var returnData: INodeExecutionData[] = [];

    const mailboxPath = getMailboxPathFromNodeParameter(context, itemIndex);
    const limit = context.getNodeParameter('limit', itemIndex) as number;

    logger.info(`Getting emails list from ${mailboxPath} (limit: ${limit})`);

    await client.mailboxOpen(mailboxPath);

    var searchObject = getEmailSearchParametersFromNode(context, itemIndex);

    const outputFormat = getVersionedParameter(context, PARAM_NAME_OUTPUT, itemIndex);
    const formatter =
      outputFormat === EmailOutputFormat.Simplified
        ? createSimplifiedFormatter(context, client, itemIndex, mailboxPath)
        : createRawFormatter(context, logger, client, itemIndex, mailboxPath);
    const fetchQuery = formatter.fetchQuery;

    // log searchObject and fetchQuery
    logger.debug(`Search object: ${JSON.stringify(searchObject)}`);
    logger.debug(`Fetch query: ${JSON.stringify(fetchQuery)}`);

    // get UIDs first and apply limit before fetching message data
    const errorCatcher = ImapFlowErrorCatcher.getInstance(client);
    const ownsErrorCapture = !errorCatcher.isActive;
    if (ownsErrorCapture) {
      errorCatcher.startErrorCatching();
    }
    let uids: number[];
    try {
      const foundUids = await client.search(searchObject, { uid: true });
      if (!Array.isArray(foundUids)) {
        throw new NodeImapError(
          context.getNode(),
          'Unable to search emails',
          errorCatcher.stopAndGetErrorsList(),
        );
      }
      uids = foundUids;
    } finally {
      // The node wrapper owns an existing capture and needs its diagnostics if SEARCH throws.
      if (ownsErrorCapture) {
        errorCatcher.stopAndGetErrorsList();
      }
    }
    const newestFirst = getVersionedParameter(context, PARAM_NAME_EMAIL_ORDER, itemIndex) === EmailOrder.NewestFirst;
    if (newestFirst) {
      uids = [...uids].sort((a, b) => b - a);
    }
    const limitedUids = limit ? uids.slice(0, limit) : uids;

    logger.info(`Found ${uids.length} emails, fetching data for ${limitedUids.length} emails...`);

    // wait for all emails to be fetched before processing them
    // because we might need to fetch the body parts for each email,
    // and this will freeze the client if we do it in parallel
    const emailsList: FetchMessageObject[] = [];
    if (limitedUids.length > 0) {
      for  await (let email of client.fetch(limitedUids, fetchQuery, { uid: true })) {
        emailsList.push(email);
      }
    }
    logger.info(`Fetched ${emailsList.length} emails`);
    if (newestFirst) {
      // the server returns emails in mailbox order, whatever the order of the requested UIDs
      emailsList.sort((a, b) => b.uid - a.uid);
    }

    // process the emails
    for (const email of emailsList) {
      logger.info(`  ${email.uid}`);
      returnData.push({
        json: await formatter.formatEmail(email),
      });
    }

    return returnData;
  },
};

function createSimplifiedFormatter(
  context: IExecuteFunctions,
  client: ImapFlow,
  itemIndex: number,
  mailboxPath: string,
): EmailFormatter {
  const includeText = context.getNodeParameter(PARAM_NAME_INCLUDE_TEXT, itemIndex, false) as boolean;
  const options = {
    includeText,
    maxTextLength: includeText ? getMaxTextLength(context, itemIndex, DEFAULT_MAX_TEXT_LENGTH) : DEFAULT_MAX_TEXT_LENGTH,
  };
  return {
    fetchQuery: { ...SIMPLIFIED_EMAIL_FETCH_QUERY },
    formatEmail: (email) => buildSimplifiedEmail(context, client, email, mailboxPath, options),
  };
}

function createRawFormatter(
  context: IExecuteFunctions,
  logger: N8nLogger,
  client: ImapFlow,
  itemIndex: number,
  mailboxPath: string,
): EmailFormatter {
    const includeParts = context.getNodeParameter('includeParts', itemIndex) as string[];
    var fetchQuery : FetchQueryObject = {
      uid: true,
      envelope: true,
    };

    if (includeParts.includes(EmailParts.BodyStructure)) {
      fetchQuery.bodyStructure = true;
    }
    if (includeParts.includes(EmailParts.Flags)) {
      fetchQuery.flags = true;
    }
    if (includeParts.includes(EmailParts.InternalDate)) {
      fetchQuery.internalDate = true;
    }
    if (includeParts.includes(EmailParts.Size)) {
      fetchQuery.size = true;
    }
    if (includeParts.includes(EmailParts.Headers)) {      
      // check if user wants only specific headers
      const includeAllHeaders = context.getNodeParameter('includeAllHeaders', itemIndex) as boolean;
      if (includeAllHeaders) {
        fetchQuery.headers = true;
      } else {
        const headersToInclude = context.getNodeParameter('headersToInclude', itemIndex) as string;
        logger.info(`Including headers: ${headersToInclude}`);
        if (headersToInclude) {
          fetchQuery.headers = headersToInclude.split(',').map((header) => header.trim());
          logger.info(`Including headers: ${fetchQuery.headers}`);
        }
      }
    }

    // will parse the bodystructure to get the attachments info
    const includeAttachmentsInfo = includeParts.includes(EmailParts.AttachmentsInfo);
    if (includeAttachmentsInfo) {
      fetchQuery.bodyStructure = true;
    }
    // text Content and html Content
    const includeTextContent = includeParts.includes(EmailParts.TextContent);
    const includeHtmlContent = includeParts.includes(EmailParts.HtmlContent);
    if (includeTextContent || includeHtmlContent) {
      // will parse the bodystructure to get the parts IDs for text and html
      fetchQuery.bodyStructure = true;
    }

    const formatEmail = async (email: FetchMessageObject): Promise<IDataObject> => {
      var item_json = cloneImapResultForJson(email);
      if (fetchQuery.internalDate) item_json.internalDate = serializeInternalDate(email.internalDate);

      // add mailbox path to the item
      item_json.mailboxPath = mailboxPath;

      // process the headers
      if (includeParts.includes(EmailParts.Headers)) {
        if (email.headers) {
          try {
            item_json.headers = parseEmailHeaders(email.headers);
          } catch (error) {
            logger.error(`    Error parsing headers: ${error}`);
          }
        }
      }


      const analyzeBodyStructure = includeAttachmentsInfo || includeTextContent || includeHtmlContent;

      var bodyParts: EmailBodyParts = {
        textPartId: null,
        htmlPartId: null,
        attachments: [],
      };

      if (analyzeBodyStructure) {
        // workaround: dispositionParameters is an object, but it is not typed as such
        const bodyStructure = email.bodyStructure as unknown as any;

        if (bodyStructure) {
          bodyParts = findEmailBodyParts(context, bodyStructure);
        }
      }

      if (includeAttachmentsInfo) {
        item_json.attachmentsInfo = bodyParts.attachments;
      }

      // fetch text and html content
      if (includeTextContent || includeHtmlContent) {
        if (includeTextContent) {
          // always set textContent to null, in case there is no text part
          item_json.textContent = null;
          if (bodyParts.textPartId) {
            const textContent = await downloadPartAsText(client, email.uid, bodyParts.textPartId);
            if (textContent !== null) {
              item_json.textContent = textContent;
            }
          }
        }
        if (includeHtmlContent) {
          // always set htmlContent to null, in case there is no html part
          item_json.htmlContent = null;
          if (bodyParts.htmlPartId) {
            const htmlContent = await downloadPartAsText(client, email.uid, bodyParts.htmlPartId);
            if (htmlContent !== null) {
              item_json.htmlContent = htmlContent;
            }
          }
        }
      }

      return item_json;
    };

    return { fetchQuery, formatEmail };
}
