import { ILoadOptionsFunctions, INodePropertyOptions } from 'n8n-workflow';
import { getImapCredentials } from './CredentialsSelector';
import { ImapFlags, splitCustomFlags } from './EmailFlags';
import { createImapClient } from './ImapUtils';

const transferable = [ImapFlags.Answered, ImapFlags.Flagged, ImapFlags.Seen] as const;

export interface AppendFlags {
	preserve?: 'none' | 'standard' | 'keywords';
	[ImapFlags.Seen]?: boolean;
	[ImapFlags.Answered]?: boolean;
	[ImapFlags.Flagged]?: boolean;
	[ImapFlags.Deleted]?: boolean;
	mailboxKeywords?: string[];
	setFlags?: string;
	removeFlags?: string;
}

// RFC 9051 flag-keyword is an atom. In particular a custom flag cannot inject a
// system flag, bypass the Draft switch, or contain an IMAP list delimiter.
function isKeyword(flag: string): boolean {
	return /^[!-~]+$/.test(flag) && !/[(){"\\%*\]]/.test(flag);
}

export function buildAppendFlags(options: AppendFlags, draft: boolean, source: unknown): string[] {
	const result = new Map<string, string>();
	const add = (flag: string) => result.set(flag.toLowerCase(), flag);
	const checkKeyword = (flag: string) => {
		if (typeof flag !== 'string' || !isKeyword(flag)) {
			throw new Error(
				'Invalid custom flag. Use space-separated IMAP keywords without backslashes or special characters',
			);
		}
	};

	if (options.preserve && options.preserve !== 'none') {
		if (options.preserve !== 'standard' && options.preserve !== 'keywords') {
			throw new Error('Unknown Preserve Original Flags option');
		}
		if (!Array.isArray(source) || !source.every((flag) => typeof flag === 'string')) {
			throw new Error(
				'Expected a flags array on the input item. Enable "Include Flags" in Download as EML',
			);
		}
		for (const flag of source) {
			const standard = transferable.find(
				(candidate) => candidate.toLowerCase() === flag.toLowerCase(),
			);
			if (standard) add(standard);
			else if (options.preserve === 'keywords' && !flag.startsWith('\\')) {
				checkKeyword(flag);
				add(flag);
			}
		}
	}

	// Explicit settings override imported flags. Never inherit Draft, Deleted or Recent.
	for (const flag of [...transferable, ImapFlags.Deleted] as const) {
		if (options[flag] === true) add(flag);
		if (options[flag] === false) result.delete(flag.toLowerCase());
	}
	if (draft) add(ImapFlags.Draft);
	if (options.mailboxKeywords != null && !Array.isArray(options.mailboxKeywords)) {
		throw new Error('Mailbox keywords must be an array of keyword names');
	}
	for (const flag of splitCustomFlags(options.removeFlags ?? '')) {
		checkKeyword(flag);
		result.delete(flag.toLowerCase());
	}
	// Like Set Flags, an explicit addition wins if a keyword occurs in both lists.
	for (const flag of [
		...(options.mailboxKeywords ?? []),
		...splitCustomFlags(options.setFlags ?? ''),
	]) {
		checkKeyword(flag);
		add(flag);
	}
	return [...result.values()];
}

// Only invoked by the editor when the optional keyword picker is used.
// Runtime APPEND works even with write-only access to the destination.
export async function loadMailboxKeywords(
	this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
	const mailbox = this.getNodeParameter('destinationMailbox') as { value?: string } | string;
	const path = typeof mailbox === 'string' ? mailbox : mailbox?.value;
	if (!path) return [];
	const client = createImapClient(await getImapCredentials(this), this.logger);
	try {
		await client.connect();
		const { flags, permanentFlags } = await client.mailboxOpen(path, { readOnly: true });
		const keywords = new Map<string, string>();
		for (const flag of [...(flags ?? []), ...(permanentFlags ?? [])]) {
			if (isKeyword(flag)) keywords.set(flag.toLowerCase(), flag);
		}
		return [...keywords.values()].sort().map((value) => ({ name: value, value }));
	} finally {
		client.close();
	}
}
