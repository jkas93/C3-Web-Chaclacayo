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
