import { NextResponse } from "next/server";

const marketplaces: Record<string, string> = {
  "amazon.ae": "AE",
  "amazon.ca": "CA",
  "amazon.co.jp": "JP",
  "amazon.co.uk": "UK",
  "amazon.com": "US",
  "amazon.com.au": "AU",
  "amazon.com.be": "BE",
  "amazon.com.br": "BR",
  "amazon.com.mx": "MX",
  "amazon.com.tr": "TR",
  "amazon.de": "DE",
  "amazon.eg": "EG",
  "amazon.es": "ES",
  "amazon.fr": "FR",
  "amazon.in": "IN",
  "amazon.it": "IT",
  "amazon.nl": "NL",
  "amazon.pl": "PL",
  "amazon.sa": "SA",
  "amazon.se": "SE",
  "amazon.sg": "SG",
};

const userAgent =
  "Mozilla/5.0 (compatible; NetBriefStorePreview/1.0; +https://netbrief.app)";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseStoreUrl(value: string) {
  const withProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
    ? value
    : `https://${value}`;
  const url = new URL(withProtocol);
  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");

  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.username ||
    url.password ||
    (url.port && url.port !== "80" && url.port !== "443") ||
    !Object.hasOwn(marketplaces, hostname)
  ) {
    throw new Error("Enter a valid Amazon storefront or product URL.");
  }

  return { url, hostname, region: marketplaces[hostname] };
}

function decodeHtml(value: string) {
  return value
    .replace(/&#(\d+);/g, (match, code: string) => {
      const codePoint = Number(code);
      return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : match;
    })
    .replace(/&#x([\da-f]+);/gi, (match, code: string) => {
      const codePoint = parseInt(code, 16);
      return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : match;
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function metadataTitle(html: string) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    const property = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (property?.toLowerCase() !== "og:title") continue;
    const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1];
    if (content) return decodeHtml(content);
  }

  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return title ? decodeHtml(title) : "";
}

function cleanStoreName(title: string, hostname: string) {
  const prefix = new RegExp(
    `^Amazon(?:\\.${hostname.slice("amazon.".length).replace(/\./g, "\\.")})?\\s*:\\s*`,
    "i",
  );
  const cleaned = title
    .replace(prefix, "")
    .replace(/\s*[-|]\s*Amazon(?:\.[a-z.]+)?\s*$/i, "")
    .trim();
  return /^online shopping|^amazon(?:\.[a-z.]+)?$/i.test(cleaned)
    ? ""
    : cleaned;
}

function pathStoreSlug(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  const index = parts.findIndex((part) =>
    ["stores", "shops", "brand"].includes(part.toLowerCase()),
  );
  const slug = index >= 0 ? parts[index + 1] : "";
  if (!slug || ["page", "product", "search"].includes(slug.toLowerCase())) {
    return "";
  }

  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug);
  } catch {
    // Keep the literal path segment if a storefront uses malformed escaping.
  }
  return decodedSlug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function fetchPublicHtml(initialUrl: URL) {
  let url = initialUrl;

  for (let redirects = 0; redirects <= 2; redirects += 1) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": userAgent,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.8",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location || redirects === 2) return "";
      const nextUrl = new URL(location, url);
      const nextHostname = nextUrl.hostname.toLowerCase().replace(/^www\./, "");
      if (
        (nextUrl.protocol !== "https:" && nextUrl.protocol !== "http:") ||
        nextUrl.username ||
        nextUrl.password ||
        (nextUrl.port && nextUrl.port !== "80" && nextUrl.port !== "443") ||
        !Object.hasOwn(marketplaces, nextHostname)
      ) {
        return "";
      }
      url = nextUrl;
      continue;
    }

    if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
      return "";
    }
    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > 2_000_000) return "";
    const reader = response.body?.getReader();
    if (!reader) return "";
    const decoder = new TextDecoder();
    let html = "";
    let totalBytes = 0;
    while (totalBytes < 2_000_000) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      html += decoder.decode(value, { stream: true });
    }
    if (totalBytes >= 2_000_000) await reader.cancel();
    return html + decoder.decode();
  }

  return "";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const rawUrl = isRecord(body) ? body.storeUrl : null;
  if (typeof rawUrl !== "string" || rawUrl.trim().length === 0 || rawUrl.length > 2048) {
    return NextResponse.json(
      { error: "A valid Amazon storeUrl is required." },
      { status: 400 },
    );
  }

  try {
    const { url, hostname, region } = parseStoreUrl(rawUrl.trim());
    const sellerId = url.searchParams.get("me")?.trim();
    const slug = pathStoreSlug(url.pathname);
    let html = "";
    try {
      html = await fetchPublicHtml(url);
    } catch {
      // Amazon storefront pages can block automated requests; URL data still provides a useful preview.
    }

    const detectedAsins = Array.from(
      new Set(
        [...url.pathname.matchAll(/\/dp\/([A-Z0-9]{10})(?=[/?#]|$)/gi),
          ...html.matchAll(/\/dp\/([A-Z0-9]{10})(?=[/?#"'&]|$)/gi)]
          .map((match) => match[1].toUpperCase()),
      ),
    );
    const storeName =
      cleanStoreName(metadataTitle(html), hostname) ||
      slug ||
      (sellerId ? `Amazon ${region} Seller ${sellerId}` : `Amazon ${region} Store`);

    return NextResponse.json({
      storeName,
      marketplace: hostname,
      region,
      detectedAsins,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Enter a valid Amazon storefront or product URL.",
      },
      { status: 400 },
    );
  }
}
