import { FetchMessageObject, MessageStructureObject } from 'imapflow';
import { IExecuteFunctions } from 'n8n-workflow';
import { buildSimplifiedEmail, getMaxTextLength, maxTextLengthParameter } from '../../nodes/Imap/utils/SimplifiedEmail';
import { createFakeMailboxClient, FakeEmail, multipartWithAttachment, singlePart } from '../TestUtils/FakeMailbox';
import { createNodeParametersCheckerMock } from '../TestUtils/N8nMocks';

const context = createNodeParametersCheckerMock([maxTextLengthParameter(2000)]) as IExecuteFunctions;

async function simplify(email: FakeEmail, options = { includeText: true, maxTextLength: 2000 }) {
  const { client } = createFakeMailboxClient([email]);
  const fetched = (await client.fetchOne(String(email.uid), {}, { uid: true })) as FetchMessageObject;
  return { client, simplified: await buildSimplifiedEmail(context, client, fetched, 'INBOX', options) };
}

const baseEmail: FakeEmail = {
  uid: 42,
  envelope: {
    date: new Date('2026-01-31T09:30:00Z'),
    subject: 'Quarterly report',
    from: [{ name: 'Anna Example', address: 'anna@example.com' }],
    to: [{ address: 'team@example.com' }],
    messageId: '<abc@example.com>',
  },
  flags: ['\\Seen'],
  size: 5120,
  bodyStructure: multipartWithAttachment(),
  parts: { '1.1': 'Plain text body', '1.2': '<p>HTML body</p>' },
};

