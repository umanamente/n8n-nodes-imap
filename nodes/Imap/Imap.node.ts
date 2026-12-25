import { ICredentialTestFunctions, ICredentialsDecrypted, IExecuteFunctions, INodeCredentialTestResult, INodeExecutionData, INodeType, INodeTypeDescription, Logger as N8nLogger, NodeError, NodeOperationError } from 'n8n-workflow';
import { allResourceDefinitions } from './operations/ResourcesList';
import { getAllResourceNodeParameters, IResourceOperationDef } from './utils/CommonDefinitions';
import { ImapCredentialsData } from '../../credentials/ImapCredentials.credentials';
import { ImapFlowErrorCatcher, NodeImapError, createImapClient } from './utils/ImapUtils';
import { loadMailboxList } from './utils/SearchFieldParameters';
import { loadMailboxKeywords } from './utils/AppendFlags';
import { CREDENTIALS_TYPE_CORE_IMAP_ACCOUNT, CREDENTIALS_TYPE_THIS_NODE, credentialNames, getImapCredentials } from './utils/CredentialsSelector';
import { ImapNodeDebugParameters, ImapNodeDebugUtils } from './utils/debug/ImapNodeDebugUtils';
import { DebugLoggerWatcher } from './utils/debug/DebugLoggerWatcher';
import { getBetaNoticeProperties } from './utils/BetaReleaseNotice';
import { ImapFlow } from 'imapflow';
import { serializeImapValue } from './utils/ImapSerialization';
import { LATEST_NODE_VERSION, NODE_VERSIONS } from './utils/NodeVersions';
import { isToolNode } from './utils/AgentContext';
import { agentOutputParameters, isAgentOutputEnabled, wrapItemsForAgent } from './utils/AgentOutput';


