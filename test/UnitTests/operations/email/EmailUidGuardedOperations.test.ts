/**
 * Operations that change emails chosen by Email UID share one way of selecting them
 * (`selectEmails()`, tested in EmailUidSelection.test.ts). These tests check that each of the
 * operations uses it: nothing is changed when the selection is refused, the server is told the
 * exact emails that exist, and the result reports them.
 */
import { IExecuteFunctions, INode } from 'n8n-workflow';
import { copyEmailOperation } from '../../../../nodes/Imap/operations/email/functions/EmailCopy';
import { deleteEmailOperation } from '../../../../nodes/Imap/operations/email/functions/EmailDelete';
import { moveEmailOperation } from '../../../../nodes/Imap/operations/email/functions/EmailMove';
import { setEmailFlagsOperation } from '../../../../nodes/Imap/operations/email/functions/EmailSetFlags';
import { IResourceOperationDef } from '../../../../nodes/Imap/utils/CommonDefinitions';
import { createFakeMailboxClient } from '../../../TestUtils/FakeMailbox';
import { createNodeParametersCheckerMock } from '../../../TestUtils/N8nMocks';

type ClientMethod = 'messageDelete' | 'messageMove' | 'messageCopy' | 'messageFlagsAdd';

const cases: Array<[string, IResourceOperationDef, Record<string, unknown>, ClientMethod]> = [
  ['Delete', deleteEmailOperation, { mailboxPath: { value: 'INBOX' } }, 'messageDelete'],
  ['Move', moveEmailOperation, { sourceMailbox: { value: 'INBOX' }, destinationMailbox: { value: 'Archive' } }, 'messageMove'],
  ['Copy', copyEmailOperation, { sourceMailbox: { value: 'INBOX' }, destinationMailbox: { value: 'Archive' } }, 'messageCopy'],
  ['Set Flags', setEmailFlagsOperation, { mailboxPath: { value: 'INBOX' }, flags: { '\\Seen': true } }, 'messageFlagsAdd'],
];

describe.each(cases)('Email → %s', (_name, operation, values, method) => {
  function run(emailUid: string, node: Partial<INode>, extraValues: Record<string, unknown> = {}) {
    const mailbox = createFakeMailboxClient([7, 8, 9, 20]);
    const context = createNodeParametersCheckerMock(
      operation.parameters,
      { ...values, emailUid, ...extraValues },
      false,
      node,
    ) as IExecuteFunctions;
    return { mailbox, result: operation.executeImapAction(context, context.logger, 0, mailbox.client) };
  }
  const calledRange = (mailbox: ReturnType<typeof run>['mailbox']) => (mailbox.client[method] as jest.Mock).mock.calls[0]?.[0];

  it('changes emails, so it is not classified as a read operation', () => {
    expect(operation.effect).not.toBe('read');
  });

  it('on a version 1 node passes Email UID to the server unchanged and adds nothing to the result', async () => {
    const { mailbox, result } = run('7:9', {});
    const items = await result;
    expect(calledRange(mailbox)).toBe('7:9');
    expect(mailbox.client.search).not.toHaveBeenCalled();
    expect(items![0].json).not.toHaveProperty('uids');
    expect(items![0].json).not.toHaveProperty('notFound');
  });

  it('on a version 1.1 node works on the emails that exist and reports them', async () => {
    const { mailbox, result } = run('9,7,8,99', { typeVersion: 1.1 });
    const items = await result;
    expect(calledRange(mailbox)).toBe('7:9');
    expect(items).toHaveLength(1);
    expect(items![0].json).toMatchObject({ uids: [7, 8, 9], notFound: [99] });
  });

  it.each(['1:*', '*', '7:9'])('on a version 1.1 node refuses the range "%s" and changes nothing', async (emailUid) => {
    const { mailbox, result } = run(emailUid, { typeVersion: 1.1 });
    await expect(result).rejects.toThrow(/contains a range.*Nothing was changed\./);
    expect(mailbox.client[method]).not.toHaveBeenCalled();
    expect(mailbox.uids).toEqual([7, 8, 9, 20]);
  });

  it('on a version 1.1 node fails when no email exists, instead of reporting success', async () => {
    const { mailbox, result } = run('99', { typeVersion: 1.1 });
    await expect(result).rejects.toThrow('No email with UID 99 was found in mailbox "INBOX". Nothing was changed.');
    expect(mailbox.client[method]).not.toHaveBeenCalled();
  });

  it('on a version 1.1 node enforces the limit of the workflow author', async () => {
    const { mailbox, result } = run('7,8,9', { typeVersion: 1.1 }, { maxEmailsPerCall: 2 });
    await expect(result).rejects.toThrow('Email UID selects 3 emails, more than the limit of 2 per call. Nothing was changed.');
    expect(mailbox.client[method]).not.toHaveBeenCalled();
  });

  it('on a version 1.1 node accepts ranges when the workflow author allows them', async () => {
    const { mailbox, result } = run('8:*', { typeVersion: 1.1 }, { uidInputMode: 'uidRanges' });
    const items = await result;
    expect(calledRange(mailbox)).toBe('8:9,20');
    expect(items![0].json).toMatchObject({ uids: [8, 9, 20], notFound: [] });
  });

  it('declares the limits as settings that an AI model cannot change', () => {
    const byName = (name: string) => operation.parameters.filter((parameter) => parameter.name === name);
    expect(byName('uidInputMode').length).toBeGreaterThan(0);
    expect(byName('maxEmailsPerCall').length).toBeGreaterThan(0);
    for (const parameter of [...byName('uidInputMode'), ...byName('maxEmailsPerCall')]) {
      expect(parameter.noDataExpression).toBe(true);
    }
  });
});
