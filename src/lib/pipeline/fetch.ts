import dns from 'node:dns/promises';
import net from 'node:net';

export type FetchFailureCode = 'FETCH_BLOCKED' | 'FETCH_FAILED' | 'INVALID_URL';

export class PipelineFetchError extends Error {
  constructor(public readonly code: FetchFailureCode, message: string) {
    super(message);
    this.name = 'PipelineFetchError';
  }
}

function isPrivateAddress(address: string): boolean {
  if (net.isIPv4(address)) {
    const [a, b] = address.split('.').map(Number);
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a === 0;
  }
  if (net.isIPv6(address)) {
    const normalized = address.toLowerCase();
    return normalized === '::1' || normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80:');
  }
  return true;
}

async function assertPublicHost(hostname: string): Promise<void> {
  if (hostname === 'localhost' || net.isIP(hostname) && isPrivateAddress(hostname)) {
    throw new PipelineFetchError('FETCH_BLOCKED', 'Product host resolves to a private address.');
  }
  const addresses = await dns.lookup(hostname, { all: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new PipelineFetchError('FETCH_BLOCKED', 'Product host resolves to a private address.');
  }
}

export async function fetchPublicHtml(rawUrl: string, options: { timeoutMs?: number; maxBytes?: number } = {}): Promise<{ url: string; html: string }> {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxBytes = options.maxBytes ?? 2_000_000;
  let currentUrl: URL;
  try {
    currentUrl = new URL(rawUrl);
  } catch {
    throw new PipelineFetchError('INVALID_URL', 'Enter a valid product URL.');
  }
  if (!['http:', 'https:'].includes(currentUrl.protocol)) throw new PipelineFetchError('INVALID_URL', 'Only HTTP and HTTPS product URLs are supported.');

  for (let redirects = 0; redirects <= 3; redirects += 1) {
    await assertPublicHost(currentUrl.hostname);
    const response = await fetch(currentUrl, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': 'MyTailorsBot/1.0 (+https://mytailors.io)', Accept: 'text/html,application/xhtml+xml' },
    }).catch((error: unknown) => {
      throw new PipelineFetchError('FETCH_FAILED', error instanceof Error ? error.message : 'Product fetch failed.');
    });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) throw new PipelineFetchError('FETCH_BLOCKED', 'Product redirected without a destination.');
      try { currentUrl = new URL(location, currentUrl); } catch { throw new PipelineFetchError('FETCH_BLOCKED', 'Product redirect was invalid.'); }
      continue;
    }
    if ([403, 429].includes(response.status)) throw new PipelineFetchError('FETCH_BLOCKED', `The store blocked automated access (HTTP ${response.status}).`);
    if (!response.ok) throw new PipelineFetchError('FETCH_FAILED', `Product fetch failed (HTTP ${response.status}).`);
    const length = Number(response.headers.get('content-length') ?? 0);
    if (length > maxBytes) throw new PipelineFetchError('FETCH_BLOCKED', 'Product page is larger than the allowed limit.');
    const text = await response.text();
    if (!text.trim()) throw new PipelineFetchError('FETCH_BLOCKED', 'The store returned an empty product page.');
    if (text.length > maxBytes) throw new PipelineFetchError('FETCH_BLOCKED', 'Product page is larger than the allowed limit.');
    return { url: currentUrl.toString(), html: text };
  }
  throw new PipelineFetchError('FETCH_BLOCKED', 'Too many product redirects.');
}
