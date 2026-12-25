export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSafeMediaUrl(url: string | null | undefined): string | null {
  return isSafeMediaUrl(url) ? url!.trim() : null;
}

export function extractSafeMediaUrls(
  primaryUrl?: string | null,
  multiUrls?: string[] | null,
  csvUrls?: string | null
): string[] {
  const candidates: string[] = [];
  if (primaryUrl) candidates.push(primaryUrl);
  if (Array.isArray(multiUrls)) candidates.push(...multiUrls);
  if (typeof csvUrls === 'string' && csvUrls.trim()) {
    candidates.push(...csvUrls.split(','));
  }

  const unique = new Set<string>();
  for (const raw of candidates) {
    const safe = getSafeMediaUrl(raw);
    if (safe) unique.add(safe);
  }
  return [...unique];
}
