export const DEFAULT_BANNED_WORDS = [
  'unlock',
  'game changer',
  'level up',
  'this is your sign',
  'plot twist',
  'elevate',
  'let that sink in',
  'stop scrolling',
  'journey',
  'nobody talks about',
  'read that again',
  'cheat code',
  'hot take',
  'trust me',
  'main character',
  'hack',
  'rent free',
  'era',
  "here's the thing",
  'unpopular opinion',
  'the truth about',
  'lowkey',
  'spoiler',
  'you need to hear this',
  "it's giving",
  'nobody tells you',
  'vibe',
  'pov',
  "what they don't want you to know",
  'no because',
  'energy',
  'transform your',
  'delve',
  'tapestry',
  'seamless',
];

export function detectBannedWords(text, bannedList = DEFAULT_BANNED_WORDS) {
  if (!text || typeof text !== 'string') return [];
  const lower = text.toLowerCase();
  const hits = [];
  for (const phrase of bannedList) {
    const clean = phrase.trim().toLowerCase();
    if (!clean) continue;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      hits.push({ phrase: clean, count: matches.length });
    }
  }
  return hits;
}

export function cleanBannedWords(text, bannedList = DEFAULT_BANNED_WORDS) {
  if (!text || typeof text !== 'string') return text;
  let result = text;
  const replacements = {
    'stop scrolling': '',
    'this is your sign': '',
    'let that sink in': '',
    'read that again': '',
    'nobody talks about': 'people miss',
    'nobody tells you': 'few mention',
    'game changer': 'big help',
    'cheat code': 'shortcut',
    'level up': 'improve',
    'unlock': 'get',
    'elevate': 'improve',
    'hack': 'habit',
    'journey': 'routine',
    'era': 'phase',
    'hot take': '',
    'unpopular opinion': '',
    "here's the thing": '',
    'plot twist': '',
    'trust me': '',
    'you need to hear this': '',
    'the truth about': 'about',
    "what they don't want you to know": '',
    'main character': 'real',
    'rent free': 'all day',
    'lowkey': '',
    'spoiler': '',
    "it's giving": 'feels like',
    'vibe': 'feel',
    'pov': '',
    'no because': '',
    'energy': 'mood',
  };

  for (const phrase of bannedList) {
    const clean = phrase.trim().toLowerCase();
    if (!clean) continue;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b[.,!:]*`, 'gi');
    const rep = replacements[clean] ?? '';
    result = result.replace(regex, rep);
  }
  return result
    .replace(/\s{2,}/g, ' ')
    .replace(/^\s*[,.:;-]\s*/, '')
    .trim();
}