export class Imap implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'IMAP',
    name: 'imap',
    icon: 'file:node-imap-icon.svg',
    group: ['transform'],
    // How to add a version without breaking saved workflows: see utils/NodeVersions.ts
    version: NODE_VERSIONS,
    defaultVersion: LATEST_NODE_VERSION,
    subtitle: '={{ $parameter["operation"] + ": " + $parameter["resource"] }}',
    description: 'Read, search and organize emails and mailboxes over IMAP',
    // Lets n8n offer the node to AI agents as "IMAP Tool". See docs/users/ai-agents.md
    usableAsTool: true,
    defaults: {
      name: 'IMAP',
    },
    inputs: ["main"],
    outputs: [
      "main",
      // add debug output if enabled
      ...ImapNodeDebugUtils.GetDebugNodeOutputProperties(),
    ],
    credentials: [
      // using credentials from Core IMAP Trigger node
      {
        name: credentialNames[CREDENTIALS_TYPE_CORE_IMAP_ACCOUNT],
        required: true,
        displayOptions: {
          show: {
            authentication: [
              CREDENTIALS_TYPE_CORE_IMAP_ACCOUNT,
            ],
          },
        },
      },
      // using credentials from this node
      {
        name: credentialNames[CREDENTIALS_TYPE_THIS_NODE],
        required: true,
        testedBy: 'testImapCredentials',
        displayOptions: {
          show: {
            authentication: [
              CREDENTIALS_TYPE_THIS_NODE,
            ],
          },
        },
      },
      // TODO: using OAuth2
      /*{
        name: credentialNames[CREDENTIALS_TYPE_OAUTH2],
        required: true,
        displayOptions: {
          show: {
            authentication: [
              CREDENTIALS_TYPE_OAUTH2,
            ],
          },
        },
      },*/
    ],
    properties: [
      // credential type
      {
        displayName: 'Credential Type',
        name: 'authentication',
        type: 'options',
        default: CREDENTIALS_TYPE_THIS_NODE,
        options: [
          {
            name: 'IMAP',
            value: CREDENTIALS_TYPE_THIS_NODE,
            description: 'Use credentials from this node',
          },
          {
            name: 'N8N IMAP Trigger Node',
            value: CREDENTIALS_TYPE_CORE_IMAP_ACCOUNT,
            description: 'Use existing credentials from N8N IMAP Trigger node',
          },
          /*{
            name: 'OAuth2',
            value: CREDENTIALS_TYPE_OAUTH2,
            description: 'Use OAuth2 authentication',
          },*/
        ],
      },

      ...getBetaNoticeProperties(),

      // add debug options if enabled
      ...ImapNodeDebugUtils.GetDebugNodeProperties(),

      // eslint-disable-next-line n8n-nodes-base/node-param-default-missing
      {
        displayName: 'Resource',
        name: 'resource',
        type: 'options',
        noDataExpression: true,
        options: allResourceDefinitions.map((resourceDef) => resourceDef.resource),
        default: allResourceDefinitions[0].resource.value,
      },

      // combine all parameters from all operations
      ...allResourceDefinitions.map((resourceDef) => getAllResourceNodeParameters(resourceDef)).flat(),

      // shown when an AI agent uses the node as a tool
      ...agentOutputParameters,

    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][] > {
    const credentials = await getImapCredentials(this);

    // get debug parameters
    const debugParameters = ImapNodeDebugUtils.GetDebugSettingsFromNode(this);

    const loggerWatcher = new DebugLoggerWatcher(this.logger);
    const imapflowLogger = loggerWatcher.getWatchedLogger('imapflow');
    const nodeLogger = loggerWatcher.getWatchedLogger('node');    

    // get operation parameters
    const FIRST_ITEM_INDEX = 0; // resource and operation are the same for all items
    const resource = this.getNodeParameter('resource', FIRST_ITEM_INDEX) as string;
    const operation = this.getNodeParameter('operation', FIRST_ITEM_INDEX) as string;

    // run corresponding operation
    const handler = allResourceDefinitions.find((resourceDef) => resourceDef.resource.value === resource)?.operationDefs.find((operationDef) => operationDef.operation.value === operation);

    if (!handler) {
      nodeLogger.error(`Unknown operation "${operation}" for resource "${resource}"`);
      throw new NodeOperationError(this.getNode(), `Unknown operation "${operation}" for resource "${resource}"`);
    }

    nodeLogger.info(`Executing operation "${operation}" for resource "${resource}"`);

    // create imap client and connect
    const N8N_LOG_LEVEL = process.env.N8N_LOG_LEVEL || 'info';
    const ENABLE_DEBUG_LOGGING = (N8N_LOG_LEVEL === 'debug');
    const client = createImapClient(credentials, imapflowLogger, ENABLE_DEBUG_LOGGING);

    return await executeWithHandler(this, client, handler, nodeLogger, debugParameters, loggerWatcher);
  };

  methods = {
    loadOptions: { loadMailboxKeywords },
    listSearch: {
      loadMailboxList: loadMailboxList,
    },
    credentialTest: {
      async testImapCredentials(this: ICredentialTestFunctions, credential: ICredentialsDecrypted): Promise<INodeCredentialTestResult> {
        const credentials = credential.data as unknown as ImapCredentialsData;

        // create imap client and connect
        const client = createImapClient(credentials);
        try {
          await client.connect();
          await client.logout();
        } catch (error) {
          client.close();
          return {
            status: 'Error',
            message: error.message,
          };
        }
        return {
          status: 'OK',
          message: 'Success',
        };
      },
    },

  };

};


