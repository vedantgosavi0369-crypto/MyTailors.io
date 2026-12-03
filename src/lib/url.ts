const TRACKING_PARAMS = /^(utm_|fbclid$|gclid$|mc_|ref$|tag$|aff_)/i;

export function normalizeProductUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only HTTP and HTTPS product URLs are supported.');
  parsed.hostname = parsed.hostname.toLowerCase();
  parsed.hash = '';
  for (const key of [...parsed.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key)) parsed.searchParams.delete(key);
  }
  parsed.searchParams.sort();
  return parsed.toString().replace(/\/?(?=\?|$)/, '').replace(/\/$/, '');
}
