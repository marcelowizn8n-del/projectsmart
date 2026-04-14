import { resolve, resolveMx, resolveTxt } from "dns/promises";

export interface DNSAuditResult {
  domain: string;
  mx: MXResult;
  spf: SPFResult;
  dkim: DKIMResult;
  dmarc: DMARCResult;
  score: number; // 0-100
}

export interface MXResult {
  found: boolean;
  records: { exchange: string; priority: number }[];
}

export interface SPFResult {
  found: boolean;
  record: string | null;
  lookupCount: number;
  valid: boolean;
  errors: string[];
}

export interface DKIMResult {
  found: boolean;
  selectors: { selector: string; found: boolean }[];
}

export interface DMARCResult {
  found: boolean;
  record: string | null;
  policy: string | null;
  percentage: number | null;
}

/**
 * Full DNS audit: MX, SPF (with lookup counting), DKIM, DMARC
 */
export async function auditDNS(domain: string): Promise<DNSAuditResult> {
  const [mx, spf, dkim, dmarc] = await Promise.all([
    checkMX(domain),
    checkSPF(domain),
    checkDKIM(domain),
    checkDMARC(domain),
  ]);

  const score = calculateScore(mx, spf, dkim, dmarc);

  return { domain, mx, spf, dkim, dmarc, score };
}

async function checkMX(domain: string): Promise<MXResult> {
  try {
    const records = await resolveMx(domain);
    return {
      found: records.length > 0,
      records: records
        .sort((a, b) => a.priority - b.priority)
        .map((r) => ({ exchange: r.exchange, priority: r.priority })),
    };
  } catch {
    return { found: false, records: [] };
  }
}

async function checkSPF(domain: string): Promise<SPFResult> {
  try {
    const txtRecords = await resolveTxt(domain);
    const flat = txtRecords.map((r) => r.join(""));
    const spfRecord = flat.find((r) => r.startsWith("v=spf1"));

    if (!spfRecord) {
      return {
        found: false,
        record: null,
        lookupCount: 0,
        valid: false,
        errors: ["No SPF record found"],
      };
    }

    // Count DNS lookups in SPF record
    // Mechanisms that cause DNS lookups: include, a, mx, ptr, exists, redirect
    const errors: string[] = [];
    let lookupCount = 0;

    const mechanisms = spfRecord.split(/\s+/).slice(1); // skip "v=spf1"
    for (const mech of mechanisms) {
      const mechLower = mech.toLowerCase();
      if (
        mechLower.startsWith("include:") ||
        mechLower.startsWith("a:") ||
        mechLower.startsWith("a/") ||
        mechLower === "a" ||
        mechLower.startsWith("mx:") ||
        mechLower.startsWith("mx/") ||
        mechLower === "mx" ||
        mechLower.startsWith("ptr") ||
        mechLower.startsWith("exists:") ||
        mechLower.startsWith("redirect=")
      ) {
        lookupCount++;
      }

      // Count nested includes recursively (simplified: count include: directives)
      if (mechLower.startsWith("include:")) {
        try {
          const nestedDomain = mech.split(":")[1];
          const nestedLookups = await countSPFLookups(nestedDomain, 0, new Set());
          lookupCount += nestedLookups;
        } catch {
          // Nested lookup failed, still count the include itself
        }
      }
    }

    if (lookupCount > 10) {
      errors.push(
        `SPF exceeds 10 DNS lookup limit (${lookupCount} lookups found)`
      );
    }

    if (mechLower(mechanisms, "ptr")) {
      errors.push("SPF uses deprecated 'ptr' mechanism (RFC 7208 section 5.5)");
    }

    if (!spfRecord.includes("~all") && !spfRecord.includes("-all")) {
      errors.push("SPF record missing restrictive -all or ~all qualifier");
    }

    return {
      found: true,
      record: spfRecord,
      lookupCount,
      valid: lookupCount <= 10 && errors.length === 0,
      errors,
    };
  } catch {
    return {
      found: false,
      record: null,
      lookupCount: 0,
      valid: false,
      errors: ["DNS query failed"],
    };
  }
}

