import { IDataObject, IExecuteFunctions, INodeExecutionData, INodeOutputConfiguration, INodeProperties } from "n8n-workflow";
import { DebugLoggerWatcher } from "./DebugLoggerWatcher";

export interface ImapNodeDebugParameters {
  debugOutputFormats: string[];
  debugEnableDebugImapLogs: boolean;
}

/** The end of the log is what explains a failure. The complete log is in the log of n8n. */
export const MAX_LOG_LINES_IN_ERROR = 200;

export class ImapNodeDebugUtils {

  static ImapNodeDebugUtilsEnabled(): boolean {
    return process.env.N8N_NODES_DEBUG_ENABLED === 'true';
  }

  static GetDebugNodeProperties(): INodeProperties[] {
    if (!ImapNodeDebugUtils.ImapNodeDebugUtilsEnabled()) {
      return [];
    }

    return [
      // notice: debug options start
      {
        displayName: 'Following debug options are for development purposes only. You see them because N8N_NODES_DEBUG_ENABLED environment variable is set to true.',
        name: 'noticeDebugOptionsStart',
        type: 'notice',
        default: '',
      },

      // output formats
      {
        displayName: 'Output Formats',
        name: "debugOutputFormats",
        type: "multiOptions",
        placeholder: "Add Debug Output",
        hint: "Select what debug information to output",
        default: ["logAsText", "logAsJson"],
        options: [
          {
            name: 'Log as Text',
            value: "logAsText",
          },
          {
            name: "Log as JSON",
            value: "logAsJson",
          },
        ],
      },
      // IMAP debug logs
      {
        displayName: 'Enable Debug IMAP Logs',
        name: 'debugEnableDebugImapLogs',
        type: 'boolean',
        default: true,
        description: 'Whether to enable debug logging for IMAP library (imapflow)',
      },
      // notice: debug options end
      {
        displayName: 'End of debug options',
        name: 'noticeDebugOptionsEnd',
        type: 'notice',
        default: '',
      },
    ];
  }

  static GetDebugNodeOutputProperties(): INodeOutputConfiguration[] {
    if (!ImapNodeDebugUtils.ImapNodeDebugUtilsEnabled()) {
      return [];
    }

    return [
      {        
        displayName: 'Debug Output',
        type: 'main',
      },
    ];
  }

  static GetDebugSettingsFromNode(node: IExecuteFunctions): ImapNodeDebugParameters {
    if (!ImapNodeDebugUtils.ImapNodeDebugUtilsEnabled()) {
      return {
        debugOutputFormats: [],
        debugEnableDebugImapLogs: false,
      };
    }

    const FIRST_ITEM_INDEX = 0;
    const debugOutputFormats = node.getNodeParameter('debugOutputFormats', FIRST_ITEM_INDEX, []) as string[];
    const debugEnableDebugImapLogs = node.getNodeParameter('debugEnableDebugImapLogs', FIRST_ITEM_INDEX, false) as boolean;
    return {
      debugOutputFormats,
      debugEnableDebugImapLogs,
    };
  }

  static AddNodeDebugOutputData(
    parameters?: ImapNodeDebugParameters, 
    outputBranches?: INodeExecutionData[][], 
    loggerWatcher?: DebugLoggerWatcher,
  ): void {
    if (!ImapNodeDebugUtils.ImapNodeDebugUtilsEnabled()) {
      return;
    }

    if (!parameters || !outputBranches) {
      return;
    }

    let debugBranchData: INodeExecutionData[] = [];
    let debugJson: any = {};
    let debugInfo: INodeExecutionData = {
      json: debugJson,
    };

    debugBranchData.push(debugInfo);
    outputBranches.push(debugBranchData);

    if (parameters.debugOutputFormats.includes('logAsText')) {      
      debugJson['logAsText'] = loggerWatcher?.getLogEntriesAsText() || 'Error: loggerWatcher is undefined';
    }
    if (parameters.debugOutputFormats.includes('logAsJson')) {
      debugJson['logAsJson'] = loggerWatcher?.getLogEntriesAsArray() || 'Error: loggerWatcher is undefined';
    }
  }

  /**
   * Adds the collected log to an error that ends the node.
   *
   * A node that fails has no output, so the log cannot take the Debug Output branch. n8n shows
   * `context.data` in the details of the error and saves it with the execution. An AI agent gets
   * the message of the error only.
   */
  static AttachLogToError(
    error: Error & { context?: IDataObject },
    parameters?: ImapNodeDebugParameters,
    loggerWatcher?: DebugLoggerWatcher,
  ): void {
    if (!ImapNodeDebugUtils.ImapNodeDebugUtilsEnabled() || !loggerWatcher || !parameters?.debugOutputFormats.length) {
      return;
    }

    const lines = loggerWatcher.getLogEntriesAsText().split('\n');
    const leftOut = lines.length - MAX_LOG_LINES_IN_ERROR;
    if (leftOut > 0) {
      lines.splice(0, leftOut, `[${leftOut} earlier lines left out]`);
    }
    error.context = { ...error.context, data: lines.join('\n') };
  }

}

