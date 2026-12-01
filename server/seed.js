import crypto from 'node:crypto';
import { DEFAULT_BANNED_WORDS } from './bannedWords.js';

export const NICHES = [
  "Women's Health & Cycle",
  'Study & Productivity',
  'Relationships',
  'Books & Self-Improvement',
  'Nutrition & Wellness',
  'Apps & SaaS',
  'Fitness & Habits',
  'Nursing & Healthcare',
  'Quotes & Reading',
  'Finance & Career',
  'Skincare & Beauty',
  'Travel & Lifestyle',
  'Other',
];

// Curated Unsplash photo IDs (loaded through local caching proxy /api/media/proxy for CORS-safe Canvas rendering)
export const STOCK_COLLECTIONS = [
  {
    id: 'stk_cycle_hero',
    title: 'Warm Morning Tea & Citrus',
    tags: ['cycle', 'health', 'wellness', 'morning', 'tea', 'lemon', 'women', 'breakfast'],
    url: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#3a251d', '#7c4d3a'],
  },
  {
    id: 'stk_dark_choc',
    title: 'Dark Chocolate & Berries',
    tags: ['cycle', 'chocolate', 'menstrual', 'food', 'wellness', 'healthy', 'snack'],
    url: 'https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#231715', '#52342c'],
  },
  {
    id: 'stk_matcha',
    title: 'Iced Matcha Latte',
    tags: ['matcha', 'morning', 'wellness', 'cycle', 'aesthetic', 'drink', 'healthy'],
    url: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#213426', '#567859'],
  },
  {
    id: 'stk_salmon_bowl',
    title: 'Nourishing Grain & Salmon Bowl',
    tags: ['food', 'plate', 'cycle', 'nutrition', 'protein', 'lunch', 'dinner', 'healthy'],
    url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#273524', '#697c4b'],
  },
  {
    id: 'stk_avocado_toast',
    title: 'Avocado Sourdough Breakfast',
    tags: ['breakfast', 'food', 'healthy', 'nutrition', 'plate', 'morning', 'avocado'],
    url: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#2c3323', '#6b7556'],
  },
  {
    id: 'stk_warm_soup',
    title: 'Warm Comforting Bowl',
    tags: ['warm', 'cooked', 'cycle', 'menstrual', 'soup', 'food', 'comfort'],
    url: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#3f2518', '#8c5334'],
  },
  {
    id: 'stk_couple_sunset',
    title: 'Couple Walking at Golden Hour',
    tags: ['couple', 'relationship', 'love', 'sunset', 'aesthetic', 'dating', 'gf'],
    url: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#2c2235', '#7b556a'],
  },
  {
    id: 'stk_couple_coffee',
    title: 'Cozy Two Coffee Cups Table',
    tags: ['couple', 'relationship', 'coffee', 'date', 'aesthetic', 'cozy', 'love'],
    url: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#2b201b', '#6d5041'],
  },
  {
    id: 'stk_couple_city',
    title: 'Evening Walk Together',
    tags: ['couple', 'relationship', 'night', 'love', 'city', 'aesthetic', 'plan'],
    url: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#1a1e2e', '#4b4764'],
  },
  {
    id: 'stk_study_desk',
    title: 'Aesthetic Late-Night Study Desk',
    tags: ['study', 'desk', 'grades', 'notes', 'productivity', 'university', 'focus'],
    url: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#1f242d', '#495264'],
  },
  {
    id: 'stk_notebook_pen',
    title: 'Handwritten Study Notes & Coffee',
    tags: ['study', 'notes', 'journal', 'active recall', 'writing', 'productivity'],
    url: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#28231f', '#5d5248'],
  },
  {
    id: 'stk_library',
    title: 'Quiet Sunlit Library',
    tags: ['books', 'study', 'library', 'reading', 'knowledge', 'aesthetic'],
    url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#241c17', '#5f4635'],
  },
  {
    id: 'stk_books_stack',
    title: 'Warm Stack of Books by Window',
    tags: ['books', 'reading', 'habits', 'morning', 'self improvement', 'pages'],
    url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#2a231c', '#6c5a49'],
  },
  {
    id: 'stk_travel_train',
    title: 'Moody Travel Window Seat',
    tags: ['travel', 'quotes', 'life', 'editorial', 'cinema', 'aesthetic', 'journal'],
    url: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#1f2833', '#526575'],
  },
  {
    id: 'stk_phone_app',
    title: 'Minimal Phone on Linen Desk',
    tags: ['app', 'saas', 'phone', 'tech', 'minimal', 'productivity', 'plug'],
    url: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#1a1f29', '#39465e'],
  },
  {
    id: 'stk_walk_morning',
    title: 'Morning Walk in Sunlight',
    tags: ['fitness', 'steps', 'walk', 'habits', 'morning', 'health', 'outdoor'],
    url: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#1f2d27', '#4e6c5e'],
  },
  {
    id: 'stk_hospital_coffee',
    title: 'Early Morning Scrubs & Coffee',
    tags: ['nursing', 'healthcare', 'shift', 'coffee', 'medical', 'work'],
    url: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#192732', '#3a576d'],
  },
  {
    id: 'stk_finance_desk',
    title: 'Minimal Architecture & Calm Desk',
    tags: ['finance', 'career', 'money', 'minimal', 'focus', 'workspace'],
    url: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1080&q=82',
    fallbackGradient: ['#1e2226', '#4a525a'],
  },
];