function mechLower(mechanisms: string[], name: string): boolean {
  return mechanisms.some((m) => m.toLowerCase().startsWith(name));
}

async function countSPFLookups(
  domain: string,
  depth: number,
  visited: Set<string>
): Promise<number> {
  if (depth > 5 || visited.has(domain)) return 0;
  visited.add(domain);

  try {
    const txtRecords = await resolveTxt(domain);
    const flat = txtRecords.map((r) => r.join(""));
    const spfRecord = flat.find((r) => r.startsWith("v=spf1"));

    if (!spfRecord) return 0;

    let count = 0;
    const mechanisms = spfRecord.split(/\s+/).slice(1);

    for (const mech of mechanisms) {
      const ml = mech.toLowerCase();
      if (
        ml.startsWith("include:") ||
        ml.startsWith("a:") ||
        ml === "a" ||
        ml.startsWith("mx:") ||
        ml === "mx" ||
        ml.startsWith("ptr") ||
        ml.startsWith("exists:") ||
        ml.startsWith("redirect=")
      ) {
        count++;
      }

      if (ml.startsWith("include:")) {
        const nested = mech.split(":")[1];
        count += await countSPFLookups(nested, depth + 1, visited);
      }
    }

    return count;
  } catch {
    return 0;
  }
}

async function checkDKIM(domain: string): Promise<DKIMResult> {
  // Check common DKIM selectors
  const commonSelectors = [
    "default",
    "google",
    "selector1",
    "selector2",
    "k1",
    "k2",
    "s1",
    "s2",
    "mail",
    "dkim",
    "smtp",
    "mandrill",
    "everlytickey1",
    "everlytickey2",
    "mxvault",
  ];

  const results = await Promise.all(
    commonSelectors.map(async (selector) => {
      try {
        const records = await resolveTxt(`${selector}._domainkey.${domain}`);
        const flat = records.map((r) => r.join(""));
        const hasDkim = flat.some(
          (r) => r.includes("v=DKIM1") || r.includes("k=rsa") || r.includes("p=")
        );
        return { selector, found: hasDkim };
      } catch {
        return { selector, found: false };
      }
    })
  );

  const foundSelectors = results.filter((r) => r.found);

  return {
    found: foundSelectors.length > 0,
    selectors: foundSelectors.length > 0 ? foundSelectors : results.slice(0, 3),
  };
}

async function checkDMARC(domain: string): Promise<DMARCResult> {
  try {
    const records = await resolveTxt(`_dmarc.${domain}`);
    const flat = records.map((r) => r.join(""));
    const dmarcRecord = flat.find((r) => r.startsWith("v=DMARC1"));

    if (!dmarcRecord) {
      return { found: false, record: null, policy: null, percentage: null };
    }

    // Parse policy
    const policyMatch = dmarcRecord.match(/;\s*p=(\w+)/);
    const policy = policyMatch ? policyMatch[1] : null;

    // Parse percentage
    const pctMatch = dmarcRecord.match(/;\s*pct=(\d+)/);
    const percentage = pctMatch ? parseInt(pctMatch[1], 10) : 100;

    return {
      found: true,
      record: dmarcRecord,
      policy,
      percentage,
    };
  } catch {
    return { found: false, record: null, policy: null, percentage: null };
  }
}

function calculateScore(
  mx: MXResult,
  spf: SPFResult,
  dkim: DKIMResult,
  dmarc: DMARCResult
): number {
  let score = 0;

  // MX (20 points)
  if (mx.found) score += 20;

  // SPF (30 points)
  if (spf.found) score += 15;
  if (spf.valid) score += 15;

  // DKIM (25 points)
  if (dkim.found) score += 25;

  // DMARC (25 points)
  if (dmarc.found) score += 15;
  if (dmarc.policy === "reject") score += 10;
  else if (dmarc.policy === "quarantine") score += 5;

  return score;
}
