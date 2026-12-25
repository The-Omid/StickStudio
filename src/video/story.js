'use strict';

const util = require('./util');
const i18n = require('./i18n');
const templates = require('./registry/templates');

const CONTENT = {
  'habit-loop': [
    { title: 'The Moment You Repeat', key: 'the automatic hour', hook: 'It starts with a moment you have lived through many times before.', payoff: 'A habit is a loop you can redesign, not a character flaw you have to carry.' },
    { title: 'The Cue You Miss', key: 'the signal just before the action', hook: 'The cue is easy to miss because it never feels like the beginning.', payoff: 'When the cue becomes visible, the routine stops being automatic.' },
    { title: 'The Routine That Damps the Signal', key: 'the quick relief that keeps the loop alive', hook: 'The routine is not random; it is doing a job for you.', payoff: 'Replace the job, not just the behavior, and the loop has less reason to return.' },
    { title: 'The Environment Trap', key: 'the setup that makes the old choice easy', hook: 'Willpower loses more often to environment than to temptation.', payoff: 'Change the room, the time, or the default, and the same person makes a different choice.' },
    { title: 'The Smaller Loop', key: 'a step small enough to repeat', hook: 'Big plans fail quietly when the first step is too large.', payoff: 'Make the loop smaller than the excuse, and consistency becomes possible.' },
    { title: 'The Life That Fits', key: 'the identity that keeps the loop honest', hook: 'What you repeat becomes evidence for who you think you are.', payoff: 'A good system gives you evidence that the new story is already true.' }
  ],
  'diagnostic-ladder': [
    { title: 'The Question Everyone Asks', key: 'the first obvious answer', hook: 'The obvious question sounds simple, and the obvious answer is waiting.', payoff: 'The first answer is a doorway, not the destination.' },
    { title: 'The Convenient Answer', key: 'the explanation that sounds complete', hook: 'Convenient answers are satisfying because they close the question too early.', payoff: 'When an answer removes curiosity, it is probably incomplete.' },
    { title: 'The Hidden Mechanism', key: 'the mechanism visible in small details', hook: 'The real explanation hides in details you normally scroll past.', payoff: 'Trace the mechanism and the confusing symptom starts making sense.' },
    { title: 'The Cost of Ignoring It', key: 'the price of the convenient story', hook: 'Every incomplete explanation has a cost, paid later.', payoff: 'Seeing the cost early is cheaper than repeating it for years.' },
    { title: 'The Working Method', key: 'the test you can run this week', hook: 'A useful idea should survive contact with an ordinary week.', payoff: 'A method earns trust when it changes one decision you actually make.' },
    { title: 'What Changes Tomorrow', key: 'the small shift that compounds', hook: 'Tomorrow rarely looks dramatic from here.', payoff: 'One better decision, repeated, is how a new direction becomes obvious.' }
  ],
  'system-autopsy': [
    { title: 'The Symptom', key: 'the visible symptom everyone argues about', hook: 'Symptoms are loud, which is why they get mistaken for causes.', payoff: 'Treat the symptom and it returns; find the structure and it stops forming.' },
    { title: 'Opening the Casing', key: 'the parts hidden behind the usual story', hook: 'Open the system and the tidy story falls apart.', payoff: 'Seeing the parts lets you stop blaming individuals for structural output.' },
    { title: 'The Feedback Loop', key: 'the loop that amplifies small actions', hook: 'Every system has loops that make small actions grow or disappear.', payoff: 'Find the loop and you find where a small change has leverage.' },
    { title: 'Where the Leverage Is', key: 'the leverage point no one notices', hook: 'The strongest leverage is rarely where the loudest pressure is applied.', payoff: 'A small change at the right point beats a large push at the wrong one.' },
    { title: 'The Repair', key: 'the rule that changes the default', hook: 'Good repairs change defaults instead of asking for heroics.', payoff: 'When the better path is the default, people stop needing reminders.' },
    { title: 'The New Normal', key: 'the new default that feels ordinary', hook: 'A repaired system eventually feels unremarkable.', payoff: 'The best systems disappear into ordinary behavior that quietly works.' }
  ],
  'parable-reset': [
    { title: 'A Small Story', key: 'the small moment the story turns on', hook: 'A small story carries a larger truth better than a lecture.', payoff: 'Stories stay with us because we can see ourselves inside them.' },
    { title: 'The Same Day Again', key: 'the pattern that returns quietly', hook: 'The next day looks different and repeats the same ending.', payoff: 'Repetition is information: something in the pattern is still unexamined.' },
    { title: 'The Hidden Pattern', key: 'the choice hiding in plain sight', hook: 'The pattern is hard to see while you are inside it.', payoff: 'Naming the pattern gives you room to respond instead of repeat.' },
    { title: 'The Choice', key: 'the one action that breaks the pattern', hook: 'One ordinary choice can interrupt a long routine.', payoff: 'You do not need a new life; you need one different action at the turning point.' },
    { title: 'The Consequence', key: 'the small result that proves the change', hook: 'The consequence arrives quietly, without applause.', payoff: 'Small evidence of change is enough to keep going.' },
    { title: 'The Lesson That Sticks', key: 'the lesson carried into another day', hook: 'A lesson becomes yours when you use it on an ordinary Tuesday.', payoff: 'What you practice becomes part of how you see the next choice.' }
  ],
  'scale-ladder': [
    { title: 'The Close-Up', key: 'the detail that starts the explanation', hook: 'Start close enough that the detail fills the whole frame.', payoff: 'A single small detail often contains the rule that explains the larger pattern.' },
    { title: 'The Mechanism', key: 'the mechanism moving underneath', hook: 'Pull back slightly and the mechanism comes into view.', payoff: 'Mechanisms turn mysterious outcomes into something you can predict.' },
    { title: 'The Wider Pattern', key: 'the pattern that repeats at a larger scale', hook: 'Pull back further and the same shape appears again.', payoff: 'Scale reveals that the pattern is not a coincidence.' },
    { title: 'The Evidence', key: 'the evidence that links pattern to cause', hook: 'A good story still needs evidence that connects the dots.', payoff: 'Evidence is most useful when it tests the pattern instead of decorating it.' },
    { title: 'The Practical Rule', key: 'the rule that survives in daily life', hook: 'An insight becomes knowledge only when it changes a decision.', payoff: 'Keep the rule small enough to apply without checking notes.' },
    { title: 'Back to You', key: 'the everyday moment where the idea lands', hook: 'Zoom all the way back to the moment you started with.', payoff: 'The idea matters because it changes what you notice in your own day.' }
  ],
  'business-machine': [
    { title: 'The Machine in the Room', key: 'the machine of inputs and decisions', hook: 'Every organization runs a machine whether or not anyone drew it.', payoff: 'A clear map of the machine turns vague problems into specific choices.' },
    { title: 'Inputs and Incentives', key: 'the incentive shaping each input', hook: 'People respond to what the machine rewards, not what it announces.', payoff: 'Change the incentive and the same people produce a different result.' },
    { title: 'The Bottleneck', key: 'the bottleneck that sets the pace', hook: 'A system moves no faster than its tightest constraint.', payoff: 'Improving the bottleneck helps; optimizing elsewhere just adds waiting.' },
    { title: 'The Trade-off', key: 'the trade-off hidden in every shortcut', hook: 'Every shortcut moves the cost somewhere else.', payoff: 'Name the trade-off and the decision becomes honest.' },
    { title: 'The Operating Rule', key: 'the operating rule that makes good behavior repeatable', hook: 'Good teams turn hard-won lessons into simple operating rules.', payoff: 'A rule that makes the right behavior easier is worth more than a reminder.' },
    { title: 'The Compounding Effect', key: 'the compounding effect of a small improvement', hook: 'Small improvements look unimpressive for a while.', payoff: 'A slightly better machine, run consistently, compounds into a different future.' }
  ]
};

