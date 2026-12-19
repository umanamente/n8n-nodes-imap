import { ImapFlow } from 'imapflow';
import {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	NodeHelpers,
	NodeOperationError,
} from 'n8n-workflow';
import { Imap, executeWithHandler } from '../../../nodes/Imap/Imap.node';
import { appendEmailOperation } from '../../../nodes/Imap/operations/email/functions/EmailAppend';
import { createImapClient, NodeImapError } from '../../../nodes/Imap/utils/ImapUtils';
import { createNodeParametersCheckerMock, createMockLogger } from '../../TestUtils/N8nMocks';

const text = 'Date: 1 Jun 2020 11:15:00 +0200\r\nSubject: Test\r\n\r\nBody\r\n';
const file = Buffer.concat([Buffer.from(text), Buffer.from([0xfe, 0xe9])]);
const original = '2021-01-01T01:00:00Z';
const custom = '2022-02-22T22:22:22Z';
const item = {
	json: { internalDate: original, flags: ['\\Flagged', '\\Draft', 'Blue'] },
	binary: { file: { id: 'filesystem-v2:123', data: 'filesystem-v2', mimeType: 'message/rfc822' } },
};

function setup(parameters: Record<string, unknown> = {}) {
	const context = createNodeParametersCheckerMock(appendEmailOperation.parameters, {
		destinationMailbox: { value: 'Archive' },
		appendInputFormat: 'binary',
		inputBinaryField: 'file',
		appendRfc822: text,
		markAsDraft: false,
		appendFlags: {},
		internalDateSource: 'server',
		ifDateIsMissing: 'error',
		customDate: custom,
		...parameters,
	});
	context.getInputData = jest.fn().mockReturnValue([item]);
	const buffer = jest.fn().mockResolvedValue(file);
	context.helpers!.getBinaryDataBuffer = buffer;
	const append = jest
		.fn()
		.mockResolvedValue({ destination: 'Archive', uid: 3, uidValidity: BigInt('4294967295') });
	const client = { append, connect: jest.fn(), logout: jest.fn() } as unknown as ImapFlow;
	const execute = () =>
		appendEmailOperation.executeImapAction(
			context as IExecuteFunctions,
			context.logger!,
			0,
			client,
		);
	return { execute, context, client, append, buffer };
}

