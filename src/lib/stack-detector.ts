export interface StackDetectionResult {
  domain: string;
  technologies: DetectedTech[];
  server: string | null;
  poweredBy: string | null;
  statusCode: number;
  responseTimeMs: number;
}

export interface DetectedTech {
  name: string;
  category: string;
  confidence: "high" | "medium" | "low";
  evidence: string;
}

/**
 * Detect the technology stack of a website by analyzing HTTP headers
 * and HTML content fingerprints.
 */
export async function detectStack(
  domain: string
): Promise<StackDetectionResult> {
  const url = domain.startsWith("http") ? domain : `https://${domain}`;
  const technologies: DetectedTech[] = [];

  const start = Date.now();

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; VPSPanel/1.0; TechDetector)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    return {
      domain,
      technologies: [],
      server: null,
      poweredBy: null,
      statusCode: 0,
      responseTimeMs: Date.now() - start,
    };
  }

  const responseTimeMs = Date.now() - start;
  const headers = response.headers;

  // -- Header-based detection --

  const server = headers.get("server");
  const poweredBy = headers.get("x-powered-by");

  if (server) {
    detectFromHeader(technologies, "server", server);
  }

  if (poweredBy) {
    detectFromHeader(technologies, "x-powered-by", poweredBy);
  }

  // Framework-specific headers
  const headerChecks: [string, string, string][] = [
    ["x-nextjs-cache", "Next.js", "Framework"],
    ["x-vercel-id", "Vercel", "Hosting"],
    ["x-powered-by-plesk", "Plesk", "Hosting"],
    ["x-drupal-cache", "Drupal", "CMS"],
    ["x-generator", "Generator", "CMS"],
    ["x-shopify-stage", "Shopify", "E-commerce"],
    ["x-wix-request-id", "Wix", "Website Builder"],
    ["x-squarespace-vary", "Squarespace", "Website Builder"],
    ["cf-ray", "Cloudflare", "CDN"],
    ["x-amz-cf-id", "AWS CloudFront", "CDN"],
    ["x-fastly-request-id", "Fastly", "CDN"],
    ["x-cache", "Cache Layer", "CDN"],
  ];

  for (const [header, name, category] of headerChecks) {
    const value = headers.get(header);
    if (value) {
      technologies.push({
        name,
        category,
        confidence: "high",
        evidence: `Header: ${header}: ${value}`,
      });
    }
  }

  // -- HTML content fingerprinting --
  try {
    const html = await response.text();
    detectFromHTML(technologies, html);
  } catch {
    // HTML parsing is best-effort
  }

  return {
    domain,
    technologies: dedup(technologies),
    server,
    poweredBy,
    statusCode: response.status,
    responseTimeMs,
  };
}

function detectFromHeader(
  techs: DetectedTech[],
  header: string,
  value: string
) {
  const v = value.toLowerCase();

  const headerPatterns: [RegExp, string, string][] = [
    [/nginx/i, "Nginx", "Web Server"],
    [/apache/i, "Apache", "Web Server"],
    [/litespeed/i, "LiteSpeed", "Web Server"],
    [/caddy/i, "Caddy", "Web Server"],
    [/express/i, "Express.js", "Framework"],
    [/next\.?js/i, "Next.js", "Framework"],
    [/php/i, "PHP", "Language"],
    [/asp\.net/i, "ASP.NET", "Framework"],
    [/gunicorn/i, "Gunicorn", "Web Server"],
    [/uvicorn/i, "Uvicorn", "Web Server"],
    [/openresty/i, "OpenResty", "Web Server"],
    [/cloudflare/i, "Cloudflare", "CDN"],
    [/envoy/i, "Envoy", "Proxy"],
    [/traefik/i, "Traefik", "Proxy"],
  ];

  for (const [pattern, name, category] of headerPatterns) {
    if (pattern.test(value)) {
      techs.push({
        name,
        category,
        confidence: "high",
        evidence: `Header ${header}: ${value}`,
      });
    }
  }
}

function detectFromHTML(techs: DetectedTech[], html: string) {
  const htmlPatterns: [RegExp, string, string, "high" | "medium" | "low"][] = [
    // Frameworks
    [/__next/i, "Next.js", "Framework", "high"],
    [/__nuxt/i, "Nuxt.js", "Framework", "high"],
    [/ng-version/i, "Angular", "Framework", "high"],
    [/data-reactroot/i, "React", "Library", "high"],
    [/_app\.js|_next\/static/i, "Next.js", "Framework", "high"],
    [/gatsby-/i, "Gatsby", "Framework", "medium"],
    [/svelte/i, "Svelte", "Framework", "medium"],
    [/ember/i, "Ember.js", "Framework", "medium"],

    // CMS
    [/wp-content|wordpress/i, "WordPress", "CMS", "high"],
    [/sites\/default\/files/i, "Drupal", "CMS", "high"],
    [/joomla/i, "Joomla", "CMS", "medium"],
    [/ghost-/i, "Ghost", "CMS", "medium"],
    [/content="Hugo/i, "Hugo", "SSG", "high"],
    [/generator.*jekyll/i, "Jekyll", "SSG", "high"],

    // JS Libraries
    [/jquery/i, "jQuery", "Library", "medium"],
    [/bootstrap/i, "Bootstrap", "CSS Framework", "medium"],
    [/tailwindcss|tailwind/i, "Tailwind CSS", "CSS Framework", "medium"],

    // Analytics & Marketing
    [/google-analytics|gtag|ga\(/i, "Google Analytics", "Analytics", "high"],
    [/googletagmanager/i, "Google Tag Manager", "Analytics", "high"],
    [/hotjar/i, "Hotjar", "Analytics", "high"],
    [/facebook.*pixel|fbq\(/i, "Meta Pixel", "Analytics", "high"],

    // E-commerce
    [/shopify/i, "Shopify", "E-commerce", "high"],
    [/woocommerce/i, "WooCommerce", "E-commerce", "high"],
    [/magento/i, "Magento", "E-commerce", "medium"],
  ];

  for (const [pattern, name, category, confidence] of htmlPatterns) {
    if (pattern.test(html)) {
      const match = html.match(pattern);
      techs.push({
        name,
        category,
        confidence,
        evidence: `HTML match: ${match?.[0]?.slice(0, 50)}`,
      });
    }
  }
}

function dedup(techs: DetectedTech[]): DetectedTech[] {
  const seen = new Map<string, DetectedTech>();
  for (const tech of techs) {
    const existing = seen.get(tech.name);
    if (
      !existing ||
      confidenceRank(tech.confidence) > confidenceRank(existing.confidence)
    ) {
      seen.set(tech.name, tech);
    }
  }
  return Array.from(seen.values());
}

function confidenceRank(c: "high" | "medium" | "low"): number {
  return c === "high" ? 3 : c === "medium" ? 2 : 1;
}