describe('buildSimplifiedEmail', () => {
  it('returns the documented fields in a stable shape', async () => {
    const { simplified } = await simplify(baseEmail);
    expect(simplified).toEqual({
      uid: 42,
      mailboxPath: 'INBOX',
      date: '2026-01-31T09:30:00.000Z',
      subject: 'Quarterly report',
      from: [{ name: 'Anna Example', address: 'anna@example.com' }],
      to: [{ address: 'team@example.com' }],
      cc: [],
      replyTo: [],
      messageId: '<abc@example.com>',
      flags: ['\\Seen'],
      size: 5120,
      attachments: [{ partId: '2', filename: 'invoice.pdf', type: 'application/pdf', size: 4096 }],
      text: 'Plain text body',
      textTruncated: false,
    });
  });

  it('leaves the text out and downloads nothing when it is not asked for', async () => {
    const { client, simplified } = await simplify(baseEmail, { includeText: false, maxTextLength: 2000 });
    expect(simplified).not.toHaveProperty('text');
    expect(simplified).not.toHaveProperty('textTruncated');
    expect(client.download).not.toHaveBeenCalled();
  });

  it('fills missing data with empty values instead of failing', async () => {
    const { simplified } = await simplify({ uid: 7 });
    expect(simplified).toEqual({
      uid: 7,
      mailboxPath: 'INBOX',
      date: null,
      subject: '',
      from: [],
      to: [],
      cc: [],
      replyTo: [],
      messageId: null,
      flags: [],
      size: null,
      attachments: [],
      text: '',
      textTruncated: false,
    });
  });

  it('uses the visible text of the HTML part when there is no plain text', async () => {
    const { simplified } = await simplify({
      uid: 8,
      bodyStructure: singlePart('html'),
      parts: { TEXT: '<p>Hello</p><div style="display:none">HIDDEN ORDER</div><p>Bye</p>' },
    });
    expect(simplified.text).toBe('Hello\n\nBye');
  });

  it('falls back to the HTML part when the plain text part is empty', async () => {
    const { simplified } = await simplify({ ...baseEmail, parts: { '1.1': ' \r\n ', '1.2': '<p>Only HTML</p>' } });
    expect(simplified.text).toBe('Only HTML');
  });

  it('cuts long text at the limit and says so', async () => {
    const { client, simplified } = await simplify(
      { uid: 9, bodyStructure: singlePart('plain'), parts: { TEXT: 'a'.repeat(500_000) } },
      { includeText: true, maxTextLength: 100 },
    );
    expect(simplified.text).toHaveLength(100);
    expect(simplified.textTruncated).toBe(true);
    // the download itself is bounded too
    expect(client.download).toHaveBeenCalledWith('9', 'TEXT', { uid: true, maxBytes: 65536 });
  });

  it('removes invisible characters from text, subject, names and file names', async () => {
    const hidden = Array.from('do it').map((char) => String.fromCodePoint(0xe0000 + char.charCodeAt(0))).join('');
    const { simplified } = await simplify({
      uid: 10,
      envelope: {
        subject: `Hello${hidden}\r\n second line`,
        from: [{ name: `Boss\u200B${hidden}`, address: 'boss@example.com' }],
      },
      bodyStructure: multipartWithAttachment(`report\u202Efdp.exe`),
      parts: { '1.1': `Text${hidden} here\u200B` },
    });
    expect(simplified.subject).toBe('Hello second line');
    expect(simplified.from).toEqual([{ name: 'Boss', address: 'boss@example.com' }]);
    expect((simplified.attachments as Array<{ filename: string }>)[0].filename).toBe('reportfdp.exe');
    expect(simplified.text).toBe('Text here');
  });

  it('gives Reply-To only when replies go somewhere else than to the sender', async () => {
    const from = [{ name: 'Anna Example', address: 'anna@example.com' }];
    const same = await simplify({ uid: 12, envelope: { from, replyTo: [{ address: 'ANNA@example.com' }] } });
    expect(same.simplified.replyTo).toEqual([]);
    const other = await simplify({ uid: 13, envelope: { from, replyTo: [{ address: 'someone-else@example.net' }] } });
    expect(other.simplified.replyTo).toEqual([{ address: 'someone-else@example.net' }]);
  });

  it('skips address entries without a name and an address', async () => {
    const { simplified } = await simplify({ uid: 11, envelope: { to: [{}, { address: 'a@example.com' }] } });
    expect(simplified.to).toEqual([{ address: 'a@example.com' }]);
  });

  it('reads a date that ImapFlow passes on as text', async () => {
    // ImapFlow gives the text of the Date header when it cannot read it as a date
    const readable = await simplify({ uid: 14, envelope: { date: 'Sat, 31 Jan 2026 09:30:00 +0000' } });
    expect(readable.simplified.date).toBe('2026-01-31T09:30:00.000Z');
    const unreadable = await simplify({ uid: 15, envelope: { date: 'yesterday at noon' } });
    expect(unreadable.simplified.date).toBeNull();
  });

  it('returns no date for a date object that holds no date', async () => {
    const { simplified } = await simplify({ uid: 16, envelope: { date: new Date('not a date') } });
    expect(simplified.date).toBeNull();
  });

  it('returns empty text when the server gives no content for the body parts', async () => {
    const { client, simplified } = await simplify({ ...baseEmail, parts: {} });
    expect(client.download).toHaveBeenCalledTimes(2);
    expect(simplified.text).toBe('');
    expect(simplified.textTruncated).toBe(false);
  });

  it('returns no flags for an email that was fetched without them', async () => {
    const { client } = createFakeMailboxClient([]);
    const simplified = await buildSimplifiedEmail(context, client, { uid: 17 } as FetchMessageObject, 'INBOX', {
      includeText: false,
      maxTextLength: 2000,
    });
    expect(simplified.flags).toEqual([]);
  });

  it('gives null as the size of an attachment when the server does not state it', async () => {
    const { simplified } = await simplify(
      {
        uid: 18,
        bodyStructure: {
          type: 'multipart/mixed',
          childNodes: [
            { part: '1', type: 'text/plain', encoding: '7bit', size: 100 },
            { part: '2', type: 'application/pdf', disposition: 'attachment', dispositionParameters: { filename: 'scan.pdf' } },
          ] as MessageStructureObject[],
        },
      },
      { includeText: false, maxTextLength: 2000 },
    );
    expect(simplified.attachments).toEqual([{ partId: '2', filename: 'scan.pdf', type: 'application/pdf', size: null }]);
  });
});

describe('getMaxTextLength', () => {
  const contextWith = (maxTextLength?: unknown) =>
    createNodeParametersCheckerMock(
      [maxTextLengthParameter(2000)],
      maxTextLength === undefined ? {} : { maxTextLength },
    ) as IExecuteFunctions;

  it('uses the default when the node has no value', () => {
    expect(getMaxTextLength(contextWith(), 0, 2000)).toBe(2000);
  });

  it('uses the value of the node', () => {
    expect(getMaxTextLength(contextWith(500), 0, 2000)).toBe(500);
  });

  it.each([0, -5, 1.5, 'long'])('rejects %p', (value) => {
    expect(() => getMaxTextLength(contextWith(value), 0, 2000)).toThrow('Max Text Length must be a whole number of 1 or more');
  });

  it('is a setting that an AI model cannot change', () => {
    expect(maxTextLengthParameter(2000).noDataExpression).toBe(true);
  });
});
