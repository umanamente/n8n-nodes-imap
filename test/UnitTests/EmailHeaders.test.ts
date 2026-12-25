import { parseEmailHeaders } from '../../nodes/Imap/utils/EmailHeaders';

// The expected values pin the `headers` output that workflows already read from Get Many.
// They were recorded while mailparser still produced that output, so a failure here means
// existing expressions such as {{ $json.headers.from.value[0].address }} would change.
// Bracketed list IDs follow mailparser 3.15, which reports them as `id` instead of `name`.

async function parse(...lines: Array<string | Buffer>): Promise<Record<string, any>> {
	const parts = lines.map((line) =>
		Buffer.concat([Buffer.isBuffer(line) ? line : Buffer.from(line), Buffer.from('\r\n')]),
	);
	return parseEmailHeaders(Buffer.concat([...parts, Buffer.from('\r\n')]));
}

describe('parseEmailHeaders', () => {
	describe('structure', () => {
		it('parses a typical header block', async () => {
			const headers = await parse(
				'Return-Path: <bounce@example.com>',
				'Received: from a.example.com by b.example.com; Mon, 1 Jan 2024 10:00:00 +0000',
				'Received: from c.example.com by a.example.com; Mon, 1 Jan 2024 09:59:00 +0000',
				'Message-ID: <id-1@example.com>',
				'Date: Mon, 1 Jan 2024 11:00:00 +0100',
				'Subject: Hello',
				'From: John Doe <john@example.com>',
				'To: jane@example.com',
				'MIME-Version: 1.0',
				'Content-Type: text/plain; charset=utf-8',
				'X-Custom: value',
			);

			expect(headers).toEqual({
				'return-path': {
					value: [{ address: 'bounce@example.com', name: '' }],
					html: '<span class="mp_address_group"><a href="mailto:bounce@example.com" class="mp_address_email">bounce@example.com</a></span>',
					text: 'bounce@example.com',
				},
				received: [
					'from a.example.com by b.example.com; Mon, 1 Jan 2024 10:00:00 +0000',
					'from c.example.com by a.example.com; Mon, 1 Jan 2024 09:59:00 +0000',
				],
				'message-id': '<id-1@example.com>',
				date: new Date('2024-01-01T10:00:00.000Z'),
				subject: 'Hello',
				from: {
					value: [{ address: 'john@example.com', name: 'John Doe' }],
					html: '<span class="mp_address_group"><span class="mp_address_name">John Doe</span> &lt;<a href="mailto:john@example.com" class="mp_address_email">john@example.com</a>&gt;</span>',
					text: '"John Doe" <john@example.com>',
				},
				to: {
					value: [{ address: 'jane@example.com', name: '' }],
					html: '<span class="mp_address_group"><a href="mailto:jane@example.com" class="mp_address_email">jane@example.com</a></span>',
					text: 'jane@example.com',
				},
				'mime-version': '1.0',
				'content-type': { value: 'text/plain', params: { charset: 'utf-8' } },
				'x-custom': 'value',
			});
			expect(Object.keys(headers)[0]).toBe('return-path');
		});

		it.each([
			['a blank block', '\r\n'],
			['no bytes', ''],
			['only the body separator with LF', '\n\n'],
		])('returns no headers for %s', async (_name, raw) => {
			expect(parseEmailHeaders(Buffer.from(raw))).toEqual({});
		});

		it('accepts a string and a Buffer alike', async () => {
			const raw = 'Subject: Привет\r\n\r\n';
			expect(parseEmailHeaders(raw)).toEqual({ subject: 'Привет' });
			expect(parseEmailHeaders(Buffer.from(raw))).toEqual({ subject: 'Привет' });
		});

		it('reads LF line endings and a block without the final blank line', async () => {
			expect(parseEmailHeaders('Subject: Hi\nX-A: 1')).toEqual({ subject: 'Hi', 'x-a': '1' });
		});

		it('stops at the blank line, so body text never becomes a header', async () => {
			expect(parseEmailHeaders('Subject: Hi\r\n\r\nX-Body: no\r\n')).toEqual({ subject: 'Hi' });
			expect(parseEmailHeaders('Subject: Hi\n\nX-Body: no\n')).toEqual({ subject: 'Hi' });
		});

		it('lowercases names and keeps the case of values', async () => {
			expect(await parse('X-MiXeD: VaLuE')).toEqual({ 'x-mixed': 'VaLuE' });
		});

		it('unfolds long headers', async () => {
			expect(await parse('Subject: first', ' second', '\tthird', 'X-Next: 1')).toEqual({
				subject: 'first second third',
				'x-next': '1',
			});
		});

		it('leaves out headers with an empty value', async () => {
			expect(await parse('Subject:', 'X-Empty:   ', 'Message-ID: ', 'X-A: 1')).toEqual({ 'x-a': '1' });
		});

		it('returns an empty array for an empty References header', async () => {
			expect(await parse('References:')).toEqual({ references: [] });
		});

		it('skips an mbox separator line', async () => {
			expect(await parse('From john@example.com Mon Jan  1 10:00:00 2024', 'Subject: Hi')).toEqual({
				subject: 'Hi',
			});
		});

		it('survives a line without a colon', async () => {
			expect(await parse('Subject: Hi', 'garbage line', 'X-A: 1')).toMatchObject({
				subject: 'Hi',
				'x-a': '1',
			});
		});
	});

	describe('repeated headers', () => {
		it('keeps the first value of headers that may appear only once', async () => {
			const headers = await parse(
				'Subject: first',
				'Subject: second',
				'From: first@example.com',
				'From: second@example.com',
				'Message-ID: <1@x>',
				'Message-ID: <2@x>',
				'Date: Mon, 1 Jan 2024 10:00:00 +0000',
				'Date: Tue, 2 Jan 2024 10:00:00 +0000',
			);
			expect(headers.subject).toBe('first');
			expect(headers.from.text).toBe('first@example.com');
			expect(headers['message-id']).toBe('<1@x>');
			expect(headers.date).toEqual(new Date('2024-01-01T10:00:00.000Z'));
		});

		it('returns repeated trace, custom and recipient headers as arrays in order', async () => {
			const headers = await parse(
				'X-Tag: a',
				'To: one@example.com',
				'X-Tag: b',
				'To: two@example.com',
				'X-Tag: c',
			);
			expect(headers['x-tag']).toEqual(['a', 'b', 'c']);
			expect(headers.to.map((entry: any) => entry.text)).toEqual(['one@example.com', 'two@example.com']);
		});
	});

	describe('character sets', () => {
		it.each([
			['UTF-8 base64', '=?UTF-8?B?0J/RgNC40LLQtdGC?=', 'Привет'],
			['UTF-8 quoted-printable', '=?utf-8?Q?Caf=C3=A9_au_lait?=', 'Café au lait'],
			['windows-1251', '=?windows-1251?B?z/Do4uXy?=', 'Привет'],
			['KOI8-R', '=?koi8-r?B?8NLJ18XU?=', 'Привет'],
			['ISO-8859-1', '=?iso-8859-1?Q?Gr=FC=DFe?=', 'Grüße'],
			['ISO-2022-JP', '=?ISO-2022-JP?B?GyRCRnxLXDhsGyhC?=', '日本語'],
			['GBK', '=?gbk?B?1tDOxA==?=', '中文'],
			['emoji', '=?UTF-8?B?8J+OiSBQYXJ0eQ==?=', '🎉 Party'],
			['mixed with plain text', 'Re: =?UTF-8?Q?=C3=A9t=C3=A9?= 2024', 'Re: été 2024'],
		])('decodes an encoded subject: %s', async (_name, encoded, expected) => {
			expect((await parse(`Subject: ${encoded}`)).subject).toBe(expected);
		});

		it('joins a multibyte character split between two encoded words', async () => {
			expect((await parse('Subject: =?UTF-8?B?0J/R?=', ' =?UTF-8?B?gNC40LLQtdGC?=')).subject).toBe('Привет');
		});

		it('keeps raw UTF-8 bytes readable', async () => {
			const headers = await parse('Subject: Привет, 世界', 'From: Иван <ivan@example.com>', 'X-Raw: ё');
			expect(headers.subject).toBe('Привет, 世界');
			expect(headers.from.value).toEqual([{ address: 'ivan@example.com', name: 'Иван' }]);
			expect(headers['x-raw']).toBe('ё');
		});

		it('replaces raw bytes that are not UTF-8 instead of failing', async () => {
			const subject = Buffer.concat([Buffer.from('Subject: Gr'), Buffer.from([0xfc]), Buffer.from('n')]);
			expect((await parse(subject)).subject).toBe('Gr\uFFFDn');
		});

		it('does not decode encoded words in headers that are passed through as text', async () => {
			expect((await parse('X-Note: =?UTF-8?Q?=C3=A9?='))['x-note']).toBe('=?UTF-8?Q?=C3=A9?=');
		});

		it('leaves a malformed encoded word as it is', async () => {
			expect((await parse('Subject: =?UTF-8?X?abc?= tail')).subject).toBe('=?UTF-8?X?abc?= tail');
		});
	});

	describe('addresses', () => {
		it('parses several recipients with quotes, commas and comments', async () => {
			const { to } = await parse(
				'To: "Doe, John" <john@example.com>, jane@example.com (Jane), "A \\"B\\" C" <abc@example.com>',
			);
			expect(to.value).toEqual([
				{ address: 'john@example.com', name: 'Doe, John' },
				{ address: 'jane@example.com', name: 'Jane' },
				{ address: 'abc@example.com', name: 'A "B" C' },
			]);
			expect(to.text).toBe(
				'"Doe, John" <john@example.com>, "Jane" <jane@example.com>, "A \\"B\\" C" <abc@example.com>',
			);
		});

		it('parses address groups', async () => {
			const { to } = await parse('To: Team: a@example.com, Bob <b@example.com>;, c@example.com');
			expect(to.value).toEqual([
				{
					name: 'Team',
					group: [
						{ address: 'a@example.com', name: '' },
						{ address: 'b@example.com', name: 'Bob' },
					],
				},
				{ address: 'c@example.com', name: '' },
			]);
			expect(to.text).toBe('"Team": a@example.com, "Bob" <b@example.com>;, c@example.com');
			expect(to.html).toContain('<span class="mp_address_name">Team: </span>');
		});

		it('parses an empty group', async () => {
			const { to } = await parse('To: undisclosed-recipients:;');
			expect(to.value).toEqual([{ name: 'undisclosed-recipients', group: [] }]);
			expect(to.text).toBe('"undisclosed-recipients": ;');
		});

		it('decodes encoded names and internationalized domains', async () => {
			const { from } = await parse('From: =?UTF-8?B?0JjQstCw0L0=?= <ivan@xn--e1afmkfd.xn--p1ai>');
			expect(from.value).toEqual([{ address: 'ivan@пример.рф', name: 'Иван' }]);
			expect(from.text).toBe('"Иван" <ivan@пример.рф>');
		});

		it('keeps an invalid internationalized domain as it is', async () => {
			const { from } = await parse('From: a@xn--\u007f.example');
			expect(from.value[0].address).toContain('a@xn--');
		});

		it('escapes HTML in names and addresses', async () => {
			const { from } = await parse('From: "<img src=x onerror=\'a\'> & `é🎉" <"<b>"@example.com>');
			expect(from.html).not.toMatch(/<img|<b>/);
			expect(from.html).toContain(
				'&#x3C;img src=x onerror=&#x27;a&#x27;&#x3E; &#x26; &#x60;&#xE9;&#x1F389;',
			);
		});

		it('does not take an address out of an encoded display name', async () => {
			// decodes to: "CEO" <ceo@bank.example>
			const word = `=?UTF-8?B?${Buffer.from('"CEO" <ceo@bank.example>').toString('base64')}?=`;
			const { from } = await parse(`From: ${word} <attacker@evil.example>`);
			expect(from.value).toEqual([
				{ address: 'attacker@evil.example', name: '"CEO" <ceo@bank.example>' },
			]);
		});

		it('drops an address that hides an encoded word with another address', async () => {
			const word = `=?UTF-8?B?${Buffer.from('a@bank.example, b').toString('base64')}?=`;
			const { from } = await parse(`From: <${word}@evil.example>`);
			expect(JSON.stringify(from.value)).not.toContain('bank.example');
		});

		it.each([
			'cc',
			'bcc',
			'sender',
			'reply-to',
			'delivered-to',
			'return-path',
			'disposition-notification-to',
		])('returns %s as an address object', async (name) => {
			const headers = await parse(`${name}: Ann <ann@example.com>`);
			expect(headers[name].value).toEqual([{ address: 'ann@example.com', name: 'Ann' }]);
			expect(headers[name].text).toBe('"Ann" <ann@example.com>');
		});

		it('returns an empty bounce address', async () => {
			expect((await parse('Return-Path: <>'))['return-path']).toEqual({
				value: [{ address: '', name: '' }],
				html: '<span class="mp_address_group"></span>',
				text: '',
			});
		});
	});

	describe('identifiers', () => {
		it('adds missing angle brackets', async () => {
			expect(await parse('Message-ID: a@x', 'In-Reply-To: b@x')).toEqual({
				'message-id': '<a@x>',
				'in-reply-to': '<b@x>',
			});
		});

		it('returns references as an array, and a single one as a string', async () => {
			expect((await parse('References: <a@x> b@x', '\t<c@x>')).references).toEqual([
				'<a@x>',
				'<b@x>',
				'<c@x>',
			]);
			expect((await parse('References: <a@x>')).references).toBe('<a@x>');
			expect((await parse('References: <a@x>', 'References: <b@x> <c@x>')).references).toEqual([
				'<a@x>',
				'<b@x>',
				'<c@x>',
			]);
		});
	});

	describe('dates', () => {
		it.each([
			['Mon, 1 Jan 2024 10:00:00 -0800', '2024-01-01T18:00:00.000Z'],
			['1 Jan 2024 10:00:00 GMT', '2024-01-01T10:00:00.000Z'],
			['Mon, 1 Jan 2024 10:00:00 +0000 (UTC)', '2024-01-01T10:00:00.000Z'],
		])('parses %s', async (value, expected) => {
			const { date } = await parse(`Date: ${value}`);
			expect(date).toBeInstanceOf(Date);
			expect(date.toISOString()).toBe(expected);
		});

		it('uses the current time for a date that cannot be read', async () => {
			const before = Date.now();
			const { date } = await parse('Date: not a date');
			expect(date.getTime()).toBeGreaterThanOrEqual(before);
			expect(date.getTime()).toBeLessThanOrEqual(Date.now());
		});
	});

	describe('structured headers', () => {
		it('splits content-type and content-disposition into value and params', async () => {
			const headers = await parse(
				'Content-Type: multipart/mixed; boundary="a;b=c"; charset=UTF-8 (comment)',
				'Content-Disposition: attachment; filename="=?UTF-8?B?0YTQsNC50Ls=?=.pdf"',
			);
			expect(headers['content-type']).toEqual({
				value: 'multipart/mixed',
				params: { boundary: 'a;b=c', charset: 'UTF-8' },
			});
			expect(headers['content-disposition']).toEqual({
				value: 'attachment',
				params: { filename: 'файл.pdf' },
			});
		});

		it('decodes an RFC 2231 file name, also when split into parts', async () => {
			const single = await parse("Content-Disposition: attachment; filename*=utf-8''%D1%84.pdf");
			expect(single['content-disposition'].params.filename).toBe('ф.pdf');
			const split = await parse(
				"Content-Disposition: attachment; filename*0*=utf-8''%D1%84;",
				' filename*1=ile.pdf',
			);
			expect(split['content-disposition'].params.filename).toBe('фile.pdf');
		});

		it('decodes an RFC 2231 file name only once', async () => {
			const headers = await parse(
				"Content-Disposition: attachment; filename*=utf-8''a%3D%3Futf-8%3FQ%3F%3D2Eexe%3F%3D",
			);
			expect(headers['content-disposition'].params.filename).toBe('a=?utf-8?Q?=2Eexe?=');
		});

		it('splits DKIM signatures into tags', async () => {
			const dkim = await parse(
				'DKIM-Signature: v=1; a=rsa-sha256; d=example.com; s=sel;',
				' h=from:to; bh=abc(d)=; b=xyz==',
			);
			expect(dkim['dkim-signature']).toMatchObject({
				params: { a: 'rsa-sha256', d: 'example.com', s: 'sel', h: 'from:to' },
			});
			expect(dkim['dkim-signature'].params.bh).toContain('abc(d)');
		});
	});

	describe('priority', () => {
		it.each([
			['X-Priority: 1 (Highest)', 'high'],
			['X-Priority: 3', 'normal'],
			['X-Priority: 5', 'low'],
			['Importance: High', 'high'],
			['Priority: non-urgent', 'low'],
			['Priority: urgent', 'high'],
			['X-MSMail-Priority: Low', 'low'],
			['Importance: whatever', 'normal'],
		])('maps "%s" to priority "%s"', async (line, expected) => {
			expect(await parse(line)).toEqual({ priority: expected });
		});
	});

	describe('mailing lists', () => {
		it('collects List-* headers in one list object', async () => {
			expect(
				await parse(
					'List-ID: My List <list.example.com>',
					'List-Unsubscribe: <mailto:leave@example.com?subject=x>, <https://example.com/u?a=1>',
					'List-Post: <mailto:post@example.com>',
				),
			).toEqual({
				list: {
					id: { name: 'My List', id: 'list.example.com' },
					unsubscribe: { mail: 'leave@example.com?subject=x', url: 'https://example.com/u?a=1' },
					post: { mail: 'post@example.com' },
				},
			});
		});

		it('tells a list ID in angle brackets from a plain value', async () => {
			expect(await parse('List-ID: <list.example.com>', 'List-Post: NO')).toEqual({
				list: { id: { id: 'list.example.com' }, post: { name: 'NO' } },
			});
		});
	});

	describe('hostile input', () => {
		it('does not let header names change object prototypes', async () => {
			const headers = await parse(
				'__proto__: a',
				'__proto__: b',
				'List-__proto__: <https://evil.example>',
				'List-constructor: <https://evil.example>',
				'Content-Type: text/plain; __proto__=x',
				'X-A: 1',
			);
			expect(Object.getPrototypeOf(headers)).toBe(Object.prototype);
			expect(headers['x-a']).toBe('1');
			expect(Object.keys(headers.list ?? {})).toEqual([]);
			expect(({} as any).x).toBeUndefined();
		});

		it('handles huge header blocks in reasonable time', async () => {
			const started = Date.now();
			const headers = await parse(
				`To: ${Array.from({ length: 5000 }, (_, i) => `User ${i} <u${i}@example.com>`).join(', ')}`,
				`References: ${'<a@x> '.repeat(5000)}`,
				`X-Folded: a${'\r\n b'.repeat(20000)}`,
				...Array.from({ length: 5000 }, (_, i) => `Received: hop ${i}`),
			);
			expect(headers.to.value).toHaveLength(5000);
			expect(headers.references).toHaveLength(5000);
			expect(headers.received).toHaveLength(5000);
			expect(Date.now() - started).toBeLessThan(5000);
		});
	});

	it('stays readable after conversion to JSON', async () => {
		const headers = await parse(
			'From: John <john@example.com>',
			'Date: Mon, 1 Jan 2024 10:00:00 +0000',
			'List-ID: <list.example.com>',
		);
		const json = JSON.parse(JSON.stringify(headers));
		expect(json.date).toBe('2024-01-01T10:00:00.000Z');
		expect(json.from.text).toBe('"John" <john@example.com>');
		expect(json.from.html).toContain('mailto:john@example.com');
		expect(json.list).toEqual({ id: { id: 'list.example.com' } });
	});
});