describe('Append Email', () => {
	for (const format of ['binary', 'rfc822']) {
		for (const draft of [false, true]) {
			it.each([
				['server', ''],
				['original', original],
				['header', '2020-06-01T09:15:00Z'],
				['custom', custom],
			])('appends ' + format + ' with draft=' + draft + ' using %s', async (mode, expected) => {
				const { execute, append, buffer } = setup({
					appendInputFormat: format,
					internalDateSource: mode,
					markAsDraft: draft,
				});
				const result = await execute();
				expect(append).toHaveBeenCalledTimes(1);
				expect(append).toHaveBeenCalledWith(
					'Archive',
					format === 'binary' ? file : text,
					draft ? ['\\Draft'] : [],
					...(expected ? [new Date(expected)] : []),
				);
				if (format === 'binary') {
					expect(buffer).toHaveBeenCalledWith(0, 'file');
					expect(append.mock.calls[0][1]).toBe(file);
				} else expect(buffer).not.toHaveBeenCalled();
				expect(result).toEqual([
					{
						json: {
							destination: 'Archive',
							uid: 3,
							uidValidity: '4294967295',
							internalDateSource: mode,
							requestedInternalDate: expected ? new Date(expected).toISOString() : null,
							dateFallbackUsed: false,
						},
					},
				]);
			});
		}
	}

	it('combines existing, custom and preserved flags on APPEND and accepts success without APPENDUID', async () => {
		const { execute, append } = setup({
			appendFlags: {
				preserve: 'keywords',
				'\\Seen': true,
				mailboxKeywords: ['existing'],
				setFlags: '$label1 $label2',
				removeFlags: 'Blue',
			},
		});
		append.mockResolvedValue({ destination: 'Archive' });
		expect(await execute()).toEqual([
			{
				json: {
					destination: 'Archive',
					internalDateSource: 'server',
					requestedInternalDate: null,
					dateFallbackUsed: false,
				},
			},
		]);
		expect(append).toHaveBeenCalledWith('Archive', file, [
			'\\Flagged',
			'\\Seen',
			'existing',
			'$label1',
			'$label2',
		]);
	});

	it.each([
		['original', 'header'],
		['original', 'server'],
		['custom', 'header'],
		['custom', 'server'],
		['header', 'server'],
	])('uses %s → %s only for missing dates and never retries APPEND', async (mode, fallback) => {
		const message = mode === 'header' ? 'Subject: Test\r\n\r\nDate: body' : text;
		const { context, execute, append } = setup({
			internalDateSource: mode,
			ifDateIsMissing: fallback,
			customDate: '',
			appendInputFormat: 'rfc822',
			appendRfc822: message,
		});
		context.getInputData = jest.fn().mockReturnValue([{ json: {} }]);
		const expected = fallback === 'header' ? new Date('2020-06-01T09:15:00Z') : null;
		const results = await execute();
		expect(append.mock.calls).toEqual([['Archive', message, [], ...(expected ? [expected] : [])]]);
		expect(results![0].json).toMatchObject({
			internalDateSource: fallback,
			requestedInternalDate: expected?.toISOString() ?? null,
			dateFallbackUsed: true,
		});
	});

	it('evaluates the date source and fallback expressions per item', async () => {
		const { context, client, append } = setup({
			internalDateSource: (i: number) => ['server', 'header', 'original', 'custom'][i],
			ifDateIsMissing: (i: number) => (i === 1 ? 'server' : 'header'),
			appendInputFormat: 'rfc822',
			appendRfc822: (i: number) => (i === 1 ? 'Subject: Test\r\n\r\nBody' : text),
		});
		context.getInputData = jest
			.fn()
			.mockReturnValue(Array.from({ length: 4 }, () => ({ json: {} })));
		const [results] = await executeWithHandler(
			context as IExecuteFunctions,
			client,
			appendEmailOperation,
		);
		expect(results.map(({ json }) => [json.internalDateSource, json.dateFallbackUsed])).toEqual([
			['server', false],
			['server', true],
			['header', true],
			['custom', false],
		]);
		expect(append.mock.calls.map((call) => call[3])).toEqual([
			undefined,
			undefined,
			new Date('2020-06-01T09:15:00Z'),
			new Date(custom),
		]);
	});

	it('keeps valid, missing and invalid source dates separate in one binary batch', async () => {
		const { context, client, append } = setup({
			internalDateSource: 'original',
			ifDateIsMissing: 'header',
			markAsDraft: true,
			appendFlags: { setFlags: 'imported' },
		});
		context.continueOnFail = jest.fn().mockReturnValue(true);
		context.getInputData = jest
			.fn()
			.mockReturnValue([
				{ ...item, json: { internalDate: null } },
				{ ...item, json: { internalDate: 'invalid' } },
				item,
			]);
		const [results] = await executeWithHandler(
			context as IExecuteFunctions,
			client,
			appendEmailOperation,
		);
		expect(results.map((result) => result.pairedItem)).toEqual([
			{ item: 0 },
			{ item: 1 },
			{ item: 2 },
		]);
		expect(results[0].json).toMatchObject({
			internalDateSource: 'header',
			requestedInternalDate: '2020-06-01T09:15:00.000Z',
			dateFallbackUsed: true,
		});
		expect(results[1].json.error).toMatch(/Invalid original/);
		expect(results[1].json).not.toHaveProperty('dateFallbackUsed');
		expect(results[2].json).toMatchObject({
			internalDateSource: 'original',
			requestedInternalDate: new Date(original).toISOString(),
			dateFallbackUsed: false,
		});
		expect(append.mock.calls).toEqual([
			['Archive', file, ['\\Draft', 'imported'], new Date('2020-06-01T09:15:00Z')],
			['Archive', file, ['\\Draft', 'imported'], new Date(original)],
		]);
	});

	it('uses the original strict behavior for saved configurations without a fallback setting', async () => {
		const { context, execute, append } = setup({ internalDateSource: 'original' });
		context.getInputData = jest.fn().mockReturnValue([{ ...item, json: {} }]);
		const get = context.getNodeParameter!.getMockImplementation()!;
		context.getNodeParameter!.mockImplementation((name, index, fallback) =>
			name === 'ifDateIsMissing' ? fallback : get(name, index, fallback),
		);
		await expect(execute()).rejects.toThrow(/Include Internal Date/);
		expect(append).not.toHaveBeenCalled();
	});

	it.each([
		[{ destinationMailbox: { value: '' } }, /Destination Mailbox/],
		[{ destinationMailbox: { value: null } }, /Destination Mailbox/],
		[{ inputBinaryField: 'missing' }, /missing/],
		[{ appendInputFormat: 'rfc822', appendRfc822: '   ' }, /empty/],
		[{ appendInputFormat: 'unknown' }, /input format/],
		[{ internalDateSource: 'custom', customDate: '2025-02-31T00:00:00Z' }, /Invalid Custom/],
		[
			{ internalDateSource: 'custom', customDate: 'invalid', ifDateIsMissing: 'server' },
			/Invalid Custom/,
		],
		[
			{
				internalDateSource: 'header',
				ifDateIsMissing: 'server',
				appendInputFormat: 'rfc822',
				appendRfc822: 'Date:   \r\n\r\nBody',
			},
			/empty/,
		],
		[
			{
				internalDateSource: 'custom',
				customDate: '',
				ifDateIsMissing: 'header',
				appendInputFormat: 'rfc822',
				appendRfc822: 'Subject: Test\n\nDate: Body',
			},
			/no Date header/,
		],
		[
			{
				appendInputFormat: 'rfc822',
				appendRfc822: 'Subject: No date\r\n\r\n',
				internalDateSource: 'header',
			},
			/no Date/,
		],
		[{ appendFlags: { setFlags: '\\Deleted' } }, /Invalid custom/],
	] as const)('validates %j before writing', async (parameters, message) => {
		const { execute, append } = setup(parameters);
		await expect(execute()).rejects.toThrow(message);
		expect(append).not.toHaveBeenCalled();
	});

	it('reports missing binary data without trying to load a file', async () => {
		const { context, execute, append, buffer } = setup();
		context.getInputData = jest.fn().mockReturnValue([{ json: {} }]);
		await expect(execute()).rejects.toThrow('Input binary field "file" was not found');
		expect(buffer).not.toHaveBeenCalled();
		expect(append).not.toHaveBeenCalled();
	});

	it('rejects a zero-byte file', async () => {
		const { execute, append, buffer } = setup();
		buffer.mockResolvedValue(Buffer.alloc(0));
		await expect(execute()).rejects.toThrow(NodeOperationError);
		expect(append).not.toHaveBeenCalled();
	});

	it('handles a false APPEND response', async () => {
		const { execute, append } = setup();
		append.mockResolvedValue(false);
		await expect(execute()).rejects.toThrow(NodeImapError);
		expect(append).toHaveBeenCalledTimes(1);
	});

	it('does not expose the EML in validation errors or logs', async () => {
		const { execute, context, append } = setup({
			appendInputFormat: 'rfc822',
			internalDateSource: 'header',
			appendRfc822: 'Date: private-date\r\n\r\nprivate-body',
		});
		await expect(execute()).rejects.toThrow(
			/^The email contains an invalid Date header\. Check the date and time zone$/,
		);
		expect(append).not.toHaveBeenCalled();
		expect(context.logger!.error).not.toHaveBeenCalled();
	});

	it('warns about an ambiguous outcome and does not retry', async () => {
		const { execute, append } = setup();
		append.mockRejectedValue(new Error('Connection closed'));
		await expect(execute()).rejects.toThrow(/Check the destination before retrying/);
		expect(append).toHaveBeenCalledTimes(1);
	});

	it.each(['APPENDLIMIT', 'OVERQUOTA', 'NOPERM'])(
		'preserves an explicit %s refusal',
		async (code) => {
			const { execute, append } = setup();
			const error = Object.assign(new Error(code), { serverResponseCode: code });
			append.mockRejectedValue(error);
			await expect(execute()).rejects.toBe(error);
			expect(append).toHaveBeenCalledTimes(1);
		},
	);

	it('isolates per-item dates, flags, errors and pairing with Continue On Fail', async () => {
		const { context, client, append } = setup({
			internalDateSource: 'original',
			appendFlags: { preserve: 'standard' },
			markAsDraft: (index: number) => index === 2,
		});
		context.continueOnFail = jest.fn().mockReturnValue(true);
		context.getInputData = jest
			.fn()
			.mockReturnValue([
				item,
				{ ...item, json: { flags: [] } },
				{ ...item, json: { flags: [], internalDate: custom } },
			]);
		const [results] = await executeWithHandler(
			context as IExecuteFunctions,
			client,
			appendEmailOperation,
		);
		expect(results.map((result) => result.pairedItem)).toEqual([
			{ item: 0 },
			{ item: 1 },
			{ item: 2 },
		]);
		expect(results[1].json.error).toMatch(/Include Internal Date/);
		expect(append.mock.calls).toEqual([
			['Archive', file, ['\\Flagged'], new Date(original)],
			['Archive', file, ['\\Draft'], new Date(custom)],
		]);
		expect(client.logout).toHaveBeenCalledTimes(1);
	});

	it('handles an unset destination, a plain path and a server without keyword lists', async () => {
		const load = new Imap().methods.loadOptions.loadMailboxKeywords;
		const context = {
			getNodeParameter: () => undefined,
		} as unknown as ILoadOptionsFunctions;
		expect(await load.call(context)).toEqual([]);
		const client = {
			connect: jest.fn(),
			close: jest.fn(),
			mailboxOpen: jest.fn().mockResolvedValue({}),
		};
		(createImapClient as jest.Mock).mockReturnValueOnce(client);
		context.getNodeParameter = (name: string) =>
			name === 'authentication' ? 'imapThisNode' : 'Archive';
		context.getCredentials = jest.fn().mockResolvedValue({});
		context.logger = createMockLogger(false, false, false, false);
		expect(await load.call(context)).toEqual([]);
		expect(client.mailboxOpen).toHaveBeenCalledWith('Archive', { readOnly: true });
		expect(client.close).toHaveBeenCalledTimes(1);
	});

	it('loads advertised keywords only from the requested folder and closes the editor connection', async () => {
		const client = {
			connect: jest.fn(),
			close: jest.fn(),
			mailboxOpen: jest.fn().mockResolvedValue({
				flags: new Set(['\\Seen', '\\Recent', 'Existing']),
				permanentFlags: new Set(['\\*', 'Existing', '$label1']),
			}),
		};
		(createImapClient as jest.Mock).mockReturnValueOnce(client).mockReturnValueOnce(client);
		const context = {
			logger: createMockLogger(false, false, false, false),
			getCredentials: jest.fn().mockResolvedValue({}),
			getNodeParameter: (k: string) =>
				k === 'authentication' ? 'imapThisNode' : { value: 'Archive' },
		} as unknown as ILoadOptionsFunctions;
		const load = new Imap().methods.loadOptions.loadMailboxKeywords;
		expect(await load.call(context)).toEqual([
			{ name: '$label1', value: '$label1' },
			{ name: 'Existing', value: 'Existing' },
		]);
		expect(client.mailboxOpen).toHaveBeenCalledWith('Archive', { readOnly: true });
		client.mailboxOpen.mockRejectedValueOnce(new Error('denied'));
		await expect(load.call(context)).rejects.toThrow('denied');
		expect(client.close).toHaveBeenCalledTimes(2);
	});

	it('resolves editor defaults and hidden fields without changing legacy operations', () => {
		const d = new Imap().description;
		const fields = (operation: string, params = {}) =>
			NodeHelpers.getNodeParameters(
				d.properties,
				{ resource: 'email', operation, ...params },
				true,
				false,
				{ typeVersion: 1 },
				d,
			)!;
		expect(fields('downloadEml')).toMatchObject({
			includeInternalDate: false,
			includeFlags: false,
		});
		expect(fields('createDraft')).toMatchObject({ inputFormat: 'fields' });
		expect(fields('createDraft', { inputFormat: 'rfc822' })).not.toHaveProperty('markAsDraft');
		const defaults = fields('appendEmail');
		expect(defaults).toMatchObject({
			inputBinaryField: 'data',
			appendInputFormat: 'binary',
			internalDateSource: 'server',
			markAsDraft: false,
			appendFlags: {},
		});
		expect(defaults).not.toHaveProperty('customDate');
		expect(defaults).not.toHaveProperty('ifDateIsMissing');
		expect(defaults).not.toHaveProperty('appendRfc822');
		const textMode = fields('appendEmail', {
			appendInputFormat: 'rfc822',
			internalDateSource: 'custom',
		});
		expect(textMode).not.toHaveProperty('inputBinaryField');
		expect(textMode).toMatchObject({
			customDate: '',
			appendRfc822: '={{ $json.emlContent }}',
			ifDateIsMissing: 'error',
		});
		expect(d.properties.find((p) => p.name === 'customDate')!.required).toBeFalsy();
		expect(fields('createDraft')).not.toHaveProperty('ifDateIsMissing');
		for (const mode of ['header', 'custom', 'original', '={{ $json.mode }}']) {
			const values = fields('appendEmail', { internalDateSource: mode });
			expect(values.ifDateIsMissing).toBe('error');
			const visible = d.properties.filter(
				(p) =>
					p.name === 'ifDateIsMissing' &&
					NodeHelpers.displayParameter(values, p, { typeVersion: 1 }, d),
			);
			expect(visible).toHaveLength(1);
			expect(visible[0].default).toBe('error');
			expect(visible[0].options!.map((o) => 'value' in o && o.value)).toEqual(
				mode === 'header' ? ['error', 'server'] : ['error', 'header', 'server'],
			);
		}
	});
});
