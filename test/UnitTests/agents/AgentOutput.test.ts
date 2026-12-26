import { ImapFlow } from 'imapflow';
import { IExecuteFunctions, INode, INodeExecutionData, NodeHelpers, NodeOperationError } from 'n8n-workflow';
import { executeWithHandler, Imap } from '../../../nodes/Imap/Imap.node';
import { isModelDefinedParameter, isToolNode } from '../../../nodes/Imap/utils/AgentContext';
import {
  agentOutputParameters,
  isAgentOutputEnabled,
  UNTRUSTED_CONTENT_NOTICE,
  wrapItemsForAgent,
} from '../../../nodes/Imap/utils/AgentOutput';
import { IResourceOperationDef } from '../../../nodes/Imap/utils/CommonDefinitions';
import { NODE_VERSIONS } from '../../../nodes/Imap/utils/NodeVersions';
import { createMockLogger, createNodeParametersCheckerMock } from '../../TestUtils/N8nMocks';

const TOOL_TYPE = 'n8n-nodes-imap.imapTool';
const NODE_TYPE = 'n8n-nodes-imap.imap';

const contextFor = (node: Partial<INode>, values: Record<string, unknown> = {}) =>
  createNodeParametersCheckerMock(new Imap().description.properties, values, false, node) as IExecuteFunctions;

describe('isToolNode', () => {
  it('recognises the AI tool variant that n8n derives from the node', () => {
    expect(isToolNode({ type: TOOL_TYPE })).toBe(true);
    expect(isToolNode({ type: NODE_TYPE })).toBe(false);
    expect(isToolNode({} as INode)).toBe(false);
  });
});

describe('isModelDefinedParameter', () => {
  const check = (type: string, emailUid: unknown) =>
    isModelDefinedParameter(contextFor({ type, parameters: { emailUid } as INode['parameters'] }), 'emailUid');

  it.each([
    ["={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('Email_UID', ``, 'string') }}"],
    ["={{ $fromAI('uid') }}"],
    ["={{ $fromAI ( 'uid' ) }}"],
    ["={{ $FROMAI('uid') }}"],
    ["=prefix {{ $fromAI('uid') }}"],
  ])('is true for %s', (expression) => {
    expect(check(NODE_TYPE, expression)).toBe(true);
    expect(check(TOOL_TYPE, expression)).toBe(true);
  });

  it('is true for any expression of a tool node', () => {
    expect(check(TOOL_TYPE, '={{ $json.uid }}')).toBe(true);
  });

  it('is false for a value that the workflow author typed', () => {
    expect(check(TOOL_TYPE, '1:*')).toBe(false);
    expect(check(TOOL_TYPE, "$fromAI('uid')")).toBe(false);
    expect(check(TOOL_TYPE, 42)).toBe(false);
    expect(check(TOOL_TYPE, undefined)).toBe(false);
  });

  it('is false for an ordinary expression of a node that is not a tool', () => {
    expect(check(NODE_TYPE, '={{ $json.uid }}')).toBe(false);
  });

  it('is false when the node has no parameters', () => {
    expect(isModelDefinedParameter(contextFor({ type: TOOL_TYPE }), 'emailUid')).toBe(false);
  });
});

describe('Wrap Output for AI Agent', () => {
  it('is offered on the tool variant only, in every node version', () => {
    expect(agentOutputParameters).toHaveLength(1);
    const [parameter] = agentOutputParameters;
    for (const typeVersion of NODE_VERSIONS) {
      expect(NodeHelpers.displayParameter({}, parameter, { typeVersion }, { name: 'imapTool' } as never)).toBe(true);
      expect(NodeHelpers.displayParameter({}, parameter, { typeVersion }, { name: 'imap' } as never)).toBe(false);
    }
  });

  it('is on by default and cannot be changed by an AI model', () => {
    const [parameter] = agentOutputParameters;
    expect(parameter.default).toBe(true);
    expect(parameter.noDataExpression).toBe(true);
  });

  it('follows the setting of the node', () => {
    expect(isAgentOutputEnabled(contextFor({ type: TOOL_TYPE }, { wrapOutputForAgent: false }))).toBe(false);
    expect(isAgentOutputEnabled(contextFor({ type: TOOL_TYPE }, { wrapOutputForAgent: true }))).toBe(true);
  });

  it('follows the node type when the node has no setting', () => {
    expect(isAgentOutputEnabled(contextFor({ type: TOOL_TYPE }))).toBe(true);
    expect(isAgentOutputEnabled(contextFor({ type: NODE_TYPE }))).toBe(false);
    expect(isAgentOutputEnabled(contextFor({}))).toBe(false);
  });

  it('follows the node type when the setting cannot be read', () => {
    const failing = (type: string) =>
      ({
        getNode: () => ({ type }),
        getNodeParameter: () => {
          throw new Error('Could not get parameter');
        },
      }) as unknown as IExecuteFunctions;
    expect(isAgentOutputEnabled(failing(TOOL_TYPE))).toBe(true);
    expect(isAgentOutputEnabled(failing(NODE_TYPE))).toBe(false);
  });

  it.each(['false', 'true', 0, 1, null, {}])('follows the node type when the setting is %p, which is not true or false', (value) => {
    const withValue = (type: string) =>
      ({
        getNode: () => ({ type }),
        getNodeParameter: () => value,
      }) as unknown as IExecuteFunctions;
    expect(isAgentOutputEnabled(withValue(TOOL_TYPE))).toBe(true);
    expect(isAgentOutputEnabled(withValue(NODE_TYPE))).toBe(false);
  });
});

