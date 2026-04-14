import * as tls from "tls";
import * as net from "net";

export interface SSLCheckResult {
  valid: boolean;
  issuer: string;
  subject: string;
  expiresAt: Date;
  daysRemaining: number;
  serialNumber: string;
  fingerprint: string;
  protocol: string;
  cipher: string;
  error?: string;
}

/**
 * Perform a TLS handshake against a domain and extract certificate details.
 */
export async function checkSSL(
  domain: string,
  port = 443,
  timeoutMs = 10000
): Promise<SSLCheckResult> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host: domain,
        port,
        servername: domain, // SNI
        rejectUnauthorized: false, // We want to inspect even invalid certs
        timeout: timeoutMs,
      },
      () => {
        const cert = socket.getPeerCertificate();
        const cipher = socket.getCipher();
        const protocol = socket.getProtocol();
        const authorized = socket.authorized;

        if (!cert || !cert.valid_to) {
          socket.destroy();
          resolve({
            valid: false,
            issuer: "",
            subject: "",
            expiresAt: new Date(0),
            daysRemaining: 0,
            serialNumber: "",
            fingerprint: "",
            protocol: protocol || "unknown",
            cipher: cipher?.name || "unknown",
            error: "No certificate returned",
          });
          return;
        }

        const expiresAt = new Date(cert.valid_to);
        const now = new Date();
        const daysRemaining = Math.floor(
          (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );

        const issuerStr = cert.issuer
          ? Object.entries(cert.issuer)
              .map(([k, v]) => `${k}=${v}`)
              .join(", ")
          : "Unknown";

        const subjectStr = cert.subject
          ? Object.entries(cert.subject)
              .map(([k, v]) => `${k}=${v}`)
              .join(", ")
          : "Unknown";

        socket.destroy();

        resolve({
          valid: authorized && daysRemaining > 0,
          issuer: issuerStr,
          subject: subjectStr,
          expiresAt,
          daysRemaining,
          serialNumber: cert.serialNumber || "",
          fingerprint: cert.fingerprint || "",
          protocol: protocol || "unknown",
          cipher: cipher?.name || "unknown",
        });
      }
    );

    socket.on("error", (err) => {
      socket.destroy();
      resolve({
        valid: false,
        issuer: "",
        subject: "",
        expiresAt: new Date(0),
        daysRemaining: 0,
        serialNumber: "",
        fingerprint: "",
        protocol: "unknown",
        cipher: "unknown",
        error: err.message,
      });
    });

    socket.on("timeout", () => {
      socket.destroy();
      resolve({
        valid: false,
        issuer: "",
        subject: "",
        expiresAt: new Date(0),
        daysRemaining: 0,
        serialNumber: "",
        fingerprint: "",
        protocol: "unknown",
        cipher: "unknown",
        error: "Connection timed out",
      });
    });
  });
}

/**
 * Determine alert severity based on days remaining.
 */
export function getSSLAlertSeverity(
  daysRemaining: number
): "critical" | "warning" | "info" | null {
  if (daysRemaining <= 7) return "critical";
  if (daysRemaining <= 14) return "warning";
  if (daysRemaining <= 30) return "info";
  return null;
}
