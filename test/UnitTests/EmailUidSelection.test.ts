import { IExecuteFunctions, INode, NodeOperationError } from 'n8n-workflow';
import { deleteEmailOperation } from '../../nodes/Imap/operations/email/functions/EmailDelete';
import {
  describeSelection,
  getSingleEmailUid,
  parseUidSet,
  selectEmails,
  toCompactSequenceSet,
  UidSetSyntaxError,
} from '../../nodes/Imap/utils/EmailUidSelection';
import { NodeImapError } from '../../nodes/Imap/utils/ImapUtils';
import { createFakeMailboxClient, resolveSequenceSet } from '../TestUtils/FakeMailbox';
import { createNodeParametersCheckerMock } from '../TestUtils/N8nMocks';

const FROM_AI = "={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('Email_UID', ``, 'string') }}";
const TOOL_TYPE = 'n8n-nodes-imap.imapTool';

/** A context for Email → Delete, which has all Email UID parameters. */
function contextFor(emailUid: unknown, values: Record<string, unknown> = {}, node: Partial<INode> = { typeVersion: 1.1 }) {
  return createNodeParametersCheckerMock(deleteEmailOperation.parameters, { emailUid, ...values }, false, node) as IExecuteFunctions;
}

const modelDefined = (typeVersion: number): Partial<INode> => ({
  type: TOOL_TYPE,
  typeVersion,
  parameters: { emailUid: FROM_AI },
});

describe('parseUidSet', () => {
  it.each([
    ['7', [7], ''],
    [' 7 ', [7], ''],
    ['9,7,8,7', [7, 8, 9], ''],
    ['7, 9', [7, 9], ''],
    [7, [7], ''],
    [[7, '9'], [7, 9], ''],
    ['4294967295', [4294967295], ''],
    ['10:20', [], '10:20'],
    ['20:10', [], '10:20'],
    ['1:*', [], '1:*'],
    ['*:1', [], '*:1'],
    ['*', [], '*'],
    ['3,10:12,*', [3], '10:12,*'],
  ])('reads %p', (input, uids, ranges) => {
    const uidSet = parseUidSet(input);
    expect(uidSet.uids).toEqual(uids);
    expect(uidSet.hasRanges).toBe(ranges !== '');
    expect(uidSet.toSequenceSet()).toBe([...uids, ...(ranges ? [ranges] : [])].join(','));
  });

  it.each([
    [''],
    ['   '],
    [undefined],
    [null],
    [{}],
    [[]],
    ['abc'],
    ['0'],
    ['-5'],
    ['1.5'],
    ['1e3'],
    ['4294967296'],
    ['7,'],
    ['7;8'],
    ['7 8'],
    ['1:2:3'],
    ['1:'],
    [':5'],
    ['1:*:*'],
    ['7 OR ALL'],
    ['7\r\nA1 DELETE INBOX'],
    ['$', ],
    ['1:٣'],
  ])('rejects %p', (input) => {
    expect(() => parseUidSet(input)).toThrow(UidSetSyntaxError);
  });

  it('tells which UIDs a set selects, also for open ranges', () => {
    expect(parseUidSet('3,10:12').includes(3)).toBe(true);
    expect(parseUidSet('3,10:12').includes(11)).toBe(true);
    expect(parseUidSet('3,10:12').includes(13)).toBe(false);
    expect(parseUidSet('500:*').includes(499)).toBe(false);
    expect(parseUidSet('500:*').includes(500)).toBe(true);
    expect(parseUidSet('*:500').includes(9000)).toBe(true);
    expect(parseUidSet('*').includes(1)).toBe(true);
  });
});

describe('toCompactSequenceSet', () => {
  it.each([
    [[], ''],
    [[7], '7'],
    [[7, 9], '7,9'],
    [[4, 5, 6, 9], '4:6,9'],
    [[1, 2, 4, 5, 7], '1:2,4:5,7'],
  ])('writes %p as "%s"', (uids, expected) => {
    expect(toCompactSequenceSet(uids)).toBe(expected);
    expect(resolveSequenceSet([1, 2, 3, 4, 5, 6, 7, 8, 9], expected || '0')).toEqual(uids);
  });
});

