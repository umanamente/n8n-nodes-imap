import { IExecuteFunctions, INode } from 'n8n-workflow';
import { getEmailOperation } from '../../../../nodes/Imap/operations/email/functions/EmailGet';
import { createFakeMailboxClient, FakeEmail, multipartWithAttachment } from '../../../TestUtils/FakeMailbox';
import { createNodeParametersCheckerMock } from '../../../TestUtils/N8nMocks';

const email: FakeEmail = {
  uid: 42,
  envelope: { subject: 'Hello', from: [{ address: 'anna@example.com' }], date: new Date('2026-01-31T09:30:00Z') },
  flags: [],
  size: 1000,
  bodyStructure: multipartWithAttachment(),
  parts: { '1.1': 'x'.repeat(30_000), '1.2': '<p>html</p>' },
};

function run(values: Record<string, unknown>, node: Partial<INode> = { typeVersion: 1.1 }) {
  const mailbox = createFakeMailboxClient([email]);
  const context = createNodeParametersCheckerMock(
    getEmailOperation.parameters,
    { mailboxPath: { value: 'INBOX' }, ...values },
    false,
    node,
  ) as IExecuteFunctions;
  return { mailbox, result: getEmailOperation.executeImapAction(context, context.logger, 0, mailbox.client) };
}

describe('Email → Get', () => {
  it('is a read operation that returns email content', () => {
    expect(getEmailOperation.effect).toBe('read');
    expect(getEmailOperation.returnsEmailContent).toBe(true);
  });

  it('returns one simplified email with its text', async () => {
    const { mailbox, result } = run({ emailUid: '42' });
    const items = await result;
    expect(items).toHaveLength(1);
    expect(items![0].json).toMatchObject({
      uid: 42,
      mailboxPath: 'INBOX',
      subject: 'Hello',
      attachments: [{ partId: '2', filename: 'invoice.pdf', type: 'application/pdf', size: 4096 }],
      textTruncated: true,
    });
    // the default limit of this operation
    expect(items![0].json.text).toHaveLength(20_000);
    expect(mailbox.client.mailboxOpen).toHaveBeenCalledWith('INBOX', { readOnly: true });
  });

  it('uses the text limit that the workflow author set', async () => {
    const items = await run({ emailUid: '42', maxTextLength: 50 }).result;
    expect(items![0].json.text).toHaveLength(50);
  });

  it.each([{}, { typeVersion: 1 }, { typeVersion: 1.1 }])('works the same on node %p', async (node) => {
    const items = await run({ emailUid: 42 }, node).result;
    expect(items![0].json.uid).toBe(42);
  });

  it('fails with a helpful message when the email does not exist', async () => {
    await expect(run({ emailUid: '99' }).result).rejects.toThrow('No email with UID 99 was found in mailbox "INBOX".');
  });

  it.each(['1:*', '42,43', '*', 'abc', ''])('accepts only the UID of one email, not "%s"', async (emailUid) => {
    const { mailbox, result } = run({ emailUid });
    await expect(result).rejects.toThrow(/Use the UID of one email, for example 4217\./);
    expect(mailbox.client.fetchOne).not.toHaveBeenCalled();
  });
});