export async function executeWithHandler(
  context: IExecuteFunctions, 
  client: ImapFlow, 
  handler: IResourceOperationDef,
  nodeLogger?: N8nLogger,
  debugParameters?: ImapNodeDebugParameters,
  loggerWatcher?: DebugLoggerWatcher
): Promise<INodeExecutionData[][] > {

  // default parameters
  if (!nodeLogger) {
    nodeLogger = context.logger;
  }


  var resultBranches: INodeExecutionData[][] = [];
  var resultItems: INodeExecutionData[] = [];
  resultBranches.push(resultItems);

  let caughtError: Error | null = null;
  const errorCatcher = ImapFlowErrorCatcher.getInstance(client);

  // catch all errors
  try {

    try {
      await client.connect();
    } catch (error) {
      client.close();
      nodeLogger.error(`Connection failed: ${error.message}`);
      throw new NodeOperationError(context.getNode(), error.responseText || error);
    }

    let logoutAttempted = false;

    // try/catch to close connection in any case
    try {

      // running operation in a loop for each input item
      const items = context.getInputData();

      for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
        try { // catch errors and skip them if "continue on fail" is enabled

          try { // for each item
            // some errors are not thrown but logged by ImapFlow internally, so we try to catch them
            errorCatcher.startErrorCatching();

            const result = await handler.executeImapAction(context, nodeLogger, itemIndex, client);
            if (result?.length) {
              for (const outputItem of result) {
                // add pairedItem 
                outputItem.pairedItem = {
                  item: itemIndex,
                };
                resultItems.push(outputItem);
              }
            } else {
              nodeLogger.warn(`Operation returned no data`);
            }
          } catch (error) {
            const imapErrorsList = errorCatcher.stopAndGetErrorsList();
            const internalImapErrorsMessage = imapErrorsList.toString();

            if (imapErrorsList.caughtEntries.length > 0) {
              nodeLogger.error(internalImapErrorsMessage);
            }

            if (error instanceof NodeError) {
              // don't include internal IMAP errors, because the error message is already composed by the handler
              throw error;
            }

            // seems to be unknown error, check IMAP internal errors and include them in the error message

            nodeLogger.error(`Caught error: ${JSON.stringify(error, serializeImapValue)}`);

            var errorMessage = error.responseText || error.message || 'Unknown error';

            nodeLogger.error(`Operation failed`);
            

            throw new NodeImapError(context.getNode(), errorMessage, imapErrorsList);
          } finally {
            errorCatcher.stopAndGetErrorsList();
          }
        } catch (error) {
          // check if continueOnFail is set
          if (context.continueOnFail()) {
            // don't throw error, return error data for the item
            resultItems.push({
              json: {
                error: error.message,
              },
              error: error,
              pairedItem: {
                item: itemIndex,
              },
            });
          } else {
            throw error;
          }
        }
      } 

      // close connection
      logoutAttempted = true;
      await client.logout();
      nodeLogger.info('IMAP connection closed');

      if (isAgentOutputEnabled(context)) {
        resultItems.splice(0, resultItems.length, ...wrapItemsForAgent(resultItems, handler));
      }

    } catch (error) {
      // close connection and rethrow error
      if (!logoutAttempted) {
        try {
          logoutAttempted = true;
          await client.logout();
          nodeLogger.info('IMAP connection closed after operation failure');
        } catch (logoutError) {
          client.close();
          nodeLogger.error(`Failed to log out after operation failure: ${logoutError.message}`);
        }
      } else {
        client.close();
      }
      nodeLogger.error(`Operation failed and the IMAP connection was closed. Error: ${error.message}`);
      throw error;
    }

  } catch (error) {
    // if debugging enabled, add debug output data instead of throwing error
    // an AI agent does not get the debug output, so it would take the failure for an empty result
    nodeLogger.error(`Node execution failed: ${error.message}`);
    if (!ImapNodeDebugUtils.ImapNodeDebugUtilsEnabled() || isToolNode(context.getNode())) {
      throw error;
    } else {
      // don't throw error, return debug output with error details
      caughtError = error;
    }
  }

  // add debug output data if enabled
  ImapNodeDebugUtils.AddNodeDebugOutputData(debugParameters, resultBranches, loggerWatcher, caughtError);

  return resultBranches;
}

