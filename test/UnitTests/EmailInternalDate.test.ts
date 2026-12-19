import {
	resolveInternalDate,
	serializeInternalDate,
} from '../../nodes/Imap/utils/EmailInternalDate';

describe('IMAP internal dates', () => {
	it('keeps an absent server value distinct from an invalid one', () => {
		expect(serializeInternalDate(undefined)).toBeNull();
		expect(() => serializeInternalDate(new Date(NaN))).toThrow(/invalid internal date/);
		expect(() => serializeInternalDate('31-Feb-2024 00:00:00 +0000')).toThrow(/invalid/);
	});

	it.each([
		new Date('2024-02-29T23:45:00-08:00'),
		'2024-02-29T23:45:00.000-0800',
		'2024-03-01T13:15:00+05:30',
		' 1-Mar-2024 07:45:00 +0000',
	])('normalizes %s to UTC', (value) => {
		expect(serializeInternalDate(value)).toBe('2024-03-01T07:45:00.000Z');
	});

	it.each([null, undefined, '', '  '])('reports missing timestamps (%s)', (value) => {
		expect(() => resolveInternalDate('original', '', value)).toThrow(/Include Internal Date/);
		expect(() => resolveInternalDate('custom', '', value)).toThrow(/required/);
	});

	it.each([
		'2024-02-31T00:00:00Z',
		'2023-02-29T00:00Z',
		'2024-12-01T12:00',
		'2024-12-01T12:00:00+2400',
		'2024-01-01T00:00-0860',
		'2024-13-01T00:00Z',
		'2024-01-01T24:00Z',
		'2024-01-01T00:60Z',
		'2024-01-01T00:00:61Z',
		'garbage',
		0,
		new Date(NaN),
		{},
	])('rejects invalid timestamps (%s)', (value) => {
		expect(() => resolveInternalDate('custom', '', value)).toThrow(/Invalid Custom Date/);
		expect(() => resolveInternalDate('original', '', value)).toThrow(/Invalid original/);
	});

	it('only reads the explicitly requested source', () => {
		expect(resolveInternalDate('server', 'Date: nonsense', 'bad')).toEqual({
			source: 'server',
			date: undefined,
		});
		expect(() => resolveInternalDate('unknown', '')).toThrow(/Unknown/);
	});

	it('reports the date at IMAP precision without changing a supplied Date', () => {
		const input = new Date('2024-03-01T01:02:03.987Z');
		expect(resolveInternalDate('custom', '', input)).toEqual({
			source: 'custom',
			date: new Date('2024-03-01T01:02:03Z'),
		});
		expect(input.getUTCMilliseconds()).toBe(987);
	});
});

describe('If Date Is Missing', () => {
	const content = 'Date: Thu, 29 Feb 2024 23:45 -0800 (PST (UTC-8))\r\n\r\nHello';
	const server = { source: 'server', date: undefined };
	const header = { source: 'header', date: new Date('2024-03-01T07:45:00Z') };
	for (const mode of ['original', 'custom']) {
		it.each([undefined, null, '', ' \t '])(
			'uses the selected fallback for missing ' + mode + ' (%s)',
			(value) => {
				expect(resolveInternalDate(mode, content, value, 'header')).toEqual(header);
				expect(resolveInternalDate(mode, 'Date: bad', value, 'server')).toEqual(server);
			},
		);

		it.each(['server', 'header'])(
			'keeps a valid ' + mode + ' and rejects invalid values with fallback %s',
			(fallback) => {
				const date = new Date('2024-03-02T01:02:03Z');
				expect(resolveInternalDate(mode, 'Date: invalid', date, fallback)).toEqual({
					source: mode,
					date,
				});
				for (const value of [false, 0, '2024-02-31T00:00:00Z', new Date(NaN)]) {
					expect(() => resolveInternalDate(mode, content, value, fallback)).toThrow(/Invalid/);
				}
			},
		);
	}
	it('uses server time for a missing outer header only when explicitly requested', () => {
		const eml = 'Subject: No header\n\nDate: 1 Jan 2020 00:00 GMT';
		expect(resolveInternalDate('header', eml, undefined, 'server')).toEqual(server);
		expect(resolveInternalDate('header', content, undefined, 'server')).toEqual(header);
		expect(() => resolveInternalDate('header', eml, undefined, 'header')).toThrow(/no Date/);
		expect(() => resolveInternalDate('original', eml, null, 'header')).toThrow(/no Date/);
		expect(() => resolveInternalDate('custom', eml, '', 'unknown')).toThrow(/required/);
	});

	it.each([
		'Date: \t\r\n  ',
		'Date: (comment only)',
		'Date: 31 Feb 2024 08:00 UTC',
		'Date: 1 Jan 2025 20:00 GMT\nDate: 2 Jan 2025 20:00 GMT',
		'Date: 1 Jan 2025 20:00 GMT (unclosed',
	])('rejects a present but unusable primary or secondary header (%s)', (field) => {
		expect(() => resolveInternalDate('header', field, undefined, 'server')).toThrow(/Date header/);
		expect(() => resolveInternalDate('custom', field, null, 'header')).toThrow(/Date header/);
	});
});

