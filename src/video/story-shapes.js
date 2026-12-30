'use strict';

// Original story shapes. A shape is a reusable narrative skeleton (not a
// template of on-screen text); the planner and a text LLM choose one that fits
// the material so episodes do not all share the same structure.

const SHAPES = {
  journey: {
    id: 'journey', label: { en: 'Journey', fa: 'سفر' },
    summary: 'A character sets out, faces obstacles, changes, and returns with something new.',
    beats: ['ordinary world', 'call to go', 'first obstacle', 'help or tool', 'low point', 'new approach', 'return changed'],
    keywords: ['journey', 'travel', 'road', 'trip', 'quest', 'adventure', 'سفر', 'راه', 'ماجرا', 'سفرنامه']
  },
  mystery: {
    id: 'mystery', label: { en: 'Mystery', fa: 'راز و معما' },
    summary: 'A clue appears, hypotheses are tested, the hidden cause is revealed and explained.',
    beats: ['quiet normal', 'strange clue', 'first guess', 'false trail', 'key observation', 'reveal', 'resolution'],
    keywords: ['mystery', 'clue', 'mysterious', 'detective', 'secret', 'missing', 'معما', 'راز', 'سرنخ', 'گمشده', 'کارآگاه']
  },
  comparison: {
    id: 'comparison', label: { en: 'Comparison', fa: 'مقایسه' },
    summary: 'Two options are placed side by side, tested on the same example, and a choice is earned.',
    beats: ['question', 'option A', 'option B', 'same test', 'trade-off', 'when each wins', 'decision rule'],
    keywords: ['vs', 'versus', 'compare', 'better', 'difference', 'مقایسه', 'بهتر', 'تفاوت', 'در برابر']
  },
  'problem-solution': {
    id: 'problem-solution', label: { en: 'Problem & solution', fa: 'مسئله و راه‌حل' },
    summary: 'A concrete problem is shown, its cause exposed, a practical fix tried, and the result verified.',
    beats: ['problem appears', 'cost of the problem', 'hidden cause', 'candidate fix', 'try it', 'result', 'how to keep it'],
    keywords: ['how to', 'fix', 'solve', 'problem', 'why', 'habit', 'focus', 'چگونه', 'حل', 'مشکل', 'راه‌حل', 'عادت', 'تمرکز']
  },
  'day-in-life': {
    id: 'day-in-life', label: { en: 'Day in a life', fa: 'یک روز از زندگی' },
    summary: 'A small ordinary day follows one character through a routine that reveals a larger idea.',
    beats: ['morning routine', 'first small choice', 'friction', 'someone helps', 'small change', 'evening reflection', 'next morning'],
    keywords: ['day', 'morning', 'routine', 'life', 'family', 'home', 'روز', 'صبح', 'زندگی', 'خانواده', 'خانه', 'مادربزرگ']
  },
  'myth-fact': {
    id: 'myth-fact', label: { en: 'Myth & fact', fa: 'باور و واقعیت' },
    summary: 'A common belief is stated, tested against evidence, corrected, and replaced by a clearer fact.',
    beats: ['common belief', 'why it feels true', 'test the claim', 'evidence', 'what is actually true', 'practical meaning'],
    keywords: ['myth', 'fact', 'actually', 'true', 'false', 'bust', 'missconception', 'باور', 'واقعیت', 'افسانه', 'غلط', 'درست']
  },
  origin: {
    id: 'origin', label: { en: 'Origin story', fa: 'داستان پیدایش' },
    summary: 'Where something came from, the first attempt, the turning point, and what it grew into.',
    beats: ['before', 'first spark', 'early attempt', 'obstacle', 'breakthrough', 'legacy', 'today'],
    keywords: ['origin', 'history', 'started', 'invent', 'born', 'begin', 'تاریخ', 'شروع', 'پیدایش', 'اختراع', 'آغاز']
  },
  comeback: {
    id: 'comeback', label: { en: 'Comeback', fa: 'بازگشت' },
    summary: 'A setback, honest reckoning, small rebuilt step, support, and a steady return.',
    beats: ['setback', 'misstep', 'honest look', 'one small step', 'help arrives', 'progress', 'new steady state'],
    keywords: ['comeback', 'fail', 'again', 'recover', 'second chance', 'بازگشت', 'شکست', 'دوباره', 'جبران']
  },
  tutorial: {
    id: 'tutorial', label: { en: 'Step-by-step', fa: 'قدم‌به‌قدم' },
    summary: 'One goal is demonstrated in clear ordered steps with a check after each step.',
    beats: ['goal', 'what you need', 'step one', 'step two', 'common mistake', 'check', 'finish'],
    keywords: ['tutorial', 'steps', 'guide', 'learn', 'teach', 'آموزش', 'مرحله', 'قدم', 'یاد']
  },
  adventure: {
    id: 'adventure', label: { en: 'Adventure', fa: 'ماجراجویی' },
    summary: 'A cheerful character accepts a playful challenge, explores, meets a friend and celebrates.',
    beats: ['playful start', 'surprise', 'plan', 'explore', 'small snag', 'teamwork', 'celebration'],
    keywords: ['adventure', 'explore', 'treasure', 'forest', 'game', 'play', 'ماجرا', 'بازی', 'جنگل', 'گنج', 'اکتشاف']
  },
  'slice-of-life': {
    id: 'slice-of-life', label: { en: 'Slice of life', fa: 'برشی از زندگی' },
    summary: 'A warm everyday moment with family or neighbours, one small problem and a kind resolution.',
    beats: ['ordinary moment', 'small need', 'misunderstanding', 'kind gesture', 'shared effort', 'warm resolution', 'quiet afterglow'],
    keywords: ['family', 'neighbour', 'kind', 'tea', 'dinner', 'school', 'خانواده', 'همسایه', 'مهربان', 'چای', 'شام', 'مدرسه', 'مادربزرگ', 'مادر']
  }
};

const ALIASES = {
  'problem-and-solution': 'problem-solution', 'problem/solution': 'problem-solution', 'day-in-the-life': 'day-in-life',
  'myth-and-fact': 'myth-fact', 'mythbust': 'myth-fact', 'how-to': 'tutorial', 'step-by-step': 'tutorial',
  'mystery-reveal': 'mystery', 'everyday': 'slice-of-life', 'family': 'slice-of-life'
};

function normalize(id) {
  const raw = String(id || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (SHAPES[raw]) return raw;
  if (ALIASES[raw]) return ALIASES[raw];
  return null;
}

function get(id) {
  const key = normalize(id);
  return key ? SHAPES[key] : null;
}

function list() { return Object.keys(SHAPES).map((id) => SHAPES[id]); }

function choose(text, options) {
  const explicit = options && options.shape ? normalize(options.shape) : null;
  if (explicit) return SHAPES[explicit];
  const src = String(text || '').toLowerCase();
  let best = 'slice-of-life';
  let bestScore = 0;
  for (const id of Object.keys(SHAPES)) {
    const shape = SHAPES[id];
    let score = 0;
    for (const kw of shape.keywords) if (src.includes(kw.toLowerCase())) score += 1;
    if (src.includes(id)) score += 2;
    if (score > bestScore) { bestScore = score; best = id; }
  }
  if (bestScore === 0) {
    if (/night|شب/.test(src)) best = 'mystery';
    else if (/why|چرا|چگونه|how/.test(src)) best = 'problem-solution';
  }
  return SHAPES[best];
}

module.exports = { SHAPES, ALIASES, normalize, get, list, choose };
