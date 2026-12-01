export function findBannedWords(text: string, bannedList: string[]): string[] {
  if (!text || !bannedList?.length) return [];
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const raw of bannedList) {
    const phrase = raw.trim().toLowerCase();
    if (!phrase) continue;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lower)) found.push(phrase);
  }
  return found;
}

export function formatCompactNumber(n: number): string {
  if (!n || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}