const FA_CHAPTER_TITLES = ['لحظه‌ای که تکرار می‌شود', 'پرسش آغازین', 'الگوی پنهان', 'نقطه چرخش', 'روش کوچک‌تر', 'زندگی که جواب می‌دهد', 'نگاهی عمیق‌تر', 'نمونه‌ای تازه', 'جمع‌بندی', 'فردا'];

const EN_EXTRA_CHAPTERS = [
  { title: 'Going Deeper', key: 'the distinction that sharpens the idea', hook: 'One more distinction keeps the idea from collapsing into a slogan.', payoff: 'Precision protects a good idea from being used badly.' },
  { title: 'A Counterexample', key: 'the case that tests the rule', hook: 'A strong idea is one that survives its best counterexample.', payoff: 'Knowing where an idea fails makes it more reliable where it works.' },
  { title: 'Bringing It Together', key: 'the connection between the parts', hook: 'The pieces are more useful once they are seen together.', payoff: 'A clear model connects what felt like separate problems.' },
  { title: 'Living With It', key: 'the practice that keeps the insight alive', hook: 'Insight fades unless it becomes part of a routine.', payoff: 'A small practice is what keeps understanding from slipping away.' }
];

const TEMPLATES = {
  en: [
    [
      'Start with a small moment in an ordinary day.',
      '{hook}',
      'It is easy to call this a personal failure.',
      'But {topic} rarely begins with a decision.',
      'It begins with a cue that arrives before you notice.',
      'Once you see the cue, the pattern stops looking like fate.'
    ],
    [
      'Look at the mechanism hiding inside {chapter}.',
      '{key} is the link most people skip.',
      'A cue appears, and your mind predicts what comes next.',
      'The routine follows quickly, almost without effort.',
      'A small reward confirms that the loop worked.',
      'Repeat it, and the path becomes easier to travel.',
      'Understanding {topic} means seeing this loop clearly.'
    ],
    [
      'Here is why {topic} can feel stubborn.',
      '{key} keeps the old response close at hand.',
      'More effort in the same setup often repeats the same result.',
      'The turn is not trying harder; it is changing the setup.',
      'Shift the cue, and the routine loses its easy path.',
      'Make the next step slightly smaller, and easier to start.',
      'That is the design move that turns insight into change.'
    ],
    [
      'So the better question is simpler than willpower.',
      'What would make the right action easier to repeat?',
      '{payoff}',
      'Keep the loop visible, and keep the next step small.',
      'One deliberate link at a time changes how {topic} runs your day.',
      'That is how an abstract idea becomes something you can use.'
    ]
  ],
  fa: [
    [
      'لحظه‌ای کوچک در یک روز معمولی را تصور کن.',
      '«{chapter}» دقیقاً از همین‌جا شروع می‌شود.',
      'به‌راحتی می‌شود این را یک ضعف شخصی نامید.',
      'اما {topic} معمولاً با یک تصمیم آغاز نمی‌شود.',
      'با نشانه‌ای شروع می‌شود که پیش از توجه تو می‌رسد.',
      'وقتی نشانه را ببینی، الگو دیگر شبیه تقدیر نیست.'
    ],
    [
      'به سازوکار پنهان در «{chapter}» نگاه کن.',
      'اینجا حلقه‌ای کوچک در کار است: نشانه، رفتار، پاداش.',
      'نشانه می‌آید و ذهن پیش‌بینی می‌کند چه چیزی در راه است.',
      'رفتار تقریباً بی‌تلاش دنبال می‌شود.',
      'پاداشی کوچک تأیید می‌کند که این حلقه کار کرده است.',
      'با تکرار، این مسیر راحت‌تر طی می‌شود.',
      'شناختن {topic} یعنی دیدن همین حلقه.'
    ],
    [
      'اینجاست که {topic} سرسخت به نظر می‌رسد.',
      'نیروی بیشتر در همان شرایط، معمولاً همان نتیجه را می‌سازد.',
      'نقطه چرخش، تلاش بیشتر نیست؛ تغییر شرایط است.',
      'نشانه را عوض کن تا رفتار راه آسان‌تری برای تکرار نداشته باشد.',
      'قدم بعدی را کمی کوچک‌تر و آسان‌تر کن.',
      'این حرکت طراحی‌شده، بینش را به تغییر تبدیل می‌کند.'
    ],
    [
      'پس پرسش بهتر از اراده، ساده‌تر است.',
      'چه چیزی کار درست را برای تکرار آسان‌تر می‌کند؟',
      'حلقه را ببین و قدم بعدی را کوچک نگه دار.',
      'یک حلقه در هر بار، مسیر {topic} را در روز تو عوض می‌کند.',
      'این‌گونه یک ایده انتزاعی به چیزی قابل استفاده تبدیل می‌شود.'
    ]
  ]
};


