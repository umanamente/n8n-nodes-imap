import { removeContainer } from '../TestUtils/DockerContainer';

export default async function globalTeardown() {
	const id: string | undefined = (global as any).__DOVECOT_CONTAINER_ID__;
	if (id) {
		removeContainer(id);
		delete (global as any).__DOVECOT_CONTAINER_ID__;
		delete process.env.DOVECOT_TEST_IMAP_PORT;
	}
}