describe('selectEmails', () => {
  const MAILBOX = 'INBOX';
  const select = (context: IExecuteFunctions, uids: number[]) => {
    const mailbox = createFakeMailboxClient(uids);
    return { mailbox, selection: selectEmails(context, mailbox.client, 0, MAILBOX) };
  };

  describe('node of version 1', () => {
    it.each(['7', '7,8', '1:*', 'anything'])('passes "%s" to the server unchanged and checks nothing', async (emailUid) => {
      const { mailbox, selection } = select(contextFor(emailUid, {}, {}), [7, 8, 9]);
      await expect(selection).resolves.toEqual({ input: emailUid, range: emailUid, report: {} });
      expect(mailbox.client.search).not.toHaveBeenCalled();
    });

    it('does the same when the version is stated', async () => {
      const { selection } = select(contextFor('1:*', {}, { typeVersion: 1 }), [7, 8, 9]);
      await expect(selection).resolves.toMatchObject({ range: '1:*', report: {} });
    });
  });

  describe('node of version 1.1 with its defaults', () => {
    it('selects one email and reports it', async () => {
      const { mailbox, selection } = select(contextFor('7'), [7, 8, 9]);
      await expect(selection).resolves.toEqual({
        input: '7',
        range: '7',
        report: { uids: [7], notFound: [] },
      });
      expect(mailbox.client.search).toHaveBeenCalledWith({ uid: '7' }, { uid: true });
    });

    it('selects a list of emails', async () => {
      const { selection } = select(contextFor(' 9, 7 ,8'), [7, 8, 9, 10]);
      await expect(selection).resolves.toMatchObject({ range: '7:9', report: { uids: [7, 8, 9], notFound: [] } });
    });

    it('reports listed emails that do not exist and works on the others', async () => {
      const { selection } = select(contextFor('7,99'), [7, 8, 9]);
      await expect(selection).resolves.toMatchObject({ range: '7', report: { uids: [7], notFound: [99] } });
    });

    it('fails when none of the emails exists', async () => {
      const { selection } = select(contextFor('99'), [7, 8, 9]);
      await expect(selection).rejects.toThrow('No email with UID 99 was found in mailbox "INBOX". Nothing was changed.');
    });

    it.each(['1:*', '*', '7:9', '7,8:9'])('refuses the range "%s" before asking the server', async (emailUid) => {
      const { mailbox, selection } = select(contextFor(emailUid), [7, 8, 9]);
      await expect(selection).rejects.toThrow(/contains a range\. To use ranges, set Allowed UID Input to "List and Ranges"\..*Nothing was changed\./);
      expect(mailbox.client.search).not.toHaveBeenCalled();
    });

    it('refuses more UIDs than the default limit of 10', async () => {
      const { mailbox, selection } = select(contextFor('1,2,3,4,5,6,7,8,9,10,11'), [1, 2, 3]);
      await expect(selection).rejects.toThrow('Email UID selects 11 emails, more than the limit of 10 per call. Nothing was changed.');
      expect(mailbox.client.search).not.toHaveBeenCalled();
    });

    it('accepts as many UIDs as the limit allows', async () => {
      const { selection } = select(contextFor('1,2,3,4,5,6,7,8,9,10'), [1, 2, 3]);
      await expect(selection).resolves.toMatchObject({ report: { uids: [1, 2, 3], notFound: [4, 5, 6, 7, 8, 9, 10] } });
    });

    it('uses the limit that the workflow author set', async () => {
      await expect(select(contextFor('7,8,9', { maxEmailsPerCall: 2 }), [7, 8, 9]).selection).rejects.toThrow(
        'more than the limit of 2 per call',
      );
      await expect(select(contextFor('7,8,9', { maxEmailsPerCall: 3 }), [7, 8, 9]).selection).resolves.toMatchObject({
        report: { uids: [7, 8, 9] },
      });
    });

    it.each([0, -1, 1.5, 'many', null])('rejects %p as the limit', async (maxEmailsPerCall) => {
      await expect(select(contextFor('7', { maxEmailsPerCall }), [7]).selection).rejects.toThrow(
        'Max Emails per Call must be a whole number of 1 or more',
      );
    });

    it.each(['abc', '7 OR ALL', '7\r\nA1 DELETE INBOX', '-1', '0', '7;8'])(
      'rejects "%s" before asking the server',
      async (emailUid) => {
        const { mailbox, selection } = select(contextFor(emailUid), [7, 8, 9]);
        await expect(selection).rejects.toThrow(/is not valid\. Use a UID such as 4217 or a comma-separated list such as 4217,4218\./);
        expect(mailbox.client.search).not.toHaveBeenCalled();
      },
    );

    it('rejects an empty value', async () => {
      await expect(select(contextFor(''), [7]).selection).rejects.toThrow('Email UID is empty.');
    });

    it('shortens a long invalid value in the error message', async () => {
      const error = await select(contextFor('x'.repeat(500)), [7]).selection.catch((caught) => caught);
      expect(error).toBeInstanceOf(NodeOperationError);
      expect(error.message.length).toBeLessThan(250);
    });

    it('accepts a number and an array, as expressions can produce them', async () => {
      await expect(select(contextFor(7), [7]).selection).resolves.toMatchObject({ range: '7' });
      await expect(select(contextFor([7, 8]), [7, 8]).selection).resolves.toMatchObject({ range: '7:8' });
    });

    it('fails when the server does not answer the lookup', async () => {
      const mailbox = createFakeMailboxClient([7]);
      (mailbox.client.search as jest.Mock).mockResolvedValue(false);
      await expect(selectEmails(contextFor('7'), mailbox.client, 0, MAILBOX)).rejects.toThrow(NodeImapError);
    });
  });

  describe('node of version 1.1 that allows ranges', () => {
    const ranges = { uidInputMode: 'uidRanges' };

    it('resolves a range to the emails that exist', async () => {
      const { selection } = select(contextFor('8:20', ranges), [7, 8, 9]);
      await expect(selection).resolves.toMatchObject({ range: '8:9', report: { uids: [8, 9], notFound: [] } });
    });

    it('selects the whole mailbox with 1:* when the limit allows it', async () => {
      const { selection } = select(contextFor('1:*', ranges), [7, 8, 9]);
      await expect(selection).resolves.toMatchObject({ range: '7:9', report: { uids: [7, 8, 9] } });
    });

    it('applies the limit to the emails that a range selects', async () => {
      const uids = Array.from({ length: 11 }, (_unused, index) => index + 1);
      const { mailbox, selection } = select(contextFor('1:*', ranges), uids);
      await expect(selection).rejects.toThrow('Email UID selects 11 emails, more than the limit of 10 per call. Nothing was changed.');
      expect(mailbox.uids).toHaveLength(11);
    });

    it('ignores the newest email that servers return for a range above all UIDs', async () => {
      // RFC 3501: "500:*" includes the highest UID of the mailbox, even when that is below 500
      expect(resolveSequenceSet([7, 8, 9], '500:*')).toEqual([9]);
      const { selection } = select(contextFor('500:*', ranges), [7, 8, 9]);
      await expect(selection).rejects.toThrow('No email with UID 500:* was found');
    });

    it('still validates the value', async () => {
      await expect(select(contextFor('1:abc', ranges), [7]).selection).rejects.toThrow(/or a range such as 10:20/);
    });
  });

  describe('Email UID defined by an AI model', () => {
    it.each([1, 1.1])('refuses ranges on a node of version %p', async (typeVersion) => {
      const { mailbox, selection } = select(contextFor('1:*', {}, modelDefined(typeVersion)), [7, 8, 9]);
      await expect(selection).rejects.toThrow(
        'Email UID "1:*" contains a range. Ranges are not accepted when an AI model defines Email UID. ' +
          'Use a UID such as 4217 or a comma-separated list such as 4217,4218. Nothing was changed.',
      );
      expect(mailbox.client.search).not.toHaveBeenCalled();
    });

    it('refuses ranges even when the workflow author allowed them', async () => {
      const { selection } = select(contextFor('1:*', { uidInputMode: 'uidRanges' }, modelDefined(1.1)), [7, 8, 9]);
      await expect(selection).rejects.toThrow('Ranges are not accepted when an AI model defines Email UID.');
    });

    it.each([1, 1.1])('applies the limit on a node of version %p', async (typeVersion) => {
      const { selection } = select(contextFor('1,2,3,4,5,6,7,8,9,10,11', {}, modelDefined(typeVersion)), [1, 2]);
      await expect(selection).rejects.toThrow('more than the limit of 10 per call');
    });

    it.each([1, 1.1])('works on the listed emails that exist on a node of version %p', async (typeVersion) => {
      const { selection } = select(contextFor('7,99', {}, modelDefined(typeVersion)), [7, 8, 9]);
      await expect(selection).resolves.toMatchObject({ range: '7', report: { uids: [7], notFound: [99] } });
    });

    it('treats any expression of a tool node as defined by the model', async () => {
      const node = { type: TOOL_TYPE, typeVersion: 1, parameters: { emailUid: '={{ $json.uid }}' } };
      await expect(select(contextFor('1:*', {}, node), [7]).selection).rejects.toThrow('Ranges are not accepted');
    });

    it('recognises $fromAI on a node that is not named like a tool', async () => {
      const node = { type: 'n8n-nodes-imap.imap', typeVersion: 1, parameters: { emailUid: "={{ $fromAI('uid') }}" } };
      await expect(select(contextFor('1:*', {}, node), [7]).selection).rejects.toThrow('Ranges are not accepted');
    });

    it('keeps a value that the workflow author typed into a version 1 tool node', async () => {
      const node = { type: TOOL_TYPE, typeVersion: 1, parameters: { emailUid: '1:*' } };
      await expect(select(contextFor('1:*', {}, node), [7]).selection).resolves.toMatchObject({ range: '1:*', report: {} });
    });
  });
});

