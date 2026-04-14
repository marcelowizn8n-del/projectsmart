import { Client, type ConnectConfig } from "ssh2";

interface PooledConnection {
  client: Client;
  nodeId: string;
  lastUsed: number;
  busy: boolean;
}

interface SSHNodeConfig {
  nodeId: string;
  host: string;
  port: number;
  username: string;
  privateKey: string;
}

class SSHConnectionPool {
  private connections = new Map<string, PooledConnection>();
  private readonly maxIdleMs = 5 * 60 * 1000; // 5 minutes
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.cleanupInterval = setInterval(() => this.cleanup(), 60_000);
  }

  async getConnection(config: SSHNodeConfig): Promise<Client> {
    const existing = this.connections.get(config.nodeId);

    if (existing && !existing.busy) {
      existing.lastUsed = Date.now();
      existing.busy = true;
      return existing.client;
    }

    const client = await this.createConnection(config);
    this.connections.set(config.nodeId, {
      client,
      nodeId: config.nodeId,
      lastUsed: Date.now(),
      busy: true,
    });

    return client;
  }

  releaseConnection(nodeId: string): void {
    const conn = this.connections.get(nodeId);
    if (conn) {
      conn.busy = false;
      conn.lastUsed = Date.now();
    }
  }

  private createConnection(config: SSHNodeConfig): Promise<Client> {
    return new Promise((resolve, reject) => {
      const client = new Client();

      const connectConfig: ConnectConfig = {
        host: config.host,
        port: config.port,
        username: config.username,
        privateKey: config.privateKey,
        readyTimeout: 10_000,
        keepaliveInterval: 30_000,
        keepaliveCountMax: 3,
        algorithms: {
          kex: [
            "curve25519-sha256",
            "curve25519-sha256@libssh.org",
            "ecdh-sha2-nistp256",
            "ecdh-sha2-nistp384",
            "ecdh-sha2-nistp521",
            "diffie-hellman-group14-sha256",
            "diffie-hellman-group16-sha512",
          ],
          serverHostKey: [
            "ssh-ed25519",
            "rsa-sha2-512",
            "rsa-sha2-256",
          ],
        },
      };

      client.on("ready", () => resolve(client));
      client.on("error", (err) => {
        this.connections.delete(config.nodeId);
        reject(err);
      });
      client.on("end", () => {
        this.connections.delete(config.nodeId);
      });

      client.connect(connectConfig);
    });
  }

  async exec(nodeId: string, command: string): Promise<string> {
    const conn = this.connections.get(nodeId);
    if (!conn) {
      throw new Error(`No connection for node ${nodeId}`);
    }

    return new Promise((resolve, reject) => {
      conn.client.exec(command, (err, stream) => {
        if (err) return reject(err);

        let stdout = "";
        let stderr = "";

        stream.on("data", (data: Buffer) => {
          stdout += data.toString();
        });
        stream.stderr.on("data", (data: Buffer) => {
          stderr += data.toString();
        });
        stream.on("close", (code: number) => {
          if (code !== 0 && stderr) {
            reject(new Error(`Command failed (code ${code}): ${stderr}`));
          } else {
            resolve(stdout);
          }
        });
      });
    });
  }

  async disconnect(nodeId: string): Promise<void> {
    const conn = this.connections.get(nodeId);
    if (conn) {
      conn.client.end();
      this.connections.delete(nodeId);
    }
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [nodeId, conn] of this.connections) {
      if (!conn.busy && now - conn.lastUsed > this.maxIdleMs) {
        conn.client.end();
        this.connections.delete(nodeId);
      }
    }
  }

  async disconnectAll(): Promise<void> {
    for (const [nodeId, conn] of this.connections) {
      conn.client.end();
      this.connections.delete(nodeId);
    }
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }

  getStatus(): { nodeId: string; busy: boolean; idleMs: number }[] {
    const now = Date.now();
    return Array.from(this.connections.values()).map((conn) => ({
      nodeId: conn.nodeId,
      busy: conn.busy,
      idleMs: now - conn.lastUsed,
    }));
  }
}

// Singleton instance
export const sshPool = new SSHConnectionPool();