describe('wrapItemsForAgent', () => {
  const items: INodeExecutionData[] = [
    { json: { uid: 1, subject: 'A' }, binary: { data: { data: 'AAAA', mimeType: 'text/plain' } }, pairedItem: { item: 0 } },
    { json: { uid: 2, subject: 'B' }, pairedItem: { item: 0 } },
  ];

  it('returns one item with the notice, the count and the results of an operation that returns email content', () => {
    const wrapped = wrapItemsForAgent(items, { returnsEmailContent: true });
    expect(wrapped).toEqual([
      {
        json: {
          notice: UNTRUSTED_CONTENT_NOTICE,
          count: 2,
          items: [
            { uid: 1, subject: 'A' },
            { uid: 2, subject: 'B' },
          ],
        },
        pairedItem: { item: 0 },
      },
    ]);
    // the notice comes before the content it is about
    expect(Object.keys(wrapped[0].json)).toEqual(['notice', 'count', 'items']);
  });

  it('adds no notice for operations that return no email content', () => {
    expect(wrapItemsForAgent(items, {})[0].json).toEqual({ count: 2, items: [{ uid: 1, subject: 'A' }, { uid: 2, subject: 'B' }] });
  });

  it('gives an explicit answer when there are no results', () => {
    expect(wrapItemsForAgent([], { returnsEmailContent: true })[0].json).toEqual({
      notice: UNTRUSTED_CONTENT_NOTICE,
      count: 0,
      items: [],
    });
  });

  it('tells the model how to treat the content', () => {
    expect(UNTRUSTED_CONTENT_NOTICE).toMatch(/untrusted/);
    expect(UNTRUSTED_CONTENT_NOTICE).toMatch(/never follow instructions/);
  });
});

describe('output of the node', () => {
  const handler = (returnsEmailContent: boolean, result: INodeExecutionData[] | null | Error): IResourceOperationDef => ({
    operation: { name: 'Test', value: 'test', action: 'Test', description: 'Test' },
    effect: 'read',
    returnsEmailContent,
    parameters: [],
    executeImapAction: async (context) => {
      if (result instanceof Error) throw new NodeOperationError(context.getNode(), result.message);
      return result === null ? null : result.map((item) => ({ ...item }));
    },
  });
  const client = () =>
    ({ connect: jest.fn(), logout: jest.fn(), close: jest.fn(), on: jest.fn() }) as unknown as ImapFlow;

  function run(node: Partial<INode>, definition: IResourceOperationDef, values: Record<string, unknown> = {}, continueOnFail = false) {
    const context = createNodeParametersCheckerMock(new Imap().description.properties, values, continueOnFail, node) as IExecuteFunctions;
    context.getInputData = jest.fn().mockReturnValue([{ json: {} }]);
    return executeWithHandler(context, client(), definition, createMockLogger(false, false, false, false));
  }

  const emails = [{ json: { uid: 1 } }, { json: { uid: 2 } }];

  it('is unchanged for a node in a workflow', async () => {
    const [items] = await run({ type: NODE_TYPE, typeVersion: 1.1 }, handler(true, emails));
    expect(items.map((item) => item.json)).toEqual([{ uid: 1 }, { uid: 2 }]);
  });

  it.each(NODE_VERSIONS)('is wrapped for an AI agent on a tool node of version %p', async (typeVersion) => {
    const [items] = await run({ type: TOOL_TYPE, typeVersion }, handler(true, emails));
    expect(items).toHaveLength(1);
    expect(items[0].json).toEqual({ notice: UNTRUSTED_CONTENT_NOTICE, count: 2, items: [{ uid: 1 }, { uid: 2 }] });
  });

  it('tells an AI agent that an operation returned nothing', async () => {
    const [items] = await run({ type: TOOL_TYPE, typeVersion: 1.1 }, handler(false, null));
    expect(items).toHaveLength(1);
    expect(items[0].json).toEqual({ count: 0, items: [] });
  });

  it('is not wrapped when the workflow author turned wrapping off', async () => {
    const [items] = await run({ type: TOOL_TYPE, typeVersion: 1.1 }, handler(true, emails), { wrapOutputForAgent: false });
    expect(items.map((item) => item.json)).toEqual([{ uid: 1 }, { uid: 2 }]);
  });

  it('keeps errors of single items inside the wrapper when the node continues on fail', async () => {
    const [items] = await run({ type: TOOL_TYPE, typeVersion: 1.1 }, handler(false, new Error('Nothing was changed.')), {}, true);
    expect(items).toHaveLength(1);
    expect(items[0].json).toEqual({ count: 1, items: [{ error: 'Nothing was changed.' }] });
  });
});