function makeSvgIcon(bg, fg, symbol) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="30" fill="${bg}"/><text x="64" y="82" text-anchor="middle" font-family="Georgia, serif" font-size="64" font-weight="600" fill="${fg}">${symbol}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function slide(id, imageUrl, fallbackGradient, blocks, opts = {}) {
  return {
    id,
    imageUrl,
    originalImageUrl: opts.originalImageUrl || imageUrl,
    fallbackGradient,
    darken: opts.darken ?? 0.34, // 0, 0.2, 0.35, 0.52, 0.68
    isPlugSlide: Boolean(opts.isPlugSlide),
    plainPaper: Boolean(opts.plainPaper),
    paperBg: opts.paperBg || '#f6f3ec',
    blocks,
  };
}

function textBlock(id, text, x = 50, y = 28, opts = {}) {
  return {
    id,
    text,
    x,
    y,
    width: opts.width ?? 82,
    fontSize: opts.fontSize ?? 44,
    fontFamily: opts.fontFamily ?? 'Inter',
    style: opts.style ?? 'outline', // outline | shadow | plain | pill
    color: opts.color ?? '#ffffff',
    bgColor: opts.bgColor ?? '#111111',
    align: opts.align ?? 'center',
    fontWeight: opts.fontWeight ?? 700,
  };
}

