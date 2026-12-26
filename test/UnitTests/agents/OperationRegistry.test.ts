/**
 * Every operation declares what an AI agent needs to know about it and what it can do to a
 * mailbox. These tests keep the declarations complete, so that an operation added later cannot
 * reach agents without them.
 */
import { INodePropertyOptions } from 'n8n-workflow';
import { Imap } from '../../../nodes/Imap/Imap.node';
import { allResourceDefinitions } from '../../../nodes/Imap/operations/ResourcesList';
import { IResourceOperationDef, OperationEffect } from '../../../nodes/Imap/utils/CommonDefinitions';

const operations = allResourceDefinitions.flatMap((resource) =>
  resource.operationDefs.map((definition): [string, IResourceOperationDef] => [
    `${resource.resource.value}.${definition.operation.value}`,
    definition,
  ]),
);
const EFFECTS: OperationEffect[] = ['read', 'write', 'destructive'];

/** Settings that limit what an AI model can do. Only the workflow author may set them. */
const AUTHOR_ONLY_PARAMETERS = ['resource', 'operation', 'uidInputMode', 'maxEmailsPerCall', 'maxTextLength', 'output', 'wrapOutputForAgent'];

const hasParameter = (definition: IResourceOperationDef, name: string) =>
  definition.parameters.some((parameter) => parameter.name === name);

describe('operation registry', () => {
  describe.each(operations)('%s', (_key, definition) => {
    it('describes itself to people and to AI models', () => {
      expect(definition.operation.name.trim()).not.toBe('');
      expect(definition.operation.action.trim()).not.toBe('');
      expect(definition.operation.description.trim()).not.toBe('');
      // the action becomes the default description of the AI tool: "<action> in IMAP"
      expect(definition.operation.action).toMatch(/^[A-Z][a-z]+ /);
      expect(definition.operation.action).not.toMatch(/\.$/);
    });

    it('declares what it does to the mailbox', () => {
      expect(EFFECTS).toContain(definition.effect);
    });

    it('checks Email UID with the shared code when it changes emails', () => {
      if (definition.effect !== 'read' && hasParameter(definition, 'emailUid')) {
        expect(hasParameter(definition, 'uidInputMode')).toBe(true);
        expect(hasParameter(definition, 'maxEmailsPerCall')).toBe(true);
      }
    });
  });

  it('gives every operation its own action, so that an AI model can tell the tools apart', () => {
    const actions = operations.map(([, definition]) => definition.operation.action);
    expect(new Set(actions).size).toBe(actions.length);
  });

  it('shows the action and the description of every operation in the node', () => {
    const operationProperties = new Imap().description.properties.filter((property) => property.name === 'operation');
    const options = operationProperties.flatMap((property) => property.options as INodePropertyOptions[]);
    expect(options).toHaveLength(operations.length);
    for (const option of options) {
      expect(option.action).toBeTruthy();
      expect(option.description).toBeTruthy();
    }
  });

  it('marks the operations that return text written by email senders', () => {
    const marked = operations.filter(([, definition]) => definition.returnsEmailContent).map(([key]) => key).sort();
    expect(marked).toEqual(['email.downloadAttachment', 'email.downloadEml', 'email.getEmail', 'email.getEmailsList']);
    for (const [, definition] of operations) {
      if (definition.returnsEmailContent) {
        expect(definition.effect).toBe('read');
      }
    }
  });

  it('classifies the operations as documented', () => {
    const byEffect = (effect: OperationEffect) =>
      operations.filter(([, definition]) => definition.effect === effect).map(([key]) => key).sort();
    expect(byEffect('destructive')).toEqual(['email.deleteEmail']);
    expect(byEffect('write')).toEqual([
      'email.appendEmail',
      'email.copyEmail',
      'email.createDraft',
      'email.moveEmail',
      'email.setEmailFlags',
      'mailbox.createMailbox',
      'mailbox.renameMailbox',
    ]);
    expect(byEffect('read')).toEqual([
      'email.downloadAttachment',
      'email.downloadEml',
      'email.getEmail',
      'email.getEmailsList',
      'mailbox.getMailboxQuota',
      'mailbox.getMailboxStatus',
      'mailbox.loadMailboxList',
    ]);
  });

  it('keeps the settings that limit an AI model out of its reach', () => {
    const properties = new Imap().description.properties;
    for (const name of AUTHOR_ONLY_PARAMETERS) {
      const definitions = properties.filter((property) => property.name === name);
      expect(definitions.length).toBeGreaterThan(0);
      for (const definition of definitions) {
        // n8n offers "Let the model define this parameter" only for parameters that accept expressions
        expect({ name, noDataExpression: definition.noDataExpression }).toEqual({ name, noDataExpression: true });
      }
    }
  });

  it('can be used as an AI tool', () => {
    const description = new Imap().description;
    expect(description.usableAsTool).toBe(true);
    // n8n adds its own Tool Description fields only when the node has no parameter of that name
    expect(description.properties.some((property) => property.name === 'toolDescription')).toBe(false);
  });
});
