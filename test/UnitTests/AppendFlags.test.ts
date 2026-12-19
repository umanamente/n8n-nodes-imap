import { buildAppendFlags } from '../../nodes/Imap/utils/AppendFlags';

describe('APPEND flags', () => {
	const source = [
		'\\Seen',
		'\\ANSWERED',
		'\\Flagged',
		'\\Deleted',
		'\\Recent',
		'\\Draft',
		'\\Other',
		'$Forwarded',
		'Blue',
	];
	it('applies no implicit flags, including on a downloaded draft', () => {
		expect(buildAppendFlags({}, false, source)).toEqual([]);
		expect(buildAppendFlags({ preserve: 'none' }, true, source)).toEqual(['\\Draft']);
	});

	it('copies only safe system flags unless keywords are explicitly requested', () => {
		expect(buildAppendFlags({ preserve: 'standard' }, false, source)).toEqual([
			'\\Seen',
			'\\Answered',
			'\\Flagged',
		]);
		expect(buildAppendFlags({ preserve: 'keywords' }, true, source)).toEqual([
			'\\Seen',
			'\\Answered',
			'\\Flagged',
			'$Forwarded',
			'Blue',
			'\\Draft',
		]);
	});

	it('supports overrides, mailbox selections, whitespace, removals and case-insensitive deduplication', () => {
		const result = buildAppendFlags(
			{
				preserve: 'keywords',
				'\\Seen': false,
				'\\Flagged': true,
				'\\Deleted': true,
				mailboxKeywords: ['Work', '$label1'],
				setFlags: '  $Label1  \twork   $Forwarded ',
				removeFlags: 'blue $forwarded',
			},
			false,
			source,
		);
		expect(result).toEqual([
			'\\Answered',
			'\\Flagged',
			'\\Deleted',
			'work',
			'$Label1',
			'$Forwarded',
		]);
	});

	it.each([undefined, null, 'a', [1]])('requires an array when preserving (%s)', (value) => {
		expect(() => buildAppendFlags({ preserve: 'standard' }, false, value)).toThrow(/Include Flags/);
	});

	it('rejects malformed expression results instead of adding individual characters', () => {
		expect(() => buildAppendFlags({ mailboxKeywords: 'tag' as any }, false, [])).toThrow(/array/);
		expect(() => buildAppendFlags({ preserve: 'typo' as any }, false, [])).toThrow(/Unknown/);
	});

	it.each([
		'\\Draft',
		'\\Recent',
		'\\Deleted',
		'\\*',
		'*',
		'a(b',
		'x%',
		'a]',
		'a{',
		'"a"',
		'é',
		'a\0',
	])('rejects invalid custom keywords %s', (keyword) => {
		expect(() => buildAppendFlags({ setFlags: keyword }, false, [])).toThrow(/Invalid custom flag/);
		expect(() => buildAppendFlags({ mailboxKeywords: [keyword] }, true, [])).toThrow(
			/Invalid custom flag/,
		);
	});
});
