/**
 * Match a file against the HTML `accept` syntax used by the upload inputs.
 * Supports extensions (`.so`), bare extensions (`so`), MIME types
 * (`application/json`) and wildcards (`image/*`). An empty accept allows all.
 */
export function matchesAccept(fileName: string, mimeType: string, accept?: string): boolean {
  if (!accept) return true;
  const entries = accept
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (entries.length === 0) return true;
  const name = fileName.toLowerCase();
  const mime = mimeType.toLowerCase();
  return entries.some((entry) => {
    if (entry.startsWith('.')) return name.endsWith(entry);
    if (entry.includes('/')) {
      if (entry.endsWith('/*')) return mime.startsWith(entry.slice(0, -1));
      return mime === entry;
    }
    return name.endsWith(`.${entry}`);
  });
}
