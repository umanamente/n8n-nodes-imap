/**
 * GreenMail Test Utility
 * 
 * Provides utilities for running a GreenMail IMAP server for testing purposes.
 * GreenMail is run in a Docker container for easy setup and teardown.
 * 
 * Usage:
 *   const greenmail = new GreenMailServer();
 *   await greenmail.start();
 *   // ... run tests ...
 *   await greenmail.stop();
 */

import { spawn } from 'child_process';
import { docker, publishedPort, removeContainer } from '../DockerContainer';
import * as net from 'net';
import { GreenmailApi } from './GreenmailApi';
import { createImapClient } from '../../../nodes/Imap/utils/ImapUtils';

export interface GreenMailConfig {
  /** Host to bind GreenMail server to (default: localhost) */
  host?: string;
  /** IMAP port (default: 3143) */
  imapPort?: number;
  /** IMAPS port (default: 3993) */
  imapsPort?: number;
  /** SMTP port (default: 3025) */
  smtpPort?: number;
  /** SMTPS port (default: 3465) */
  smtpsPort?: number;
  /** POP3 port (default: 3110) */
  pop3Port?: number;
  /** POP3S port (default: 3995) */
  pop3sPort?: number;
  /** API server port (default: 8080) */
  apiPort?: number;
  /** Container name for Docker (default: greenmail-test) */
  containerName?: string;
  /** Docker image to use (default: greenmail/standalone:2.1.7) */
  dockerImage?: string;
  /** Startup timeout in milliseconds (default: 10000) */
  startupTimeout?: number;
  /** Enable debug logs from GreenMail container (default: false) */
  enableDebugLogs?: boolean;
  /** Whether to wait for container to fully stop on stop() (default: false) */
  waitContainerStop?: boolean;
}

const getEnvPort = (envName: string, defaultPort: number): number => {
  const envValue = process.env[envName];

  if (!envValue) {
    return defaultPort;
  }

  const port = Number.parseInt(envValue, 10);

  if (!Number.isInteger(port) || port < 1 || port > 65535 || port.toString() !== envValue) {
    throw new Error(`${envName} must be a valid TCP port number between 1 and 65535`);
  }

  return port;
};

/**
 * Get default GreenMail configuration with all required values
 * 
 * @param overrides - Optional config overrides to merge with defaults
 * @returns Complete GreenMailConfig with all required properties
 */
export function getDefaultGreenMailConfig(overrides: GreenMailConfig = {}): Required<GreenMailConfig> {
  return {
    host: overrides.host || 'localhost',
    imapPort: overrides.imapPort ?? getEnvPort('GREENMAIL_IMAP_PORT', 3143),
    imapsPort: overrides.imapsPort ?? getEnvPort('GREENMAIL_IMAPS_PORT', 3993),
    smtpPort: overrides.smtpPort ?? getEnvPort('GREENMAIL_SMTP_PORT', 3025),
    smtpsPort: overrides.smtpsPort ?? getEnvPort('GREENMAIL_SMTPS_PORT', 3465),
    pop3Port: overrides.pop3Port ?? getEnvPort('GREENMAIL_POP3_PORT', 3110),
    pop3sPort: overrides.pop3sPort ?? getEnvPort('GREENMAIL_POP3S_PORT', 3995),
    apiPort: overrides.apiPort ?? getEnvPort('GREENMAIL_API_PORT', 8080),
    containerName: overrides.containerName || 'greenmail-test',
    dockerImage: overrides.dockerImage || 'greenmail/standalone:2.1.7',
    startupTimeout: overrides.startupTimeout || (process.env.GREENMAIL_STARTUP_TIMEOUT ? parseInt(process.env.GREENMAIL_STARTUP_TIMEOUT, 10) : 60000),
    enableDebugLogs: overrides.enableDebugLogs || !!process.env.DEBUG_GREENMAIL,
    waitContainerStop: overrides.waitContainerStop || false,
  };
}

export class GreenMailServer {
  private config: Required<GreenMailConfig>;
  private containerRunning: boolean = false;
  private containerId?: string;
  private apiClient: GreenmailApi;
  logger: any;

  constructor(config: GreenMailConfig = {}) {
    this.config = getDefaultGreenMailConfig(config);
    this.apiClient = new GreenmailApi(this.config);

    if (this.config.enableDebugLogs) {
      this.logger = console;
    } else {
      this.logger = {
        log: () => {},
        info: () => {},
        warn: () => {},
        error: () => {},
        debug: () => {},
      };
    }
  }

  /**
   * Start the GreenMail server in a Docker container.
   * A port of zero requests an ephemeral loopback port from Docker.
   */
  async start(): Promise<void> {
    const greenmailOpts = [
      '-Dgreenmail.setup.test.imap',
      '-Dgreenmail.setup.test.api',
      '-Dgreenmail.hostname=0.0.0.0',
      '-Dgreenmail.auth.disabled=false',
      '-Dgreenmail.verbose',
    ];
    const binding = (hostPort: number, containerPort: number) =>
      `127.0.0.1:${hostPort || ''}:${containerPort}`;
    try {
      this.containerId = docker([
        'create', '--name', this.config.containerName,
        '-p', binding(this.config.imapPort, 3143),
        '-p', binding(this.config.apiPort, 8080),
        '-e', `GREENMAIL_OPTS=${greenmailOpts.join(' ')}`,
        this.config.dockerImage,
      ]);
      docker(['start', this.containerId]);
      this.config.imapPort = publishedPort(this.containerId, 3143);
      this.config.apiPort = publishedPort(this.containerId, 8080);
      this.apiClient = new GreenmailApi(this.config);
      await this.waitForGreenmailServerReady();
      this.containerRunning = true;
    } catch (error) {
      if (this.containerId) {
        try {
          console.error(docker(['logs', '--tail', '100', this.containerId]));
        } finally {
          removeContainer(this.containerId);
          this.containerId = undefined;
        }
      }
      throw error;
    }
  }