export function createInitialData() {
  const now = new Date();
  const iso = (daysOffset = 0, hour = 18, minute = 30) => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysOffset);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  const products = [
    {
      id: 'prod_sola',
      name: 'Sola',
      url: 'https://solacycle.app',
      niche: "Women's Health & Cycle",
      brief:
        'Cycle-synced nutrition and daily symptom tracker for women. Gives simple 3-ingredient meal ideas and gentle workouts matched to your current phase without clinical jargon.',
      iconUrl: makeSvgIcon('#b85c4a', '#fff7f2', 'S'),
      mentionMode: 'both', // both | name | logo | none
      pinterestKeywords: ['warm breakfast bowl', 'matcha morning light', 'dark chocolate berries', 'cozy herbal tea'],
      screenshots: [STOCK_COLLECTIONS[14].url],
      createdAt: iso(-12, 10, 0),
    },
    {
      id: 'prod_duet',
      name: 'Duet',
      url: 'https://duetapp.co',
      niche: 'Relationships',
      brief:
        'Shared daily check-in and date-night planner for couples. Helps partners communicate plans clearly, keep small promises, and stay close during busy weeks.',
      iconUrl: makeSvgIcon('#25334a', '#f2f6ff', 'D'),
      mentionMode: 'both',
      pinterestKeywords: ['couple sunset walk', 'two coffee cups cafe', 'evening city date', 'cozy dinner table'],
      screenshots: [STOCK_COLLECTIONS[14].url],
      createdAt: iso(-9, 14, 0),
    },
    {
      id: 'prod_flashquest',
      name: 'Flashquest',
      url: 'https://flashquest.study',
      niche: 'Study & Productivity',
      brief:
        'Active-recall flashcard app that turns lecture notes and PDFs into 5-minute daily quizzes so students actually remember what they read.',
      iconUrl: makeSvgIcon('#2d5a47', '#f0faf4', 'F'),
      mentionMode: 'both',
      pinterestKeywords: ['late night study desk', 'handwritten notes coffee', 'sunlit university library'],
      screenshots: [STOCK_COLLECTIONS[14].url],
      createdAt: iso(-6, 9, 0),
    },
  ];

  const blueprints = [
    {
      id: 'bp_cycle_eat',
      title: 'How to eat for each phase of your cycle',
      hook: 'How to eat for each phase of your cycle >>>',
      account: '@her.cycle',
      niche: "Women's Health & Cycle",
      views: 2400000,
      likes: 318000,
      saves: 412000,
      comments: 3912,
      multiplier: '8×',
      totalPatternViews: '6.8M',
      isYours: false,
      isFavorite: true,
      formatNotes: '8-word practical hook with >>> arrow, followed by 1 card per phase with 3 concrete food items and why each helps.',
      aspectRatio: '3:4',
      slides: [
        slide('bps_1', STOCK_COLLECTIONS[0].url, STOCK_COLLECTIONS[0].fallbackGradient, [
          textBlock('tb_1', 'How to eat for each phase of\nyour cycle\n>>>', 50, 44, { fontSize: 54, style: 'outline' }),
        ], { darken: 0.35 }),
        slide('bps_2', STOCK_COLLECTIONS[1].url, STOCK_COLLECTIONS[1].fallbackGradient, [
          textBlock('tb_2a', 'Menstrual Phase (Days 1–5)\nReach for >>>', 50, 18, { fontSize: 40, style: 'pill', bgColor: '#1a1412', color: '#fff8f0' }),
          textBlock('tb_2b', '• Iron-Rich Bowls\nTop up iron lost while you bleed\n\n• Dark Chocolate\nMagnesium for cramps & calmer mood\n\n• Warm, Cooked Meals\nEasier to digest when bloated', 50, 58, { fontSize: 33, style: 'shadow', align: 'left', width: 84 }),
        ], { darken: 0.52 }),
        slide('bps_3', STOCK_COLLECTIONS[2].url, STOCK_COLLECTIONS[2].fallbackGradient, [
          textBlock('tb_3a', 'Follicular Phase (Days 6–12)\nReach for >>>', 50, 18, { fontSize: 40, style: 'pill', bgColor: '#19291e', color: '#f4fbf6' }),
          textBlock('tb_3b', '• Matcha & Green Tea\nGentle focus as energy climbs\n\n• Fermented Foods\nSupports estrogen metabolism\n\n• Sprouted Seeds & Berries\nLight, crisp fuel for busy mornings', 50, 58, { fontSize: 33, style: 'shadow', align: 'left', width: 84 }),
        ], { darken: 0.52 }),
        slide('bps_4', STOCK_COLLECTIONS[3].url, STOCK_COLLECTIONS[3].fallbackGradient, [
          textBlock('tb_4a', 'Ovulatory Phase (Days 13–16)\nReach for >>>', 50, 18, { fontSize: 40, style: 'pill', bgColor: '#232b1c', color: '#ffffff' }),
          textBlock('tb_4b', '• Cruciferous Greens\nBroccoli & spinach keep skin clear\n\n• Raw Crisp Salads & Salmon\nCooling anti-inflammatory meals\n\n• Plenty of Lemon Water\nStay hydrated at peak energy', 50, 58, { fontSize: 33, style: 'shadow', align: 'left', width: 84 }),
        ], { darken: 0.52 }),
        slide('bps_5', STOCK_COLLECTIONS[5].url, STOCK_COLLECTIONS[5].fallbackGradient, [
          textBlock('tb_5a', 'Luteal Phase (Days 17–28)\nReach for >>>', 50, 18, { fontSize: 40, style: 'pill', bgColor: '#311e14', color: '#fff6ee' }),
          textBlock('tb_5b', '• Slow Carbs (Sweet Potato, Oats)\nStops the 4pm sugar crash\n\n• Cinnamon & Roasted Veg\nWarming & steadies blood sugar\n\n• Pumpkin Seeds & Walnuts\nExtra B6 + magnesium before period', 50, 58, { fontSize: 33, style: 'shadow', align: 'left', width: 84 }),
        ], { darken: 0.52 }),
      ],
    },
    {
      id: 'bp_love_gf',
      title: 'how to love ur anxious partner',
      hook: 'how to love ur anxious gf',
      account: '@coupley.notes',
      niche: 'Relationships',
      views: 2700000,
      likes: 388000,
      saves: 295000,
      comments: 5120,
      multiplier: '6×',
      totalPatternViews: '5.4M',
      isYours: false,
      isFavorite: true,
      formatNotes: 'Lowercase, intimate, ultra-specific quoted examples ("home by 7") over candid golden-hour couple photos. High outline contrast.',
      aspectRatio: '3:4',
      slides: [
        slide('bpl_1', STOCK_COLLECTIONS[6].url, STOCK_COLLECTIONS[6].fallbackGradient, [
          textBlock('tl_1', 'how to love ur anxious gf', 50, 27, { fontSize: 52, style: 'outline' }),
        ], { darken: 0.22 }),
        slide('bpl_2', STOCK_COLLECTIONS[7].url, STOCK_COLLECTIONS[7].fallbackGradient, [
          textBlock('tl_2a', '1. tell her the plan.', 50, 22, { fontSize: 46, style: 'outline' }),
          textBlock('tl_2b', '“home by 7”\n“call you after the gym”\n“dinner’s on me tonight”\n\nknowing what comes next is what calms her down.', 50, 60, { fontSize: 35, style: 'outline', width: 84 }),
        ], { darken: 0.36 }),
        slide('bpl_3', STOCK_COLLECTIONS[8].url, STOCK_COLLECTIONS[8].fallbackGradient, [
          textBlock('tl_3a', '2. reassure before she asks.', 50, 22, { fontSize: 44, style: 'outline' }),
          textBlock('tl_3b', 'a two-second text when your day runs late saves her three hours of overthinking.', 50, 58, { fontSize: 36, style: 'outline', width: 82 }),
        ], { darken: 0.38 }),
        slide('bpl_4', STOCK_COLLECTIONS[6].url, STOCK_COLLECTIONS[6].fallbackGradient, [
          textBlock('tl_4a', '3. keep the tiny promises.', 50, 22, { fontSize: 44, style: 'outline' }),
          textBlock('tl_4b', 'grand gestures are nice, but calling when you said you would builds real trust.', 50, 58, { fontSize: 36, style: 'outline', width: 82 }),
        ], { darken: 0.38 }),
      ],
    },
    {
      id: 'bp_study_methods',
      title: 'The study methods that carried my grades',
      hook: 'The study methods that carried my grades this year:',
      account: '@a.study.fren',
      niche: 'Study & Productivity',
      views: 3700000,
      likes: 496000,
      saves: 620000,
      comments: 5233,
      multiplier: '5×',
      totalPatternViews: '4.9M',
      isYours: false,
      isFavorite: false,
      formatNotes: 'Clean headline + structured "Method / Works best for" layout over moody library and desk photography.',
      aspectRatio: '3:4',
      slides: [
        slide('bpst_1', STOCK_COLLECTIONS[9].url, STOCK_COLLECTIONS[9].fallbackGradient, [
          textBlock('ts_1', 'The study methods\nthat carried my grades\nthis year:', 50, 38, { fontSize: 52, style: 'outline' }),
        ], { darken: 0.35 }),
        slide('bpst_2', STOCK_COLLECTIONS[10].url, STOCK_COLLECTIONS[10].fallbackGradient, [
          textBlock('ts_2a', '1. Active recall', 50, 24, { fontSize: 48, style: 'pill', bgColor: '#161b22', color: '#ffffff' }),
          textBlock('ts_2b', 'Close the textbook and write everything you remember on a blank page.\n\nWorks best for:\nHistory · Anatomy · Law', 50, 58, { fontSize: 35, style: 'shadow', width: 84 }),
        ], { darken: 0.45 }),
        slide('bpst_3', STOCK_COLLECTIONS[11].url, STOCK_COLLECTIONS[11].fallbackGradient, [
          textBlock('ts_3a', '2. The 20-minute blurt', 50, 24, { fontSize: 46, style: 'pill', bgColor: '#161b22', color: '#ffffff' }),
          textBlock('ts_3b', 'Check what you missed in red ink. Only re-read the red parts tomorrow.\n\nCuts revision time in half.', 50, 58, { fontSize: 35, style: 'shadow', width: 84 }),
        ], { darken: 0.45 }),
        slide('bpst_4', STOCK_COLLECTIONS[14].url, STOCK_COLLECTIONS[14].fallbackGradient, [
          textBlock('ts_4a', '3. 5-minute phone quizzes', 50, 24, { fontSize: 44, style: 'pill', bgColor: '#161b22', color: '#ffffff' }),
          textBlock('ts_4b', 'Turn lecture slides into short daily reviews on the bus instead of cramming at 2am.', 50, 58, { fontSize: 35, style: 'shadow', width: 84 }),
        ], { darken: 0.45, isPlugSlide: true }),
      ],
    },
    {
      id: 'bp_books_10pages',
      title: '3 Books Worth Your 10 Pages a Day',
      hook: '3 Books Worth Your 10 Pages a Day',
      account: '@words.in.motion',
      niche: 'Books & Self-Improvement',
      views: 418000,
      likes: 52900,
      saves: 88400,
      comments: 861,
      multiplier: '4×',
      totalPatternViews: '4.7M',
      isYours: false,
      isFavorite: false,
      formatNotes: 'Book title + 1-line benefit + rating score (9/10) + concise honest summary over warm bookish photos.',
      aspectRatio: '3:4',
      slides: [
        slide('bpb_1', STOCK_COLLECTIONS[12].url, STOCK_COLLECTIONS[12].fallbackGradient, [
          textBlock('tbk_1', '3 Books Worth Your\n10 Pages a Day', 50, 34, { fontSize: 54, fontFamily: 'Newsreader', style: 'shadow' }),
        ], { darken: 0.36 }),
        slide('bpb_2', STOCK_COLLECTIONS[11].url, STOCK_COLLECTIONS[11].fallbackGradient, [
          textBlock('tbk_2a', 'Atomic Habits — James Clear\n9 / 10', 50, 22, { fontSize: 42, fontFamily: 'Newsreader', style: 'pill', bgColor: '#1f1a16', color: '#fbf7ef' }),
          textBlock('tbk_2b', 'For habits small enough to actually keep.\n\nStack a new habit onto one you already have, make it obvious, and stop waiting for motivation.', 50, 58, { fontSize: 33, style: 'shadow', width: 84 }),
        ], { darken: 0.48 }),
        slide('bpb_3', STOCK_COLLECTIONS[13].url, STOCK_COLLECTIONS[13].fallbackGradient, [
          textBlock('tbk_3a', 'Four Thousand Weeks — Oliver Burkeman\n9.5 / 10', 50, 22, { fontSize: 38, fontFamily: 'Newsreader', style: 'pill', bgColor: '#1f1a16', color: '#fbf7ef' }),
          textBlock('tbk_3b', 'Fixes productivity guilt forever.\n\nYou will never clear your to-do list—pick the 3 things that matter and ignore the rest.', 50, 58, { fontSize: 33, style: 'shadow', width: 84 }),
        ], { darken: 0.48 }),
      ],
    },
    {
      id: 'bp_eat_enough',
      title: '“you look so healthy lately”',
      hook: '“you look so healthy lately” — thanks, i finally eat enough',
      account: '@count.calorie',
      niche: 'Nutrition & Wellness',
      views: 1300000,
      likes: 152000,
      saves: 210000,
      comments: 2706,
      multiplier: '4×',
      totalPatternViews: '3.2M',
      isYours: false,
      isFavorite: false,
      formatNotes: 'Conversational quote opener followed by meal photos annotated with minimalist +nutrient callouts.',
      aspectRatio: '3:4',
      slides: [
        slide('bpe_1', STOCK_COLLECTIONS[4].url, STOCK_COLLECTIONS[4].fallbackGradient, [
          textBlock('te_1', '“you look so healthy lately”\n\nthanks, i finally eat enough', 50, 32, { fontSize: 46, style: 'outline' }),
        ], { darken: 0.25 }),
        slide('bpe_2', STOCK_COLLECTIONS[4].url, STOCK_COLLECTIONS[4].fallbackGradient, [
          textBlock('te_2a', 'breakfast', 24, 16, { fontSize: 40, style: 'outline', align: 'left', width: 45 }),
          textBlock('te_2b', '+antioxidants\n+vitamin c\n+protein\n+fibre\n+healthy fats', 28, 56, { fontSize: 36, style: 'outline', align: 'left', width: 55 }),
        ], { darken: 0.3 }),
        slide('bpe_3', STOCK_COLLECTIONS[3].url, STOCK_COLLECTIONS[3].fallbackGradient, [
          textBlock('te_3a', 'lunch', 24, 16, { fontSize: 40, style: 'outline', align: 'left', width: 45 }),
          textBlock('te_3b', '+omega-3 salmon\n+slow carbs\n+leafy greens\n+olive oil', 28, 56, { fontSize: 36, style: 'outline', align: 'left', width: 55 }),
        ], { darken: 0.34 }),
      ],
    },
    {
      id: 'bp_editorial_notes',
      title: 'Notes to self. (editorial quotes)',
      hook: 'Notes to self.',
      account: '@quiet.pages',
      niche: 'Quotes & Reading',
      views: 905000,
      likes: 127000,
      saves: 194000,
      comments: 1488,
      multiplier: '3×',
      totalPatternViews: '2.6M',
      isYours: false,
      isFavorite: false,
      formatNotes: 'Minimal editorial serif typography on cream paper & cinematic photography.',
      aspectRatio: '3:4',
      slides: [
        slide('bpq_1', STOCK_COLLECTIONS[13].url, STOCK_COLLECTIONS[13].fallbackGradient, [
          textBlock('tq_1', 'Notes to\nself.', 50, 38, { fontSize: 72, fontFamily: 'Newsreader', style: 'shadow' }),
          textBlock('tq_2', '(things worth remembering)', 50, 62, { fontSize: 32, fontFamily: 'Newsreader', style: 'plain', color: '#f3eee4' }),
        ], { darken: 0.42 }),
        slide('bpq_2', '', ['#f6f3ec', '#ebe5d8'], [
          textBlock('tq_3', '“Move slowly enough that you notice when a good day is happening.”', 50, 44, { fontSize: 46, fontFamily: 'Newsreader', style: 'plain', color: '#1d1b18', width: 78 }),
          textBlock('tq_4', '— note 01', 50, 74, { fontSize: 28, fontFamily: 'Newsreader', style: 'plain', color: '#6b655c' }),
        ], { darken: 0, plainPaper: true, paperBg: '#f6f3ec' }),
      ],
    },
    {
      id: 'bp_night_shift',
      title: 'Things that save you on a 12-hour shift',
      hook: 'things that actually save you on a 12-hour night shift',
      account: '@rn.notes',
      niche: 'Nursing & Healthcare',
      views: 1420000,
      likes: 198000,
      saves: 264000,
      comments: 2180,
      multiplier: '5×',
      totalPatternViews: '3.1M',
      isYours: false,
      isFavorite: false,
      formatNotes: 'Practical lived-experience list with zero fluff. High save rate from healthcare workers.',
      aspectRatio: '3:4',
      slides: [
        slide('bpn_1', STOCK_COLLECTIONS[16].url, STOCK_COLLECTIONS[16].fallbackGradient, [
          textBlock('tn_1', 'things that actually save you on a 12-hour night shift', 50, 34, { fontSize: 48, style: 'outline' }),
        ], { darken: 0.34 }),
        slide('bpn_2', STOCK_COLLECTIONS[0].url, STOCK_COLLECTIONS[0].fallbackGradient, [
          textBlock('tn_2', '1. stop drinking coffee at 2am\n\nswitch to cold water + electrolytes or you will stare at your ceiling at 9am.', 50, 44, { fontSize: 38, style: 'outline', width: 82 }),
        ], { darken: 0.44 }),
        slide('bpn_3', STOCK_COLLECTIONS[5].url, STOCK_COLLECTIONS[5].fallbackGradient, [
          textBlock('tn_3', '2. eat a real warm meal at midnight\n\nvending machine snacks make the 4am wall twice as hard.', 50, 44, { fontSize: 38, style: 'outline', width: 82 }),
        ], { darken: 0.44 }),
      ],
    },
    {
      id: 'bp_daily_steps',
      title: 'How I hit 10k steps without thinking',
      hook: 'what actually got me to 10k steps without forcing a workout',
      account: '@pace.daily',
      niche: 'Fitness & Habits',
      views: 2100000,
      likes: 245000,
      saves: 310000,
      comments: 1940,
      multiplier: '4×',
      totalPatternViews: '4.1M',
      isYours: false,
      isFavorite: false,
      formatNotes: 'Low-friction everyday habits paired with sunlit outdoor photography.',
      aspectRatio: '3:4',
      slides: [
        slide('bpf_1', STOCK_COLLECTIONS[15].url, STOCK_COLLECTIONS[15].fallbackGradient, [
          textBlock('tf_1', 'what actually got me to 10k steps without forcing a workout', 50, 32, { fontSize: 48, style: 'outline' }),
        ], { darken: 0.32 }),
        slide('bpf_2', STOCK_COLLECTIONS[15].url, STOCK_COLLECTIONS[15].fallbackGradient, [
          textBlock('tf_2', '1. 15-minute walk right after lunch\n\nthat alone is 1,800 steps and kills the afternoon slump.', 50, 45, { fontSize: 38, style: 'outline', width: 82 }),
        ], { darken: 0.42 }),
        slide('bpf_3', STOCK_COLLECTIONS[17].url, STOCK_COLLECTIONS[17].fallbackGradient, [
          textBlock('tf_3', '2. take phone calls standing up\n\npace around your room during one 20-minute call and you are halfway done.', 50, 45, { fontSize: 38, style: 'outline', width: 82 }),
        ], { darken: 0.45 }),
      ],
    },
  ];

  const research = [
    {
      id: 'res_cycle_food',
      title: 'How to eat for each phase of your cycle >>>',
      account: '@her.cycle',
      niche: "Women's Health & Cycle",
      tiktokUrl: 'https://www.tiktok.com/@her.cycle/photo/742910001',
      views: 2400000,
      likes: 318000,
      saves: 412000,
      commentsCount: 3912,
      slideCount: 5,
      coverImage: STOCK_COLLECTIONS[0].url,
      fallbackGradient: STOCK_COLLECTIONS[0].fallbackGradient,
      blueprintId: 'bp_cycle_eat',
      hookAnalysis: {
        wordCount: 8,
        patternLabel: 'Cycle phases · A food list · 8 words',
        multiplier: '8×',
        patternViews: '6.8M',
        note: 'Opens 3 of their 4 best posts',
        slots: [
          { label: 'Opener', options: ['how to'] },
          { label: 'Action', options: ['eat', 'train', 'sleep'] },
          { label: 'Bridge', options: ['for'] },
          { label: 'Target', options: ['each phase', 'your cycle', 'luteal week'] },
        ],
      },
      topComments: [
        { user: 'mia.rdz', text: 'the dark chocolate one is so real', likes: 4812 },
        { user: 'noor', text: 'part 2 with recipes??', likes: 3960 },
        { user: 'jas_k', text: 'what app is this', likes: 1093 },
        { user: 'elle', text: "recipes pls i'm begging", likes: 870 },
        { user: 'tamsin.w', text: 'saving this for my luteal week', likes: 644 },
        { user: 'kai', text: 'which phase am i in rn lol', likes: 512 },
      ],
      demandInsight: {
        keyword: 'recipes',
        mentions: 214,
        summary: '“recipes” was asked 214 times. Nobody has posted a 3-ingredient phase recipe carousel yet.',
        suggestedPrompt: 'Make a part 2 slideshow with simple 3-ingredient recipes for each phase of your cycle for Sola',
      },
    },
    {
      id: 'res_bpd_love',
      title: 'how to love ur anxious gf',
      account: '@coupley.notes',
      niche: 'Relationships',
      tiktokUrl: 'https://www.tiktok.com/@coupley.notes/photo/742910002',
      views: 2700000,
      likes: 388000,
      saves: 295000,
      commentsCount: 5120,
      slideCount: 5,
      coverImage: STOCK_COLLECTIONS[6].url,
      fallbackGradient: STOCK_COLLECTIONS[6].fallbackGradient,
      blueprintId: 'bp_love_gf',
      hookAnalysis: {
        wordCount: 5,
        patternLabel: 'Direct care guide · Lowercase · 5 words',
        multiplier: '6×',
        patternViews: '5.4M',
        note: 'Huge send-to-partner share rate (4.2% share/view)',
        slots: [
          { label: 'Opener', options: ['how to love'] },
          { label: 'Subject', options: ['ur anxious gf', 'an overthinker', 'someone who shuts down'] },
        ],
      },
      topComments: [
        { user: 'claire.v', text: 'sending this to him immediately', likes: 6210 },
        { user: 'samir', text: 'the "home by 7" part actually works so well', likes: 2490 },
        { user: 'hannah', text: 'do one for long distance pls!!', likes: 1840 },
        { user: 'dev', text: 'what app do you use for shared dates?', likes: 920 },
      ],
      demandInsight: {
        keyword: 'long distance',
        mentions: 168,
        summary: '“long distance” was requested 168 times in the replies. Huge gap for a Duet couple check-in angle.',
        suggestedPrompt: 'Make a lowercase slideshow about how to love a long distance partner with tiny daily habits for Duet',
      },
    },
    {
      id: 'res_study_grades',
      title: 'The study methods that carried my grades this year:',
      account: '@a.study.fren',
      niche: 'Study & Productivity',
      tiktokUrl: 'https://www.tiktok.com/@a.study.fren/photo/742910003',
      views: 3700000,
      likes: 496000,
      saves: 620000,
      commentsCount: 5233,
      slideCount: 6,
      coverImage: STOCK_COLLECTIONS[9].url,
      fallbackGradient: STOCK_COLLECTIONS[9].fallbackGradient,
      blueprintId: 'bp_study_methods',
      hookAnalysis: {
        wordCount: 9,
        patternLabel: 'Proof + colon hook · Saves magnet · 9 words',
        multiplier: '5×',
        patternViews: '4.9M',
        note: '16.7% save rate — highest in Study niche',
        slots: [
          { label: 'Opener', options: ['The study methods', 'The 3 habits'] },
          { label: 'Proof', options: ['that carried my grades', 'that got me a 4.0', 'that saved finals week'] },
        ],
      },
      topComments: [
        { user: 'zoe.med', text: 'does active recall work for pharmacology?', likes: 3120 },
        { user: 'liam', text: 'drop the flashcard app name!!', likes: 2810 },
        { user: 'priya', text: 'need one for studying when you have 3 days left', likes: 1940 },
      ],
      demandInsight: {
        keyword: '3 days left',
        mentions: 142,
        summary: '“cramming / 3 days left” appeared 142 times — strong hook for a 72-hour exam recovery carousel.',
        suggestedPrompt: 'Make a slideshow on how to revise when your exam is in 3 days using active recall and Flashquest',
      },
    },
    {
      id: 'res_books_10',
      title: '3 Books Worth Your 10 Pages a Day',
      account: '@words.in.motion',
      niche: 'Books & Self-Improvement',
      tiktokUrl: 'https://www.tiktok.com/@words.in.motion/photo/742910004',
      views: 418000,
      likes: 52900,
      saves: 88400,
      commentsCount: 861,
      slideCount: 4,
      coverImage: STOCK_COLLECTIONS[12].url,
      fallbackGradient: STOCK_COLLECTIONS[12].fallbackGradient,
      blueprintId: 'bp_books_10pages',
      hookAnalysis: {
        wordCount: 8,
        patternLabel: 'Small commitment · Numbered list · 8 words',
        multiplier: '4×',
        patternViews: '4.7M',
        note: '"10 pages a day" lowers friction vs "read 50 books"',
        slots: [
          { label: 'Count', options: ['3 Books', '4 Books'] },
          { label: 'Commitment', options: ['Worth Your 10 Pages a Day', 'To Read Before Turning 25'] },
        ],
      },
      topComments: [
        { user: 'milo', text: 'do fiction books next!', likes: 1120 },
        { user: 'ava', text: 'short books under 200 pages pls', likes: 980 },
      ],
      demandInsight: {
        keyword: 'under 200 pages',
        mentions: 96,
        summary: 'Readers asked 96 times for short books under 200 pages you can finish in one weekend.',
        suggestedPrompt: 'Make a 4-slide book recommendation slideshow of 3 short books under 200 pages worth your weekend',
      },
    },
  ];

  const slideshows = [
    {
      id: 'ss_sola_cycle',
      title: 'How to eat for each phase of your cycle',
      caption: 'Saving this for every week of the month. Tracked in Sola so you never have to guess which phase you are in. #cyclesyncing #womenshealth #hormonehealth #solaapp',
      productId: 'prod_sola',
      blueprintId: 'bp_cycle_eat',
      niche: "Women's Health & Cycle",
      status: 'draft', // draft | scheduled | sent_to_drafts | posted
      aspectRatio: '3:4',
      mentionMode: 'both',
      isFavorite: true,
      createdAt: iso(-1, 15, 20),
      updatedAt: iso(0, 9, 10),
      slides: [
        slide('s1_1', STOCK_COLLECTIONS[0].url, STOCK_COLLECTIONS[0].fallbackGradient, [
          textBlock('b1_1', 'How to eat for each phase of\nyour cycle\n>>>', 50, 44, { fontSize: 54, style: 'outline' }),
        ], { darken: 0.34, originalImageUrl: STOCK_COLLECTIONS[0].url }),
        slide('s1_2', STOCK_COLLECTIONS[1].url, STOCK_COLLECTIONS[1].fallbackGradient, [
          textBlock('b1_2a', 'Menstrual Phase (Days 1–5)', 50, 17, { fontSize: 40, style: 'pill', bgColor: '#1b1412', color: '#fff8f2' }),
          textBlock('b1_2b', '• Iron-Rich Bowls\nTop up the iron you lose while you bleed\n\n• Dark Chocolate\nMagnesium for cramps & a calmer mood\n\n• Warm, Cooked Meals\nEasy to digest when you feel bloated', 50, 56, { fontSize: 33, style: 'shadow', align: 'left', width: 84 }),
        ], { darken: 0.52, originalImageUrl: STOCK_COLLECTIONS[5].url }),
        slide('s1_3', STOCK_COLLECTIONS[2].url, STOCK_COLLECTIONS[2].fallbackGradient, [
          textBlock('b1_3a', 'Follicular Phase (Days 6–12)', 50, 17, { fontSize: 40, style: 'pill', bgColor: '#1b2b20', color: '#f4fbf6' }),
          textBlock('b1_3b', '• Matcha & Citrus\nClean morning focus as energy climbs\n\n• Avocado & Seeds\nSteady fats to support rising estrogen\n\n• Crisp Greens\nLight meals that keep you moving', 50, 56, { fontSize: 33, style: 'shadow', align: 'left', width: 84 }),
        ], { darken: 0.5, originalImageUrl: STOCK_COLLECTIONS[4].url }),
        slide('s1_4', STOCK_COLLECTIONS[3].url, STOCK_COLLECTIONS[3].fallbackGradient, [
          textBlock('b1_4a', 'Luteal Phase (Days 17–28)', 50, 17, { fontSize: 40, style: 'pill', bgColor: '#301e14', color: '#fff6ee' }),
          textBlock('b1_4b', '• Sweet Potato & Oats\nSlow carbs that stop the 4pm crash\n\n• Salmon & Spinach\nMagnesium + omega-3 to ease cramps\n\n• Cinnamon Tea\nWarming with zero sugar spike', 50, 56, { fontSize: 33, style: 'shadow', align: 'left', width: 84 }),
        ], { darken: 0.52, originalImageUrl: STOCK_COLLECTIONS[3].url }),
        slide('s1_5', STOCK_COLLECTIONS[14].url, STOCK_COLLECTIONS[14].fallbackGradient, [
          textBlock('b1_5a', 'Not sure which phase\nyou’re in today?', 50, 32, { fontSize: 46, style: 'outline' }),
          textBlock('b1_5b', 'Sola shows your daily phase + 3-ingredient meal ideas in 10 seconds.', 50, 62, { fontSize: 34, style: 'pill', bgColor: '#141414', color: '#ffffff', width: 80 }),
        ], { darken: 0.42, isPlugSlide: true }),
      ],
    },
    {
      id: 'ss_duet_one',
      title: "How to know she's the one",
      caption: 'Small quiet signs that matter more than big speeches. Built for couples who keep tiny promises. #relationships #couples #duetapp',
      productId: 'prod_duet',
      blueprintId: 'bp_love_gf',
      niche: 'Relationships',
      status: 'scheduled',
      aspectRatio: '3:4',
      mentionMode: 'both',
      isFavorite: false,
      createdAt: iso(-2, 11, 0),
      updatedAt: iso(-1, 14, 0),
      slides: [
        slide('s2_1', STOCK_COLLECTIONS[6].url, STOCK_COLLECTIONS[6].fallbackGradient, [
          textBlock('b2_1', "how to know she's the one", 50, 28, { fontSize: 52, style: 'outline' }),
        ], { darken: 0.25 }),
        slide('s2_2', STOCK_COLLECTIONS[7].url, STOCK_COLLECTIONS[7].fallbackGradient, [
          textBlock('b2_2', '1. errands feel like a date.\n\ngroceries at 8pm on a Tuesday somehow become the best part of your week.', 50, 48, { fontSize: 38, style: 'outline', width: 82 }),
        ], { darken: 0.36 }),
        slide('s2_3', STOCK_COLLECTIONS[8].url, STOCK_COLLECTIONS[8].fallbackGradient, [
          textBlock('b2_3', '2. silence never feels awkward.\n\nyou can read in the same room for an hour without checking your phone.', 50, 48, { fontSize: 38, style: 'outline', width: 82 }),
        ], { darken: 0.4 }),
        slide('s2_4', STOCK_COLLECTIONS[14].url, STOCK_COLLECTIONS[14].fallbackGradient, [
          textBlock('b2_4', 'we keep our weekly plans and little notes in Duet so life never gets too busy.', 50, 48, { fontSize: 36, style: 'outline', width: 82 }),
        ], { darken: 0.44, isPlugSlide: true }),
      ],
    },
    {
      id: 'ss_flashquest_recall',
      title: 'Study habits that saved finals week',
      caption: 'Stop re-reading highlighter lines. Test yourself in 5 minutes a day. #studytok #activeRecall #finalsweek #flashquest',
      productId: 'prod_flashquest',
      blueprintId: 'bp_study_methods',
      niche: 'Study & Productivity',
      status: 'draft',
      aspectRatio: '3:4',
      mentionMode: 'both',
      isFavorite: false,
      createdAt: iso(-1, 18, 0),
      updatedAt: iso(-1, 18, 0),
      slides: [
        slide('s3_1', STOCK_COLLECTIONS[9].url, STOCK_COLLECTIONS[9].fallbackGradient, [
          textBlock('b3_1', 'The 3 study habits\nthat saved my finals week:', 50, 36, { fontSize: 52, style: 'outline' }),
        ], { darken: 0.35 }),
        slide('s3_2', STOCK_COLLECTIONS[10].url, STOCK_COLLECTIONS[10].fallbackGradient, [
          textBlock('b3_2', '1. Close the notes before you think you’re ready.\n\nStruggling to remember is literally how memory locks in.', 50, 48, { fontSize: 38, style: 'shadow', width: 84 }),
        ], { darken: 0.45 }),
        slide('s3_3', STOCK_COLLECTIONS[11].url, STOCK_COLLECTIONS[11].fallbackGradient, [
          textBlock('b3_3', '2. Review for 5 minutes on the bus.\n\nFlashquest turns lecture PDFs into quick cards so you don’t cram at midnight.', 50, 48, { fontSize: 36, style: 'shadow', width: 84 }),
        ], { darken: 0.45, isPlugSlide: true }),
      ],
    },
  ];

  const accounts = [
    {
      id: 'acc_sola',
      handle: '@sola.cycle',
      displayName: 'Sola',
      productId: 'prod_sola',
      mode: 'simulated', // simulated | oauth
      avatarUrl: makeSvgIcon('#b85c4a', '#fff7f2', 'S'),
      dailyLimit: 5,
      postsToday: 1,
      connectedAt: iso(-10, 12, 0),
      accessToken: '',
      refreshToken: '',
      openId: '',
    },
    {
      id: 'acc_duet',
      handle: '@duet.app',
      displayName: 'Duet',
      productId: 'prod_duet',
      mode: 'simulated',
      avatarUrl: makeSvgIcon('#25334a', '#f2f6ff', 'D'),
      dailyLimit: 5,
      postsToday: 0,
      connectedAt: iso(-8, 12, 0),
      accessToken: '',
      refreshToken: '',
      openId: '',
    },
  ];

  const scheduledPosts = [
    {
      id: 'post_demo_1',
      slideshowId: 'ss_duet_one',
      accountId: 'acc_duet',
      title: "How to know she's the one",
      caption: 'Small quiet signs that matter more than big speeches. #relationships #couples #duetapp',
      scheduledFor: iso(1, 19, 0),
      destination: 'inbox', // inbox | direct
      privacy: 'PUBLIC_TO_EVERYONE', // PUBLIC_TO_EVERYONE | MUTUAL_FOLLOW_FRIENDS | SELF_ONLY
      status: 'scheduled', // scheduled | publishing | posted | sent_to_drafts | failed
      logs: [
        { time: iso(0, 9, 15), level: 'info', message: 'Scheduled for tomorrow at 19:00 via TikTok Content Posting API (Inbox Draft).' },
      ],
      publishId: '',
      createdAt: iso(0, 9, 15),
    },
  ];

  const library = STOCK_COLLECTIONS.slice(0, 8).map((item, idx) => ({
    id: `lib_${item.id}`,
    name: item.title,
    url: item.url,
    source: 'curated',
    tags: item.tags,
    createdAt: iso(-idx - 1, 12, 0),
  }));

  const chats = [
    {
      id: 'chat_welcome',
      title: 'her cycle — food guide',
      productId: 'prod_sola',
      waitingForUser: false,
      createdAt: iso(-1, 15, 0),
      updatedAt: iso(-1, 15, 22),
      messages: [
        {
          id: 'msg_1',
          role: 'user',
          text: "make a slideshow for my women's health app Sola, how to eat for each phase of ur cycle",
          attachments: [],
          pictureSource: 'stock',
          createdAt: iso(-1, 15, 19),
        },
        {
          id: 'msg_2',
          role: 'assistant',
          provider: 'local',
          text: 'Studied `@her.cycle` (2.4M views, 8× pattern lift) and adapted the 5-slide cycle nutrition format for **Sola** — kept the 8-word opener, stripped all banned AI filler words (`0 banned words`), darkened the food photos for crisp contrast, and ended on a clean Sola plug slide.',
          slideshowId: 'ss_sola_cycle',
          researchIds: ['res_cycle_food'],
          createdAt: iso(-1, 15, 20),
        },
      ],
    },
  ];

  return {
    version: 1,
    products,
    blueprints,
    research,
    slideshows,
    library,
    accounts,
    scheduledPosts,
    chats,
    settings: {
      theme: 'light',
      defaultProvider: 'auto', // auto | agy | claude | codex | ollama | lmstudio | builtin
      providerModels: {
        agy: '',
        claude: '',
        codex: '',
        ollama: '',
        lmstudio: '',
      },
      thinkingEffort: 'medium', // low | medium | high
      ollamaUrl: 'http://127.0.0.1:11434',
      lmStudioUrl: 'http://127.0.0.1:1234',
      unsplashAccessKey: '',
      bannedWords: [...DEFAULT_BANNED_WORDS],
      tiktokClientKey: '',
      tiktokClientSecret: '',
      tiktokRedirectUri: 'http://127.0.0.1:41741/api/tiktok/oauth/callback',
      mcpEnabled: true,
      mcpToken: `ss_${crypto.randomBytes(16).toString('hex')}`,
    },
  };
}