const FA_KEY = [
  'نشانه‌ای که پیش از تصمیم می‌رسد', 'نشانه‌ای که معمولاً از چشم می‌افتد', 'رفتاری که زود آرامت می‌کند',
  'شرایطی که انتخاب قدیمی را آسان می‌کند', 'قدمی که آن‌قدر کوچک است که تکرار شود', 'هویتی که از تکرار ساخته می‌شود',
  'تفکیکی که ایده را دقیق‌تر می‌کند', 'نمونه‌ای که قاعده را می‌سنجد', 'پیوندی که بخش‌ها را کنار هم می‌گذارد', 'تمرینی که فهم را زنده نگه می‌دارد'
];
const FA_HOOK = [
  '«{title}» از یک لحظه معمولی شروع می‌شود که بارها آن را زیسته‌ای.',
  'نشانه معمولاً دیده نمی‌شود، چون شبیه یک شروع به نظر نمی‌رسد.',
  'رفتار تصادفی نیست؛ دارد کاری برای تو انجام می‌دهد.',
  'اراده بیشتر از آن‌که با وسوسه بجنگد، با شرایط می‌جنگد.',
  'برنامه‌های بزرگ بی‌صدا شکست می‌خورند، وقتی قدم اول زیادی بزرگ است.',
  'آنچه تکرار می‌کنی، مدرکی می‌شود برای اینکه فکر کنی چه کسی هستی.',
  'یک تفکیک کوچک، ایده را از افتادن در دام شعار نجات می‌دهد.',
  'ایده قوی، بهترین نمونه مخالفش را هم تحمل می‌کند.',
  'وقتی بخش‌ها کنار هم دیده شوند، مدل روشن‌تری شکل می‌گیرد.',
  'بینش فقط وقتی زنده می‌ماند که بخشی از یک تمرین روزمره شود.'
];
const FA_PAYOFF = [
  'الگو را می‌توان بازطراحی کرد؛ این ضعف شخصی نیست که با خود حمل کنی.',
  'وقتی نشانه را ببینی، رفتار دیگر خودکار نیست.',
  'کارکرد رفتار را عوض کن، نه فقط شکل آن را؛ آن‌وقت الگو کمتر برمی‌گردد.',
  'اتاق، زمان یا پیش‌فرض را عوض کن تا همان آدم انتخاب دیگری بکند.',
  'حلقه را کوچک‌تر از بهانه کن تا تکرار ممکن شود.',
  'سیستم خوب به تو نشان می‌دهد که داستان تازه‌ات همین حالا هم درست است.',
  'دقت بیشتر، ایده خوب را از تبدیل‌شدن به شعار حفظ می‌کند.',
  'دانستن جایی که ایده می‌شکند، آن را در جای درست قابل‌اعتمادتر می‌کند.',
  'مدل روشن، مسائل به‌ظاهر جدا را به هم وصل می‌کند.',
  'تمرین کوچک همان چیزی است که فهم را از فراموشی نگه می‌دارد.'
];

