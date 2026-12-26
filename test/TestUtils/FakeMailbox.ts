/**
 * A minimal stand-in for an open mailbox on an IMAP server, for tests of the code that selects
 * emails by UID. It answers `UID SEARCH UID <set>` like a server does, including the rule that
 * `*` means the highest UID of the mailbox.
 */
import { ImapFlow, MessageEnvelopeObject, MessageStructureObject } from 'imapflow';
import { Readable } from 'stream';

/** An email of the fake mailbox, in the form that ImapFlow returns it. */
export interface FakeEmail {
  uid: number;
  envelope?: Partial<MessageEnvelopeObject>;
  flags?: string[];
  size?: number;
  bodyStructure?: Partial<MessageStructureObject>;
  /** Decoded content of the body parts by part ID. */
  parts?: Record<string, string>;
}

/** Body structure of an email with a single text part. */
export function singlePart(subtype: 'plain' | 'html'): Partial<MessageStructureObject> {
  return { type: `text/${subtype}`, encoding: '7bit', size: 100 };
}

/** Body structure of an email with a plain text part, an HTML part and one PDF attachment. */
export function multipartWithAttachment(filename = 'invoice.pdf'): Partial<MessageStructureObject> {
  return {
    type: 'multipart/mixed',
    childNodes: [
      {
        part: '1',
        type: 'multipart/alternative',
        childNodes: [
          { part: '1.1', type: 'text/plain', encoding: '7bit', size: 100 },
          { part: '1.2', type: 'text/html', encoding: '7bit', size: 300 },
        ],
      },
      {
        part: '2',
        type: 'application/pdf',
        encoding: 'base64',
        size: 4096,
        disposition: 'attachment',
        dispositionParameters: { filename },
      },
    ] as MessageStructureObject[],
  };
}

/** UIDs of `existing` that an IMAP sequence set such as `4:6,9` or `500:*` selects. */
export function resolveSequenceSet(existing: number[], sequenceSet: string): number[] {
  const highest = existing.length ? Math.max(...existing) : 0;
  const bound = (token: string) => (token === '*' ? highest : Number(token));
  const selected = new Set<number>();
  for (const element of sequenceSet.split(',')) {
    const [from, to = from] = element.split(':');
    const low = Math.min(bound(from), bound(to));
    const high = Math.max(bound(from), bound(to));
    for (const uid of existing) {
      if (uid >= low && uid <= high) selected.add(uid);
    }
  }
  return Array.from(selected).sort((a, b) => a - b);
}

export interface FakeMailboxClient {
  client: jest.Mocked<ImapFlow>;
  /** UIDs that are still in the mailbox. */
  uids: number[];
}

/**
 * @param content UIDs of the emails in the mailbox, or the emails themselves
 */
export function createFakeMailboxClient(content: Array<number | FakeEmail>): FakeMailboxClient {
  const emails = new Map<number, FakeEmail>(
    content.map((entry) => (typeof entry === 'number' ? [entry, { uid: entry }] : [entry.uid, entry])),
  );
  const toFetched = (email: FakeEmail) => ({
    uid: email.uid,
    envelope: email.envelope,
    flags: new Set(email.flags ?? []),
    size: email.size,
    bodyStructure: email.bodyStructure,
  });
  const mailbox: FakeMailboxClient = { uids: Array.from(emails.keys()), client: undefined as never };
  const remove = (range: string) => {
    const selected = resolveSequenceSet(mailbox.uids, String(range));
    mailbox.uids = mailbox.uids.filter((uid) => !selected.includes(uid));
    return selected;
  };

  mailbox.client = {
    mailboxOpen: jest.fn().mockResolvedValue({}),
    search: jest.fn(async (query: { uid?: string }) =>
      query.uid === undefined ? [...mailbox.uids] : resolveSequenceSet(mailbox.uids, String(query.uid)),
    ),
    fetchOne: jest.fn(async (uid: string | number) => {
      const email = emails.get(Number(uid));
      return email && mailbox.uids.includes(email.uid) ? toFetched(email) : false;
    }),
    // like a server, returns emails in mailbox order, whatever the order of the requested UIDs
    fetch: jest.fn((requested: number[]) =>
      (async function* () {
        for (const uid of [...mailbox.uids].sort((a, b) => a - b)) {
          if (requested.includes(uid)) yield toFetched(emails.get(uid)!);
        }
      })(),
    ),
    download: jest.fn(async (uid: string, partId: string, options: { maxBytes?: number } = {}) => {
      const text = emails.get(Number(uid))?.parts?.[partId];
      if (text === undefined) return { meta: {}, content: undefined };
      const bytes = Buffer.from(text, 'utf8');
      return { meta: {}, content: Readable.from([options.maxBytes ? bytes.subarray(0, options.maxBytes) : bytes]) };
    }),
    messageDelete: jest.fn(async (range: string) => remove(range).length > 0),
    messageMove: jest.fn(async (range: string, destination: string) => {
      const moved = remove(range);
      return { path: 'INBOX', destination, uidValidity: BigInt(1), uidMap: new Map(moved.map((uid, index) => [uid, index + 1])) };
    }),
    messageCopy: jest.fn(async (range: string, destination: string) => {
      const copied = resolveSequenceSet(mailbox.uids, String(range));
      return { path: 'INBOX', destination, uidValidity: BigInt(1), uidMap: new Map(copied.map((uid, index) => [uid, index + 1])) };
    }),
    messageFlagsAdd: jest.fn().mockResolvedValue(true),
    messageFlagsRemove: jest.fn().mockResolvedValue(true),
  } as unknown as jest.Mocked<ImapFlow>;

  return mailbox;
}
