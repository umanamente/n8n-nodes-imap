import { randomUUID } from 'crypto';
import { setTimeout } from 'timers/promises';
import { ImapFlow } from 'imapflow';
import { docker, publishedPort, removeContainer } from '../TestUtils/DockerContainer';
import { getDovecotCredentials, shouldSkipDovecotTests } from './credentials';

const image = 'dovecot/dovecot:2.3.21';

async function waitForDovecot() {
	const { host, port, user, password } = getDovecotCredentials('readiness@transfer.test');
	const deadline = Date.now() + 60000;
	let lastError: unknown;
	while (Date.now() < deadline) {
		const client = new ImapFlow({
			host,
			port,
			auth: { user, pass: password },
			secure: false,
			tls: { rejectUnauthorized: false },
			connectionTimeout: 2000,
			greetingTimeout: 2000,
			socketTimeout: 2000,
			logger: false,
		});
		try {
			await client.connect();
			await client.mailboxOpen('INBOX');
			await client.logout();
			return;
		} catch (error) {
			lastError = error;
		} finally {
			client.close();
		}
		await setTimeout(250);
	}
	throw new Error(`Dovecot did not accept an authenticated IMAP session: ${lastError}`);
}

export default async function globalSetup() {
	if (shouldSkipDovecotTests()) return;
	const id = docker([
		'create',
		'--name',
		`n8n-imap-dovecot-${randomUUID()}`,
		'-p',
		'127.0.0.1::143',
		image,
	]);
	try {
		docker(['start', id]);
		process.env.DOVECOT_TEST_IMAP_PORT = String(publishedPort(id, 143));
		await waitForDovecot();
		(global as any).__DOVECOT_CONTAINER_ID__ = id;
		console.log(`Dovecot is ready on IMAP port ${process.env.DOVECOT_TEST_IMAP_PORT}`);
	} catch (error) {
		try {
			console.error(docker(['logs', '--tail', '100', id]));
		} finally {
			removeContainer(id);
			delete process.env.DOVECOT_TEST_IMAP_PORT;
		}
		throw error;
	}
}
