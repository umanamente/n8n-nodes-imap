import { execFileSync } from 'child_process';

export function docker(args: string[]): string {
	return execFileSync('docker', args, { encoding: 'utf8', timeout: 120000 }).trim();
}

export function publishedPort(containerId: string, containerPort: number): number {
	const binding = docker(['port', containerId, `${containerPort}/tcp`]);
	const match = /^127\.0\.0\.1:(\d+)$/.exec(binding);
	if (!match) throw new Error(`Unexpected Docker port binding: ${binding}`);
	return Number(match[1]);
}

export function removeContainer(containerId: string): void {
	// Operate on the ID returned by our own docker create, including its anonymous volumes.
	docker(['rm', '-f', '-v', containerId]);
}
