export enum ImapFlags {
	Answered = '\\Answered',
	Flagged = '\\Flagged',
	Deleted = '\\Deleted',
	Seen = '\\Seen',
	Draft = '\\Draft',
}

export function splitCustomFlags(input: string): string[] {
	return input.trim().split(/\s+/).filter(Boolean);
}
