import { domainToUnicode } from 'url';
import { Headers } from '@zone-eu/mailsplit';
import libmime from 'libmime';
import addressparser, { type Address } from 'nodemailer/lib/addressparser';

// Turns a raw header block into the `headers` object of Get Many. The output format is the one
// mailparser (https://github.com/nodemailer/mailparser, MIT) produces, because existing workflows
// read it. mailparser itself also brings an HTML converter that this node has no use for.

const ADDRESS_HEADERS = new Set([
	'from',
	'to',
	'cc',
	'bcc',
	'sender',
	'reply-to',
	'delivered-to',
	'return-path',
	'disposition-notification-to',
]);

const PRIORITY_HEADERS = new Set(['priority', 'x-priority', 'x-msmail-priority', 'importance']);

/** Only the first occurrence counts, as in mail clients. Other repeated headers become arrays. */
const SINGLE_VALUE_HEADERS = new Set([
	'message-id',
	'content-id',
	'from',
	'sender',
	'in-reply-to',
	'reply-to',
	'subject',
	'date',
	'content-disposition',
	'content-type',
	'content-transfer-encoding',
	'priority',
	'mime-version',
	'content-description',
	'precedence',
	'errors-to',
	'disposition-notification-to',
]);

/** Names a sender could use to tamper with the prototype of the result. */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const ENCODED_WORD = /=\?[^?]+\?[BbQq]\?[^?]*\?=/;

export interface ParsedAddress {
	name: string;
	address?: string;
	group?: ParsedAddress[];
}

export interface ParsedAddressHeader {
	value: ParsedAddress[];
	html: string;
	text: string;
}

/**
 * Parses the header block of a message. Anything after the first blank line is ignored.
 */
export function parseEmailHeaders(rawHeaders: Buffer | string): Record<string, unknown> {
	const collected = new Map<string, unknown[]>();
	const list: Record<string, unknown> = {};

	for (const { key, line } of new Headers(cutHeaderBlock(rawHeaders)).getList()) {
		const text = decodeLine(line);

		if (key.startsWith('list-')) {
			const name = key.slice('list-'.length);
			const entry = UNSAFE_KEYS.has(name) ? undefined : parseListHeader(text);
			if (entry) {
				list[name] = entry;
				collected.set('list', [list]);
			}
			continue;
		}

		const name = PRIORITY_HEADERS.has(key) ? 'priority' : key;
		const values = parseHeader(name, text);
		// An empty References header is reported as an empty array, other empty headers are left out
		if (name === '__proto__' || (values.length === 0 && name !== 'references')) continue;

		const existing = collected.get(name);
		if (!existing) {
			collected.set(name, values);
		} else if (!SINGLE_VALUE_HEADERS.has(name)) {
			for (const value of values) existing.push(value);
		}
	}

	const headers: Record<string, unknown> = {};
	for (const [name, values] of collected) {
		headers[name] = values.length === 1 ? values[0] : values;
	}
	return headers;
}

function cutHeaderBlock(rawHeaders: Buffer | string): Buffer {
	// Reading as UTF-8 first replaces bytes that are not valid text
	const text = rawHeaders.toString();
	const blankLine = /(?:^|\n)\r?\n/.exec(text);
	return Buffer.from(blankLine ? text.slice(0, blankLine.index) : text);
}

function decodeLine(line: string): string {
	const value = (libmime.decodeHeader(line)?.value ?? '').toString().trim();
	return Buffer.from(value, 'latin1').toString();
}

/** Returns the values one header line contributes; none if the header is empty. */
function parseHeader(name: string, text: string): unknown[] {
	if (ADDRESS_HEADERS.has(name)) {
		return [parseAddressHeader(text)];
	}

	switch (name) {
		case 'content-type':
		case 'content-disposition':
		case 'dkim-signature':
			return [parseStructuredHeader(name, text)];
		case 'date': {
			const date = new Date(text);
			return [isNaN(date.getTime()) ? new Date() : date];
		}
		case 'priority':
			return [parsePriority(text)];
		case 'references':
			return decodeWords(text).split(/\s+/).filter(Boolean).map(addAngleBrackets);
		case 'message-id':
		case 'in-reply-to': {
			const id = decodeWords(text);
			return id ? [addAngleBrackets(id)] : [];
		}
		case 'subject': {
			const subject = decodeWords(text);
			return subject ? [subject] : [];
		}
		default:
			return text ? [text] : [];
	}
}

function decodeWords(text: string): string {
	try {
		return libmime.decodeWords(text);
	} catch {
		return text;
	}
}

function addAngleBrackets(id: string): string {
	return `${id.startsWith('<') ? '' : '<'}${id}${id.endsWith('>') ? '' : '>'}`;
}