describe('describeSelection', () => {
  it('gives the value as it was entered when it was passed on unchecked', () => {
    expect(describeSelection({ input: '1:*', range: '1:*', report: {} })).toBe('1:*');
  });

  it('lists the emails that were selected', () => {
    expect(describeSelection({ input: '8,7,99', range: '7:8', report: { uids: [7, 8], notFound: [99] } })).toBe('7, 8');
  });

  it('shortens a long list', () => {
    const uids = Array.from({ length: 12 }, (_unused, index) => index + 1);
    expect(describeSelection({ input: '1:12', range: '1:12', report: { uids, notFound: [] } })).toBe(
      '1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 2 more',
    );
  });

  it('lists exactly ten emails in full', () => {
    const uids = Array.from({ length: 10 }, (_unused, index) => index + 1);
    expect(describeSelection({ input: '1:10', range: '1:10', report: { uids, notFound: [] } })).toBe(
      '1, 2, 3, 4, 5, 6, 7, 8, 9, 10',
    );
  });
});

describe('getSingleEmailUid', () => {
  it('passes the value on unchanged where version 1 did', () => {
    expect(getSingleEmailUid(contextFor('12', {}, {}), 0)).toBe('12');
    expect(getSingleEmailUid(contextFor('12,13', {}, {}), 0)).toBe('12,13');
  });

  it.each([['12', '12'], [' 12 ', '12'], [12, '12'], [[12], '12']])('reads %p in strict mode', (input, expected) => {
    expect(getSingleEmailUid(contextFor(input), 0, { strict: true })).toBe(expected);
  });

  it.each(['12,13', '1:*', '*', '12:12', 'abc', '0'])('rejects "%s" in strict mode', (input) => {
    expect(() => getSingleEmailUid(contextFor(input), 0, { strict: true })).toThrow(
      /is not valid\. Use the UID of one email, for example 4217\./,
    );
  });

  it('rejects an empty value in strict mode', () => {
    expect(() => getSingleEmailUid(contextFor(''), 0, { strict: true })).toThrow('Email UID is empty.');
  });

  it.each([1, 1.1])('is strict when an AI model defines Email UID on a node of version %p', (typeVersion) => {
    expect(getSingleEmailUid(contextFor('12', {}, modelDefined(typeVersion)), 0)).toBe('12');
    expect(() => getSingleEmailUid(contextFor('1:*', {}, modelDefined(typeVersion)), 0)).toThrow('is not valid');
  });
});
