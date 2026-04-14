"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Server,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Copy,
  Check,
} from "lucide-react";
import QRCode from "qrcode";

export default function Setup2FAPage() {
  const router = useRouter();
  const [step, setStep] = useState<"generate" | "verify">("generate");
  const [secret, setSecret] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleGenerate() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/setup-2fa", { method: "POST" });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Erro ao gerar 2FA");
        return;
      }

      setSecret(data.secret);

      // Generate QR code data URL
      const qr = await QRCode.toDataURL(data.otpauthUri, {
        width: 250,
        margin: 2,
        color: {
          dark: "#ffffff",
          light: "#00000000",
        },
      });
      setQrDataUrl(qr);
      setStep("verify");
    } catch {
      setError("Erro de conexao");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Codigo invalido");
        setCode("");
        return;
      }

      // Success - redirect to dashboard
      router.push("/kanban");
      router.refresh();
    } catch {
      setError("Erro de conexao");
    } finally {
      setLoading(false);
    }
  }

  function handleCopySecret() {
    navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-8 shadow-lg">
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-foreground">
            Configurar 2FA
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {step === "generate"
              ? "Proteja sua conta com autenticacao de dois fatores"
              : "Escaneie o QR code com seu app autenticador"}
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3">
            <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        {step === "generate" ? (
          <div className="space-y-4">
            <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
              <p>
                A autenticacao de dois fatores (2FA) adiciona uma camada extra
                de seguranca. Voce precisara de um app como:
              </p>
              <ul className="mt-2 list-inside list-disc space-y-1">
                <li>Google Authenticator</li>
                <li>Authy</li>
                <li>1Password</li>
                <li>Bitwarden</li>
              </ul>
            </div>

            <button
              onClick={handleGenerate}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Gerar QR Code
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* QR Code */}
            <div className="flex justify-center">
              <div className="rounded-lg border border-border bg-background p-3">
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="QR Code para 2FA"
                    width={250}
                    height={250}
                  />
                )}
              </div>
            </div>

            {/* Manual entry secret */}
            <div>
              <p className="mb-1 text-xs text-muted-foreground">
                Ou insira manualmente:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded bg-muted px-3 py-2 text-xs font-mono text-foreground break-all">
                  {secret}
                </code>
                <button
                  onClick={handleCopySecret}
                  className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Copiar"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-success" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Verification form */}
            <form onSubmit={handleVerify} className="space-y-3">
              <div>
                <label
                  htmlFor="verify-code"
                  className="mb-1 block text-sm font-medium text-foreground"
                >
                  Codigo de verificacao
                </label>
                <input
                  id="verify-code"
                  type="text"
                  required
                  autoFocus
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, ""))
                  }
                  className="w-full rounded-lg border border-input bg-background px-3 py-3 text-center text-2xl tracking-[0.5em] font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="000000"
                />
              </div>

              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Ativar 2FA
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
