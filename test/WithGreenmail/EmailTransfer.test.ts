import { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { Imap } from '../../nodes/Imap/Imap.node';
import { createImapClient } from '../../nodes/Imap/utils/ImapUtils';
import { describeWithGreenMail } from '../TestUtils/Greenmail/greenmail';
import { createNodeParametersCheckerMock } from '../TestUtils/N8nMocks';
import { getGlobalGreenmailApi } from './setup.withGreenmail';

const header =
	'From: sender@example.test\r\nTo: recipient@example.test\r\n' +
	'Date: Thu, 29 Feb 2024 23:45:00 -0800\r\nSubject: Transfer\r\nMIME-Version: 1.0\r\n';
const original = new Date('2024-03-01T08:10:00Z');
const text = header + 'Content-Type: text/plain\r\n\r\nHello!\r\n';
const binary = Buffer.from(
	header +
		'Content-Type: text/plain; charset=ISO-8859-1\r\n' +
		'Content-Transfer-Encoding: 8bit\r\n\r\nCafé\r\n',
	'latin1',
);

async function execute(
	user: string,
	parameters: Record<string, unknown>,
	input: INodeExecutionData = { json: {} },
) {
	const imap = new Imap();
	const context = createNodeParametersCheckerMock(imap.description.properties, {
		authentication: 'imapThisNode',
		resource: 'email',
		...parameters,
	});
	context.getCredentials = jest
		.fn()
		.mockResolvedValue(getGlobalGreenmailApi().getCredentials(user));
	context.getInputData = jest.fn().mockReturnValue([input]);
	// The test helper stores the original Buffer in prepareBinaryData.
	context.helpers!.getBinaryDataBuffer = jest
		.fn()
		.mockImplementation(async (_index, field) => input.binary![field].data);
	const [items] = await imap.execute.call(context as IExecuteFunctions);
	return items;
}

function append(user: string, input: INodeExecutionData, params: Record<string, unknown> = {}) {
	return execute(
		user,
		{
			operation: 'appendEmail',
			destinationMailbox: { value: 'INBOX' },
			appendInputFormat: 'binary',
			inputBinaryField: 'data',
			internalDateSource: 'original',
			ifDateIsMissing: 'error',
			markAsDraft: false,
			appendFlags: {},
			...params,
		},
		input,
	);
}

async function fetchCopy(user: string, uid: number) {
	const client = createImapClient(getGlobalGreenmailApi().getCredentials(user));
	await client.connect();
	try {
		await client.mailboxOpen('INBOX', { readOnly: true });
		const message = await client.fetchOne(
			uid,
			{ source: true, flags: true, internalDate: true },
			{ uid: true },
		);
		if (!message) throw new Error('Message missing');
		return message;
	} finally {
		await client.logout();
	}
}

describeWithGreenMail('Email transfer between synthetic accounts', () => {
	let index = 0;
	let source: string;
	let target: string;
	beforeEach(() => {
		// Unique accounts make every scenario independent of the existing sequence tests.
		source = 'source' + ++index + '@transfer.test';
		target = 'target' + index + '@transfer.test';
	});

	async function seed(content: Buffer) {
		const client = createImapClient(getGlobalGreenmailApi().getCredentials(source));
		await client.connect();
		try {
			const result = await client.append('INBOX', content, ['\\Draft', '\\Flagged'], original);
			if (!result || !result.uid) throw new Error('Missing UID of seeded message');
			return result.uid;
		} finally {
			await client.logout();
		}
	}

	it.each(['8-bit', 'multipart'])(
		'preserves the date, original bytes and source flags for %s EML',
		async (kind) => {
			const content =
				kind === '8-bit'
					? binary
					: Buffer.from(
							header +
								'Content-Type: multipart/mixed; boundary="part"\r\n\r\n' +
								'--part\r\nContent-Type: text/plain\r\n\r\nBody\r\n' +
								'--part\r\nContent-Type: application/octet-stream\r\nContent-Transfer-Encoding: base64\r\n' +
								'Content-Disposition: attachment; filename="large.bin"\r\n\r\n' +
								('QUJD'.repeat(19) + '\r\n').repeat(18000) +
								'--part--\r\n',
						);
			const uid = await seed(content);
			const [download] = await execute(source, {
				operation: 'downloadEml',
				mailboxPath: { value: 'INBOX' },
				emailUid: String(uid),
				includeInternalDate: true,
				includeFlags: true,
				outputToBinary: true,
				binaryPropertyName: 'data',
			});
			expect(download.json).toMatchObject({ uid, internalDate: original.toISOString() });
			expect(download.json.flags).toEqual(expect.arrayContaining(['\\Flagged', '\\Draft']));
			expect(content.equals(download.binary!.data.data as unknown as Buffer)).toBe(true);
			const [copy] = await append(target, download, {
				appendFlags: { preserve: 'standard', '\\Seen': true, '\\Answered': true },
			});
			expect(copy.json).toMatchObject({
				destination: 'INBOX',
				internalDateSource: 'original',
				requestedInternalDate: original.toISOString(),
				dateFallbackUsed: false,
			});
			expect(copy.pairedItem).toEqual({ item: 0 });
			const stored = await fetchCopy(target, copy.json.uid as number);
			expect(stored.internalDate).toEqual(original);
			expect(stored.source!.equals(content)).toBe(true);
			expect(stored.flags).not.toContain('\\Draft');
			for (const flag of ['\\Seen', '\\Answered', '\\Flagged'])
				expect(stored.flags).toContain(flag);
			const unchanged = await fetchCopy(source, uid);
			expect(unchanged.flags).toContain('\\Draft');
			expect(unchanged.flags).not.toContain('\\Seen');
			expect(unchanged.internalDate).toEqual(original);
			expect(unchanged.source!.equals(content)).toBe(true);
		},
		30000,
	);

	it.each([
		['header', '2024-03-01T07:45:00.000Z'],
		['custom', '2023-12-31T18:30:00.000Z'],
		['server', ''],
	])('appends RFC822 text with date source %s and Draft', async (mode, expected) => {
		const before = Date.now() - 2000;
		const [copy] = await append(
			target,
			{ json: {} },
			{
				appendInputFormat: 'rfc822',
				appendRfc822: text,
				internalDateSource: mode,
				customDate: '2024-01-01T00:00:00.987+05:30',
				markAsDraft: true,
			},
		);
		expect(copy.json).toMatchObject({
			internalDateSource: mode,
			requestedInternalDate: expected || null,
			dateFallbackUsed: false,
		});
		const stored = await fetchCopy(target, copy.json.uid as number);
		expect(stored.flags).toContain('\\Draft');
		expect(stored.source!.toString()).toBe(text);
		if (expected) expect(stored.internalDate).toEqual(new Date(expected));
		else {
			expect((stored.internalDate as Date).getTime()).toBeGreaterThanOrEqual(before);
			expect((stored.internalDate as Date).getTime()).toBeLessThanOrEqual(Date.now() + 2000);
		}
	});

	it('uses a commented Date header when the source download omits INTERNALDATE', async () => {
		const raw = Buffer.from(text.replace('-0800', '-0800 (outer (PST) \\) note)'));
		const uid = await seed(raw);
		const [download] = await execute(source, {
			operation: 'downloadEml',
			mailboxPath: { value: 'INBOX' },
			emailUid: String(uid),
			includeInternalDate: false,
			includeFlags: false,
			outputToBinary: true,
			binaryPropertyName: 'data',
		});
		expect(download.json).toEqual({ uid });
		const [copy] = await append(target, download, { ifDateIsMissing: 'header' });
		expect(copy.json).toMatchObject({
			internalDateSource: 'header',
			requestedInternalDate: '2024-03-01T07:45:00.000Z',
			dateFallbackUsed: true,
		});
		const stored = await fetchCopy(target, copy.json.uid as number);
		expect(stored.source!.equals(raw)).toBe(true);
		expect(stored.internalDate).toEqual(new Date('2024-03-01T07:45:00Z'));
		expect(stored.flags).not.toContain('\\Draft');
	});

	it('lets the destination choose the time only when the outer Date header is missing', async () => {
		const before = Date.now() - 2000;
		const [copy] = await append(
			target,
			{ json: {} },
			{
				appendInputFormat: 'rfc822',
				appendRfc822: 'From: a@example.test\r\nSubject: Test\r\n\r\nDate: 1 Jan 2000 00:00 GMT\r\n',
				internalDateSource: 'header',
				ifDateIsMissing: 'server',
			},
		);
		expect(copy.json).toMatchObject({
			internalDateSource: 'server',
			requestedInternalDate: null,
			dateFallbackUsed: true,
		});
		const stored = await fetchCopy(target, copy.json.uid as number);
		expect((stored.internalDate as Date).getTime()).toBeGreaterThanOrEqual(before);
		expect((stored.internalDate as Date).getTime()).toBeLessThanOrEqual(Date.now() + 2000);
	});

	it('returns the original timestamp in Get Many independently of the envelope', async () => {
		await seed(binary);
		const [item] = await execute(source, {
			operation: 'getEmailsList',
			mailboxPath: { value: 'INBOX' },
			limit: 1,
			emailDateRange: {},
			emailFlags: {},
			emailSearchFilters: {},
			includeParts: ['internalDate'],
		});
		expect(item.json.internalDate).toBe(original.toISOString());
		expect(item.json.envelope).toHaveProperty('date', '2024-03-01T07:45:00.000Z');
	});

	it('does not store invalid dates or silently create a missing mailbox', async () => {
		const params = { appendInputFormat: 'rfc822', appendRfc822: text };
		await expect(
			append(
				target,
				{ json: { internalDate: 'invalid' } },
				{
					...params,
					ifDateIsMissing: 'header',
				},
			),
		).rejects.toThrow(/Invalid original/);
		await expect(append(target, { json: {} }, params)).rejects.toThrow(/Include Internal Date/);
		await expect(
			append(
				target,
				{ json: {} },
				{
					...params,
					internalDateSource: 'header',
					ifDateIsMissing: 'server',
					appendRfc822: text.replace('29 Feb', '31 Feb'),
				},
			),
		).rejects.toThrow(/invalid Date header/);
		await expect(
			append(
				target,
				{ json: {} },
				{
					...params,
					internalDateSource: 'custom',
					customDate: '',
					ifDateIsMissing: 'header',
					appendRfc822: 'Subject: No header\r\n\r\nBody',
				},
			),
		).rejects.toThrow(/no Date header/);
		await expect(
			append(
				target,
				{ json: {} },
				{
					...params,
					internalDateSource: 'server',
					destinationMailbox: { value: 'Missing' },
				},
			),
		).rejects.toThrow();
		const client = createImapClient(getGlobalGreenmailApi().getCredentials(target));
		await client.connect();
		try {
			expect((await client.mailboxOpen('INBOX')).exists).toBe(0);
			expect((await client.list()).some((box) => box.path === 'Missing')).toBe(false);
		} finally {
			await client.logout();
		}
	});
});
