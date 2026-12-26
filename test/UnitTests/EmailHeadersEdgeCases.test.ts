import libmime from 'libmime';
import addressparser from 'nodemailer/lib/addressparser';
import { parseEmailHeaders } from '../../nodes/Imap/utils/EmailHeaders';

// Rare input, and answers of the libraries that their current versions do not give.
// EmailHeaders.test.ts pins the output for ordinary headers.

// The real address parser, in a wrapper that a test can give another answer
jest.mock('nodemailer/lib/addressparser', () => {
	const actual = jest.requireActual('nodemailer/lib/addressparser');
	return { __esModule: true, default: jest.fn(actual.default ?? actual) };
});

function parse(...lines: string[]): Record<string, any> {
	return parseEmailHeaders(`${lines.join('\r\n')}\r\n\r\n`);
}

describe('parseEmailHeaders with rare input', () => {
	describe('structured headers', () => {
		// same output as mailparser 3.15
		it('returns an empty value for a header that has none', () => {
			expect(parse('Content-Disposition:')).toEqual({
				'content-disposition': { value: '', params: {} },
			});
			expect(parse('Content-Type: ; charset=utf-8')).toEqual({
				'content-type': { value: '', params: { charset: 'utf-8' } },
			});
		});
	});

	describe('mailing lists', () => {
		// same output as mailparser 3.15
		it('reads an address without "mailto:" as the mail address', () => {
			expect(parse('List-Owner: <owner@example.com>')).toEqual({
				list: { owner: { mail: 'owner@example.com' } },
			});
			expect(parse('List-Owner: Ann <owner@example.com>').list.owner).toEqual({
				name: 'Ann',
				mail: 'owner@example.com',
			});
		});

		// same output as mailparser 3.15
		it('leaves out a List header without a value', () => {
			expect(parse('List-Help:', 'Subject: Hello')).toEqual({ subject: 'Hello' });
			expect(parse('List-Help:', 'List-Post: <mailto:post@example.com>')).toEqual({
				list: { post: { mail: 'post@example.com' } },
			});
		});

		it('does not fail on an address group, which List headers do not use', () => {
			// mailparser 3.15 returned { mail: 'a@example.com', name: ';' } here
			const { list } = parse('List-Owner: owners: <mailto:a@example.com>;');
			expect(Object.keys(list)).toEqual(['owner']);
			expect(list.owner.name).toBe('owners');
		});
	});

	describe('addresses', () => {
		// same output as mailparser 3.15
		it('accepts an encoded word in an address when it hides nothing else', () => {
			expect(parse('From: Ann <=?UTF-8?Q?ann?=@example.com>').from).toEqual({
				value: [{ address: 'ann@example.com', name: 'Ann' }],
				html: '<span class="mp_address_group"><span class="mp_address_name">Ann</span> &lt;<a href="mailto:ann@example.com" class="mp_address_email">ann@example.com</a>&gt;</span>',
				text: '"Ann" <ann@example.com>',
			});
		});

		// same output as mailparser 3.15
		it('formats a group without a name', () => {
			const { to } = parse('To: :a@example.com, Bob <b@example.com>;');
			expect(to.value).toEqual([
				{
					name: '',
					group: [
						{ address: 'a@example.com', name: '' },
						{ address: 'b@example.com', name: 'Bob' },
					],
				},
			]);
			expect(to.text).toBe('a@example.com, "Bob" <b@example.com>;');
			expect(to.html).not.toContain('mp_address_name"></span>');
		});
	});
});

describe('parseEmailHeaders when a library answers in a way that is not expected', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('keeps the text of a header when its encoded words cannot be decoded', () => {
		jest.spyOn(libmime, 'decodeWords').mockImplementation(() => {
			throw new Error('Unknown character set');
		});
		const headers = parse(
			'Subject: =?UTF-8?B?SGVsbG8=?=',
			'Message-ID: =?UTF-8?Q?id-1?=@example.com',
			'From: =?UTF-8?Q?Ann?= <ann@example.com>',
			'Content-Type: text/plain; name="=?UTF-8?Q?a?=.txt"',
		);
		expect(headers.subject).toBe('=?UTF-8?B?SGVsbG8=?=');
		expect(headers['message-id']).toBe('<=?UTF-8?Q?id-1?=@example.com>');
		expect(headers.from.value).toEqual([{ address: 'ann@example.com', name: '=?UTF-8?Q?Ann?=' }]);
		expect(headers['content-type']).toEqual({
			value: 'text/plain',
			params: { name: '=?UTF-8?Q?a?=.txt' },
		});
	});

	it('leaves out a header line that cannot be read', () => {
		const decodeHeader = libmime.decodeHeader.bind(libmime);
		jest.spyOn(libmime, 'decodeHeader').mockImplementation((line) =>
			String(line).startsWith('X-First') ? (undefined as never) : decodeHeader(line),
		);
		expect(parse('X-First: one', 'X-Second: two')).toEqual({ 'x-second': 'two' });
	});

	it('leaves out a header line that is read without a value', () => {
		const decodeHeader = libmime.decodeHeader.bind(libmime);
		jest.spyOn(libmime, 'decodeHeader').mockImplementation((line) =>
			String(line).startsWith('X-First') ? ({ key: 'x-first' } as never) : decodeHeader(line),
		);
		expect(parse('X-First: one', 'X-Second: two')).toEqual({ 'x-second': 'two' });
	});

	it('returns an empty address for an entry that has neither an address nor a group', () => {
		jest.mocked(addressparser).mockReturnValueOnce([{ name: 'Ann' }] as never);
		expect(parse('From: Ann').from).toEqual({
			value: [{ address: '', name: 'Ann' }],
			html: '<span class="mp_address_group"><span class="mp_address_name">Ann</span></span>',
			text: '"Ann"',
		});
	});

	it('uses the real address parser in the other tests of this file', () => {
		expect(jest.isMockFunction(addressparser)).toBe(true);
		expect(parse('To: Bob <b@example.com>').to.value).toEqual([{ address: 'b@example.com', name: 'Bob' }]);
	});
});
