const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const zones: Record<string, string> = {
	UT: '+0000',
	UTC: '+0000',
	GMT: '+0000',
	Z: '+0000',
	EST: '-0500',
	EDT: '-0400',
	CST: '-0600',
	CDT: '-0500',
	MST: '-0700',
	MDT: '-0600',
	PST: '-0800',
	PDT: '-0700',
};

// Validate wall-clock components before applying the offset. Date.parse alone rolls
// impossible dates (e.g. February 31) into the following month.
function fromParts(
	year: number,
	month: number,
	day: number,
	hour: number,
	minute: number,
	second: number,
	zone: string,
	millis = 0,
): Date | undefined {
	const offset = zones[zone.toUpperCase()] ?? zone.replace(':', '');
	if (!/^[+-]\d{4}$/.test(offset)) return;
	const hours = Number(offset.slice(1, 3));
	const minutes = Number(offset.slice(3));
	if (hours > 23 || minutes > 59 || hour > 23 || minute > 59 || second > 59) return;
	const date = new Date(Date.UTC(year, month, day, hour, minute, second, millis));
	if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day)
		return;
	const offsetMinutes = (hours * 60 + minutes) * (offset[0] === '-' ? -1 : 1);
	date.setUTCMinutes(date.getUTCMinutes() - offsetMinutes);
	return date;
}

function parseTimestamp(value: unknown): Date | undefined {
	if (value instanceof Date) return value;
	if (typeof value !== 'string') return;
	const iso =
		/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?)?(Z|[+-]\d\d:?\d\d)$/i.exec(
			value.trim(),
		);
	if (iso) {
		const [, y, m, d, h, min, s, fraction, zone] = iso;
		return fromParts(
			+y,
			+m - 1,
			+d,
			+h,
			+min,
			Number(s ?? 0),
			zone,
			Number((fraction ?? '').padEnd(3, '0').slice(0, 3)),
		);
	}
	// ImapFlow can return the server's unparsed IMAP date-time string.
	const imap = /^(\d{1,2})-([a-z]{3})-(\d{4}) (\d\d):(\d\d):(\d\d) ([+-]\d{4})$/i.exec(
		value.trim(),
	);
	if (imap) {
		const [, d, m, y, h, min, s, zone] = imap;
		return fromParts(+y, months.indexOf(m.toLowerCase()), +d, +h, +min, +s, zone);
	}
	return undefined;
}

function validDate(date: Date | undefined): date is Date {
	return !!date && date.getUTCFullYear() >= 1000 && date.getUTCFullYear() <= 9999;
}

export function serializeInternalDate(value: Date | string | undefined): string | null {
	if (value == null) return null;
	const date = parseTimestamp(value);
	if (!validDate(date)) throw new Error('The IMAP server returned an invalid internal date');
	return date.toISOString();
}

// Read only outer header lines. Never decode attachments or search the body for a Date field.
function readDateHeader(content: Buffer | string): string | undefined {
	let value: string | undefined;
	let collecting = false;
	let start = 0;
	while (start < content.length) {
		const newline = content.indexOf('\n', start);
		const end = newline === -1 ? content.length : newline;
		const line = (
			typeof content === 'string'
				? content.slice(start, end)
				: content.toString('latin1', start, end)
		).replace(/\r$/, '');
		if (!line) break;
		start = end + 1;
		if (/^[ \t]/.test(line)) {
			if (collecting) value += line;
			continue;
		}
		const match = /^date[ \t]*:/i.exec(line);
		collecting = !!match;
		if (match) {
			if (value !== undefined) throw new Error('The email contains multiple Date headers');
			value = line.slice(match[0].length);
		}
	}
	if (value !== undefined && !value.trim()) throw new Error('The Date header is empty');
	return value;
}

// RFC 5322 comments can nest and contain quoted pairs. Scan iteratively so an
// arbitrarily deep comment cannot exhaust the call stack. Keep token boundaries.
function stripDateComments(field: string): string {
	let result = '';
	let depth = 0;
	for (let i = 0; i < field.length; i++) {
		const char = field[i];
		if (depth > 0 && char === '\\') {
			i++;
		} else if (char === '(') {
			if (depth === 0) result += ' ';
			depth++;
		} else if (char === ')') {
			if (depth === 0) throw new Error('Unmatched closing parenthesis in Date header');
			depth--;
		} else if (depth === 0) {
			result += char;
		}
	}
	if (depth !== 0) throw new Error('Unclosed comment in Date header');
	return result;
}

function parseDateHeader(field: string): Date | undefined {
	// parseEmailHeaders substitutes the current time for invalid dates. Parse the original
	// field instead, including common RFC 5322 zones and time zone comments.
	const value = stripDateComments(field)
		.trim()
		.replace(/[ \t]+/g, ' ');
	const match =
		/^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), ?)?(\d{1,2}) ([a-z]{3}) (\d{2,4}) (\d\d):(\d\d)(?::(\d\d))? ([+-]\d\d:?\d\d|[a-z]{1,3})$/i.exec(
			value,
		);
	if (!match) return;
	const [, d, m, y, h, min, s, zone] = match;
	const year = y.length === 4 ? +y : +y + (y.length === 2 && +y < 50 ? 2000 : 1900);
	return fromParts(year, months.indexOf(m.toLowerCase()), +d, +h, +min, Number(s ?? 0), zone);
}

type ResolvedInternalDate =
	{ source: 'server'; date: undefined } | { source: 'original' | 'custom' | 'header'; date: Date };

const missingDateErrors = {
	original: 'Original internal date is missing. Enable "Include Internal Date" in Download as EML',
	custom: 'Custom Date is required',
	header: 'The email has no Date header',
};

const invalidDateErrors = {
	original: 'Invalid original internal date. Expected a timestamp with a time zone',
	custom: 'Invalid Custom Date. Use an ISO 8601 timestamp with a time zone',
	header: 'The email contains an invalid Date header. Check the date and time zone',
};

export function resolveInternalDate(
	mode: string,
	content: Buffer | string,
	value?: unknown,
	ifMissing = 'error',
): ResolvedInternalDate {
	if (mode === 'server') return { source: 'server', date: undefined };
	if (mode !== 'original' && mode !== 'custom' && mode !== 'header') {
		throw new Error('Unknown internal date source');
	}

	const raw = mode === 'header' ? readDateHeader(content) : value;
	if (raw == null || (typeof raw === 'string' && !raw.trim())) {
		if (ifMissing === 'server') return { source: 'server', date: undefined };
		if (ifMissing === 'header' && mode !== 'header') {
			// Only one fallback is allowed. A missing secondary header must fail.
			return resolveInternalDate('header', content);
		}
		throw new Error(missingDateErrors[mode]);
	}

	const date = mode === 'header' ? parseDateHeader(raw as string) : parseTimestamp(raw);
	if (!validDate(date)) throw new Error(invalidDateErrors[mode]);
	// IMAP date-time has whole-second precision. Never mutate a caller's Date.
	return { source: mode, date: new Date(Math.floor(date.getTime() / 1000) * 1000) };
}