function parseStructuredHeader(name: string, text: string): unknown {
	// "(...)" is a comment in a MIME header, but plain data in a DKIM tag
	const parsed = libmime.parseHeaderValue(text, { stripComments: name !== 'dkim-signature' });
	// RFC 2231 parameters are decoded already, a second pass could change the file name
	const alreadyDecoded = new Set(parsed.decodedParams);

	if (parsed.value) {
		parsed.value = decodeWords(parsed.value);
	}
	for (const param of Object.keys(parsed.params)) {
		if (!alreadyDecoded.has(param)) {
			parsed.params[param] = decodeWords(parsed.params[param]);
		}
	}
	return parsed;
}

function parsePriority(text: string): 'high' | 'normal' | 'low' {
	const value = text.toLowerCase();
	const level = parseInt(value, 10); // "1 (Highest)"
	if (!isNaN(level)) {
		if (level === 3) return 'normal';
		return level > 3 ? 'low' : 'high';
	}
	if (value === 'low' || value === 'non-urgent') return 'low';
	if (value === 'high' || value === 'urgent') return 'high';
	return 'normal';
}

function parseListHeader(text: string): Record<string, string> | undefined {
	const entry: Record<string, string> = {};
	for (const { name, address } of addressparser(text)) {
		if (/^https?:/i.test(name)) {
			entry.url = name;
		} else if (name) {
			// "<list.example.com>" is the ID of the list, a value without brackets is its name
			entry[text.includes(`<${name}>`) ? 'id' : 'name'] = name;
		}

		if (address?.startsWith('mailto:')) {
			entry.mail = address.slice('mailto:'.length);
		} else if (address) {
			entry[address.includes('@') ? 'mail' : 'id'] = address;
		}
	}
	return Object.keys(entry).length > 0 ? entry : undefined;
}

function parseAddressHeader(text: string): ParsedAddressHeader {
	const value = addressparser(text).map(decodeAddress);
	return {
		value,
		html: value.map(formatAddressHtml).join(', '),
		text: value.map(formatAddressText).join(', '),
	};
}

function decodeAddress(entry: Address): ParsedAddress {
	// A decoded name stays a name, even if it looks like an address: "CEO <ceo@bank.example>"
	const name = decodeWords((entry.name || '').trim());
	if (entry.group) {
		return { name, group: entry.group.map(decodeAddress) };
	}
	return { address: decodeMailbox(entry.address ?? ''), name };
}

function decodeMailbox(address: string): string {
	let mailbox = address;
	// RFC 2047 forbids encoded words in an address. Accept one only if it hides nothing else.
	if (ENCODED_WORD.test(mailbox)) {
		mailbox = decodeWords(mailbox);
		if (!/^[^\s@]+@[^\s@]+$/.test(mailbox) || mailbox.includes('=?')) return '';
	}

	const domainStart = mailbox.lastIndexOf('@') + 1;
	const domain = mailbox.slice(domainStart);
	if (domainStart === 0 || !domain.startsWith('xn--')) return mailbox;
	// Label by label, so an invalid one does not affect the others
	const labels = domain
		.split('.')
		.map((label) => (label.startsWith('xn--') && domainToUnicode(label)) || label);
	return mailbox.slice(0, domainStart) + labels.join('.');
}

function formatAddressText({ name, address, group }: ParsedAddress): string {
	const quotedName = name ? `"${name.replace(/["\\]/g, '\\$&')}"` : '';
	if (group) {
		return `${quotedName}${name ? ': ' : ''}${group.map(formatAddressText).join(', ')};`;
	}
	if (!address) return quotedName;
	return name ? `${quotedName} <${address}>` : address;
}

function formatAddressHtml({ name, address, group }: ParsedAddress): string {
	let html = '';
	if (name) {
		html += `<span class="mp_address_name">${escapeHtml(name)}${group ? ': ' : ''}</span>`;
	}
	if (address) {
		const escaped = escapeHtml(address);
		const link = `<a href="mailto:${escaped}" class="mp_address_email">${escaped}</a>`;
		html += name ? ` &lt;${link}&gt;` : link;
	}
	if (group) {
		html += `${group.map(formatAddressHtml).join(', ')};`;
	}
	return `<span class="mp_address_group">${html}</span>`;
}

/** Writes everything except harmless ASCII as a numeric character reference. */
function escapeHtml(text: string): string {
	return text.replace(
		/["&'<>`]|[^\0\n\r\x20-\x7E]/gu,
		(character) => `&#x${character.codePointAt(0)!.toString(16).toUpperCase()};`,
	);
}
