import { IExecuteFunctions, INode } from 'n8n-workflow';
import { getEmailsListOperation } from '../../../../nodes/Imap/operations/email/functions/EmailGetList';
import { createFakeMailboxClient, FakeEmail, singlePart } from '../../../TestUtils/FakeMailbox';
import { createNodeParametersCheckerMock } from '../../../TestUtils/N8nMocks';

const emails: FakeEmail[] = [1, 2, 3, 4, 5].map((uid) => ({
  uid,
  envelope: { subject: `Email ${uid}`, from: [{ address: 'anna@example.com' }], date: new Date('2026-01-31T09:30:00Z') },
  flags: ['\\Seen'],
  size: 100,
  bodyStructure: singlePart('plain'),
  parts: { TEXT: `Text of email ${uid}. `.repeat(200) },
}));

function run(values: Record<string, unknown>, node: Partial<INode>) {
  const mailbox = createFakeMailboxClient(emails);
  const context = createNodeParametersCheckerMock(
    getEmailsListOperation.parameters,
    { mailboxPath: { value: 'INBOX' }, emailDateRange: {}, emailFlags: {}, emailSearchFilters: {}, limit: 2, ...values },
    false,
    node,
  ) as IExecuteFunctions;
  return { mailbox, result: getEmailsListOperation.executeImapAction(context, context.logger, 0, mailbox.client) };
}

const uidsOf = async (result: ReturnType<typeof run>['result']) => (await result)!.map((item) => item.json.uid);

describe('Email → Get Many, output and order', () => {
  describe('node of version 1', () => {
    it.each([{}, { typeVersion: 1 }])('returns the raw output and the oldest emails, as before (%p)', async (node) => {
      const { mailbox, result } = run({ includeParts: [] }, node);
      const items = await result;
      expect(items!.map((item) => item.json.uid)).toEqual([1, 2]);
      // raw output: the envelope as the server returned it
      expect(items![0].json).toHaveProperty('envelope');
      expect(items![0].json).not.toHaveProperty('subject');
      expect(mailbox.client.fetch).toHaveBeenCalledWith([1, 2], { uid: true, envelope: true }, { uid: true });
    });
  });

  describe('node of version 1.1', () => {
    const node = { typeVersion: 1.1 };

    it('returns the newest emails in the simplified form by default', async () => {
      const { mailbox, result } = run({}, node);
      const items = await result;
      expect(items!.map((item) => item.json.uid)).toEqual([5, 4]);
      expect(Object.keys(items![0].json)).toEqual([
        'uid', 'mailboxPath', 'date', 'subject', 'from', 'to', 'cc', 'replyTo', 'messageId', 'flags', 'size', 'attachments',
      ]);
      expect(items![0].json.subject).toBe('Email 5');
      // no text by default: one fetch for all emails and no download per email
      expect(mailbox.client.download).not.toHaveBeenCalled();
    });

    it('stays small: an email without text takes a few hundred characters', async () => {
      const items = await run({ limit: 5 }, node).result;
      expect(JSON.stringify(items!.map((item) => item.json)).length).toBeLessThan(5 * 400);
    });

    it('adds text that is cut at the default limit of 2000 characters', async () => {
      const items = await run({ includeText: true }, node).result;
      expect(items![0].json.text).toHaveLength(2000);
      expect(items![0].json.textTruncated).toBe(true);
    });

    it('uses the text limit that the workflow author set', async () => {
      const items = await run({ includeText: true, maxTextLength: 10 }, node).result;
      expect(items![0].json.text).toBe('Text of em');
    });

    it('returns the oldest emails when the author chooses that order', async () => {
      await expect(uidsOf(run({ emailOrder: 'oldestFirst' }, node).result)).resolves.toEqual([1, 2]);
    });

    it('returns the raw output when the author chooses it', async () => {
      const items = await run({ output: 'raw', includeParts: ['flags'] }, node).result;
      expect(items!.map((item) => item.json.uid)).toEqual([5, 4]);
      expect(items![0].json).toHaveProperty('envelope');
      expect(items![0].json).toHaveProperty('flags');
    });

    it('returns no items when nothing matches', async () => {
      const { mailbox, result } = run({}, node);
      (mailbox.client.search as jest.Mock).mockResolvedValue([]);
      await expect(result).resolves.toEqual([]);
    });
  });
});