  /**
   * Check if a port is accessible by attempting to connect to it
   */
  private async checkPortConnection(port: number, host: string = this.config.host): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      const timeout = 2000; // 2 second timeout for connection attempt

      socket.setTimeout(timeout);
      
      socket.on('connect', () => {
        socket.destroy();
        resolve(true);
      });

      socket.on('timeout', () => {
        socket.destroy();
        resolve(false);
      });

      socket.on('error', () => {
        socket.destroy();
        resolve(false);
      });

      socket.connect(port, host);
    });
  }



  /**
   * Wait for GreenMail server to be fully ready
   * This checks:
   * 1. Port connection is accessible
   * 2. API reports readiness
   * 3. IMAP authentication works
   */
  private async waitForGreenmailServerReady(): Promise<void> {
    const startTime = Date.now();
    const checkInterval = 500; // Check every 500ms

    while (Date.now() - startTime < this.config.startupTimeout) {
      try {
        // Step 1: Check if port is accessible
        const portReady = await this.checkPortConnection(this.config.apiPort);
        
        if (portReady) {
          this.logger.log(`API port ${this.config.apiPort} is accessible.`);
          
          // Step 2: Wait for API readiness
          await this.apiClient.waitForReadiness(15000, 500);
          
          // Step 3: Try IMAP authentication
          const authReady = await this.tryImapAuth();
          
          if (authReady) {
            this.logger.log('IMAP authentication successful. GreenMail server is fully ready.');
            return;
          } else {
            this.logger.log('IMAP authentication failed, retrying...');
          }

        } else {
          this.logger.log(`API port ${this.config.apiPort} not accessible yet, retrying...`);
        }
      } catch (error) {
        // Continue waiting
        this.logger.log(`Error during readiness check: ${error}, retrying...`);
      }

      await this.sleep(checkInterval);
    }

    throw new Error(
      `GreenMail server failed to start within ${this.config.startupTimeout}ms. ` +
      'Try increasing startupTimeout in config, set GREENMAIL_STARTUP_TIMEOUT environment variable (in milliseconds), or check Docker logs.'
    );
  }

  /**
   * Stop the GreenMail server using the ID returned by this instance's docker create.
   */
  async stop(): Promise<void> {
    if (!this.containerId) return;
    if (this.config.enableDebugLogs) console.log(docker(['logs', this.containerId]));
    if (this.config.waitContainerStop) {
      removeContainer(this.containerId);
    } else {
      spawn('docker', ['rm', '-f', '-v', this.containerId], {
        detached: true,
        stdio: 'ignore',
      }).unref();
    }
    this.containerRunning = false;
    this.containerId = undefined;
  }

  /**
   * Reset the GreenMail server (clears all emails and users)
   * Uses the API to reset without restarting the container
   */
  async reset(): Promise<void> {
    if (!this.containerRunning) {
      throw new Error('GreenMail server is not running. Call start() first.');
    }
    
    console.log('Resetting GreenMail server...');
    try {
      await this.apiClient.reset();
      await this.waitForGreenmailServerReady();
    } catch (error) {
      console.error('Failed to reset GreenMail server:', error);
      throw new Error(`Failed to reset GreenMail server: ${error}`);
    }
  }

  /**
   * Get the GreenMail API client
   */
  getApiClient(): GreenmailApi {
    return this.apiClient;
  }

  /**
   * Get the IMAP port (non-TLS)
   */
  getImapPort(): number {
    return this.config.imapPort;
  }

  /** Get the REST API port. */
  getApiPort(): number {
    return this.config.apiPort;
  }

  /**
   * Get the IMAPS port (TLS)
   */
  getImapsPort(): number {
    return this.config.imapsPort;
  }

  /**
   * Get the host
   */
  getHost(): string {
    return this.config.host;
  }

  /**
   * Check if the server is running
   */
  isRunning(): boolean {
    return this.containerRunning;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Try to authenticate with IMAP using the provided credentials
   * 
   * @param credentials - The IMAP credentials to test
   * @returns Promise<boolean> - true if authentication succeeds, false otherwise
   */
  async tryImapAuth(): Promise<boolean> {
    const credentials = this.apiClient.getCredentials("wait-for-auth-test@imap.com");
    // Create a simple logger that doesn't depend on Jest (for global setup/teardown)
    const simpleLogger = {
      info: () => {},
      warn: () => {},
      error: () => {},
      debug: () => {},
    };
    const client = createImapClient(credentials, simpleLogger as any);
    try {
      await client.connect();
      await client.logout();
      return true;
    } catch (error) {
      return false;
    } finally {
      client.close();
    }
  }
}

/**
 * Check if GreenMail tests should be skipped
 * Set environment variable SKIP_GREENMAIL_TESTS=true to skip
 */
export function shouldSkipGreenMailTests(): boolean {
  return process.env.SKIP_GREENMAIL_TESTS === 'true';
}

/**
 * Conditionally describe a test suite that requires GreenMail
 */
export function describeWithGreenMail(name: string, fn: () => void): void {
  if (shouldSkipGreenMailTests()) {
    describe.skip(`${name} (skipped - SKIP_GREENMAIL_TESTS=true)`, fn);
  } else {
    describe(name, fn);
  }
}
