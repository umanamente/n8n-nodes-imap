import {
	ImapCredentialsData,
	DEFAULT_STARTTLS_USAGE,
} from '../../credentials/ImapCredentials.credentials';

export function shouldSkipDovecotTests(): boolean {
	return process.env.SKIP_DOVECOT_TESTS === 'true';
}

export function getDovecotCredentials(user: string): ImapCredentialsData {
	const port = Number(process.env.DOVECOT_TEST_IMAP_PORT);
	if (!port) throw new Error('Dovecot global setup did not publish an IMAP port');
	// The pinned image provides a static password and isolated mail storage per username.
	return {
		host: '127.0.0.1',
		port,
		user,
		password: 'pass',
		tls: false,
		startTLSUsage: DEFAULT_STARTTLS_USAGE,
		allowUnauthorizedCerts: true,
	};
}