describe('Date header', () => {
	it('maps pre-2000 two-digit years according to RFC 5322', () => {
		expect(resolveInternalDate('header', 'Date: 1 Jan 99 00:00 GMT').date?.toISOString()).toBe(
			'1999-01-01T00:00:00.000Z',
		);
	});

	it.each([
		'Date: Thu, 29 Feb 2024 23:45:00 -0800 (PST)',
		'dAtE:\tThu,\r\n 29 Feb 2024\r\n\t23:45 -0800',
		'DATE :\n\t1 Mar 24 07:45 GMT',
		'date: 01 MAR 2024 07:45:00 UT',
		'Date: 29 Feb 2024 23:45 PST',
		'Date: 1 Mar 2024 13:15:00 +0530',
		'Date: 1 Mar 2024 01:45:00 -0600 (CST (UTC-6))',
		'Date: 1 Mar 2024 07:45 GMT (first)\r\n\t(second (third (nested)))',
		'Date: 1 Mar 2024 07:45 GMT (escaped \\( and \\) and \\\\)',
		'Date: 1 Mar 2024 07:45 GMT (outer (x\\)y) end)',
		'Date: 1 Mar 2024 07:45 GMT (escaped backslash \\\\)',
	])('accepts %s in text and binary', (field) => {
		const text = 'X-Date: invalid\r\n' + field + '\r\nTo: a@example.test\r\n\r\nDate: bad';
		for (const input of [text, Buffer.from(text)]) {
			expect(resolveInternalDate('header', input).date?.toISOString()).toBe(
				'2024-03-01T07:45:00.000Z',
			);
		}
	});

	it.each(['(outer (inner)', 'unexpected)', '(ends with \\', '(only escaped close\\)', '(a))('])(
		'rejects malformed comment %s even with a fallback',
		(comment) => {
			const field = 'Date: 1 Jan 2025 00:00 GMT ' + comment;
			expect(() => resolveInternalDate('header', field, undefined, 'server')).toThrow(
				/Date header/,
			);
		},
	);

	it('handles deeply nested comments iteratively', () => {
		const comment = '('.repeat(20000) + 'ignored' + ')'.repeat(20000);
		const result = resolveInternalDate('header', 'Date: 1 Jan 2025 00:00 GMT ' + comment);
		expect(result.date).toEqual(new Date('2025-01-01T00:00:00Z'));
	});

	it.each([
		'31 Feb 2024 12:30:00 +0000',
		'1 Jan 2025 00:00',
		'1 Jan 2025 12:30 ABC',
		'1 May 2024 00:00 +0060',
		'date unknown',
		'1 Foo 2025 00:00 GMT',
	])('does not silently use the current time for %s', (value) => {
		expect(() => resolveInternalDate('header', 'Date: ' + value)).toThrow(/invalid Date header/);
	});

	it('recognizes only one top-level field, including with LF endings', () => {
		expect(() =>
			resolveInternalDate('header', 'Subject: hello\n Date: folded\n\nDate: body'),
		).toThrow(/no Date/);
		expect(() => resolveInternalDate('header', 'Date: \t\r\n \t\r\nSubject: x')).toThrow(/empty/);
		expect(() => resolveInternalDate('header', 'Date: x\nDATE: y\n\n')).toThrow(/multiple/);
	});

	it('decodes only the headers of a large binary email', () => {
		const prefix = Buffer.from('Date: 1 Jan 2025 00:15 +0100\r\n\r\n');
		const message = Buffer.concat([prefix, Buffer.alloc(8 * 1024 * 1024, 0xe9)]);
		const decode = jest.spyOn(message, 'toString');
		expect(resolveInternalDate('header', message).date?.toISOString()).toBe(
			'2024-12-31T23:15:00.000Z',
		);
		for (const [, , end] of decode.mock.calls) expect(end).toBeLessThan(prefix.length);
	});
});