function chapterList(bpId) {
  return CONTENT[bpId] || CONTENT['habit-loop'];
}

function getChapterContent(bpId, index, locale) {
  const list = chapterList(bpId);
  let base;
  if (index < list.length) base = list[index];
  else base = EN_EXTRA_CHAPTERS[(index - list.length) % EN_EXTRA_CHAPTERS.length];
  if (i18n.normalizeLocale(locale) === 'fa') {
    const titleFa = FA_CHAPTER_TITLES[index % FA_CHAPTER_TITLES.length];
    const hookFa = FA_HOOK[index % FA_HOOK.length].replace('{title}', titleFa);
    return Object.assign({}, base, {
      titleFa,
      key: FA_KEY[index % FA_KEY.length],
      hook: hookFa,
      payoff: FA_PAYOFF[index % FA_PAYOFF.length]
    });
  }
  return base;
}

function chapterTitle(content, index, locale) {
  if (i18n.normalizeLocale(locale) === 'fa') return content.titleFa || (FA_CHAPTER_TITLES[index % FA_CHAPTER_TITLES.length] + ' ' + i18n.toLocaleDigits(String(index + 1), 'fa'));
  return content.title;
}

function generateSceneLines(content, phase, chapterLabel, topic, locale, options) {
  const opts = options || {};
  const loc = i18n.normalizeLocale(locale);
  const set = TEMPLATES[loc] || TEMPLATES.en;
  const base = set[phase] || set[0];
  const fill = (line) => line
    .replace(/\{hook\}/g, content.hook || 'A small moment reveals the pattern.')
    .replace(/\{key\}/g, content.key || 'the hidden link')
    .replace(/\{payoff\}/g, content.payoff || 'The idea becomes useful when it changes one small choice.')
    .replace(/\{chapter\}/g, chapterLabel)
    .replace(/\{topic\}/g, topic);
  return base.map(fill);
}

function planDuration(durationSec) {
  const target = Math.max(20, Math.round(durationSec));
  let chapters;
  if (target >= 1200) chapters = 10;
  else if (target >= 900) chapters = 8;
  else if (target >= 720) chapters = 7;
  else if (target >= 600) chapters = 6;
  else chapters = Math.max(1, Math.min(6, Math.round(target / 100)));
  const base = Math.floor(target / chapters);
  const rem = target - base * chapters;
  const chapterDurations = [];
  for (let i = 0; i < chapters; i++) chapterDurations.push(base + (i < rem ? 1 : 0));
  return { target, chapters, chapterDurations };
}

function planScenesForChapter(chapterDuration) {
  const count = util.clamp(Math.round(chapterDuration / 24), 3, 6);
  const base = Math.floor(chapterDuration / count);
  const rem = chapterDuration - base * count;
  const durations = [];
  for (let i = 0; i < count; i++) durations.push(base + (i < rem ? 1 : 0));
  return durations;
}

module.exports = { CONTENT, TEMPLATES, FA_CHAPTER_TITLES, EN_EXTRA_CHAPTERS, chapterList, getChapterContent, chapterTitle, generateSceneLines, planDuration, planScenesForChapter };
