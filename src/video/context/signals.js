'use strict';

const util = require('../util');
const i18n = require('../i18n');

const PROP_LEXICON = [
  { kind: 'cake', terms: ['cake', 'birthday cake', 'کیک', 'تولد'] },
  { kind: 'photos', terms: ['photo', 'photos', 'photograph', 'pictures', 'عکس', 'عکس‌ها'] },
  { kind: 'box', terms: ['box', 'button', 'toy', 'جعبه', 'اسباب‌بازی', 'دکمه'] },
  { kind: 'brain', terms: ['brain', 'hippocampus', 'مغز', 'هیپوکامپ'] },
  { kind: 'library', terms: ['library', 'shelves', 'cataloguing', 'catalog', 'کتابخانه', 'قفسه'] },
  { kind: 'book', terms: ['book', 'books', 'کتاب', 'کتاب‌ها'] },
  { kind: 'timeline', terms: ['timeline', 'first years', 'three years', 'خط زمانی', 'سال‌های'] },
  { kind: 'hardDrive', terms: ['hard drive', 'drive', 'disk', 'هارددیسک', 'هارد'] },
  { kind: 'tree', terms: ['park', 'tree', 'wood', 'پارک', 'درخت'] },
  { kind: 'bird', terms: ['bird', 'nest', 'پرنده'] },
  { kind: 'hand', terms: ['father\'s hand', 'parent\'s hand', 'hand', 'دست'] },
  { kind: 'mirror', terms: ['mirror', 'reflection', 'آینه'] },
  { kind: 'puzzle', terms: ['puzzle', 'piece', 'pieces', 'پازل', 'قطعه'] },
  { kind: 'memoryBar', terms: ['memory bar', 'face recognition', 'حافظه'] },
  { kind: 'key', terms: ['language', 'sentence', 'speech bubble', 'زبان', 'جمله'] },
  { kind: 'lightbulb', terms: ['light', 'idea', 'understand', 'نور', 'ایده'] },
  { kind: 'heart', terms: ['emotion', 'feeling', 'warm', 'احساس', 'عاطفه'] },
  { kind: 'clock', terms: ['time', 'clock', 'زمان', 'ساعت'] },
  { kind: 'target', terms: ['goal', 'focus', 'target', 'هدف', 'تمرکز'] },
  { kind: 'chart', terms: ['data', 'chart', 'research', 'evidence', 'داده', 'پژوهش'] }
];

const ACTION_LEXICON = [
  { action: 'press', terms: ['press', 'taps', 'pushes the button', 'فشردن', 'دکمه'] },
  { action: 'walkTo', terms: ['walk', 'walks', 'enters', 'takes a parent', 'راه', 'وارد'] },
  { action: 'point', terms: ['points', 'point at', 'show', 'highlight', 'نشان'] },
  { action: 'open', terms: ['open', 'opens', 'lights up', 'روشن'] },
  { action: 'push', terms: ['push', 'move aside', 'کنار', 'هل'] },
  { action: 'pull', terms: ['pull', 'draws', 'بکش'] },
  { action: 'sit', terms: ['sit', 'sits', 'نشستن'] },
  { action: 'reach', terms: ['reach', 'takes', 'pick', 'grab', 'گرفتن', 'برداشتن'] },
  { action: 'place', terms: ['place', 'puts', 'sets', 'قرار'] },
  { action: 'grab', terms: ['grab', 'hold', 'holds', 'گرفت'] },
  { action: 'runTo', terms: ['run', 'quick transition', 'دویدن'] },
  { action: 'react', terms: ['react', 'surprise', 'fades', 'disappear', 'واکنش'] },
  { action: 'nod', terms: ['nod', 'agree', 'تکان'] },
  { action: 'shrug', terms: ['shrug', 'not sure', 'شانه'] },
  { action: 'gesture', terms: ['gesture', 'show', 'appear', 'appears', 'نمایش'] },
  { action: 'turn', terms: ['turn', 'mirror', 'reflection', 'چرخش'] }
];

function detectKeywords(text) {
  const lower = String(text || '').toLowerCase();
  const props = [];
  const matchedTerms = [];
  for (const entry of PROP_LEXICON) {
    const hits = entry.terms.filter((term) => lower.includes(term.toLowerCase()));
    if (hits.length) {
      props.push({ kind: entry.kind, terms: hits });
      matchedTerms.push(...hits);
    }
  }
  return { props, matchedTerms };
}

function detectActions(text) {
  const lower = String(text || '').toLowerCase();
  const actions = [];
  for (const entry of ACTION_LEXICON) {
    const hits = entry.terms.filter((term) => lower.includes(term.toLowerCase()));
    if (hits.length) actions.push({ action: entry.action, terms: hits });
  }
  return actions;
}

function splitSentencesSimple(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?؟])\s+/).filter(Boolean);
}

function extractSignals(text, directions, options) {
  const opts = options || {};
  const locale = i18n.normalizeLocale(opts.locale || 'en');
  const dirText = (directions || []).map((d) => (typeof d === 'string' ? d : d.text + ' ' + (d.subitems || []).join(' '))).join(' ');
  const all = String(text || '') + '\n' + dirText;
  const keywords = detectKeywords(all);
  const actions = detectActions(dirText || text);
  const sentences = splitSentencesSimple(text);
  const beats = sentences.map((s, i) => ({
    index: i,
    text: s,
    words: i18n.wordCount(s),
    actions: detectActions(s).map((a) => a.action),
    props: detectKeywords(s).props.map((p) => p.kind)
  }));
  const textLower = all.toLowerCase();
  const hints = [];
  if (/camera|push|zoom|close|focus|pan/.test(textLower)) hints.push('camera');
  if (/transition|cut|fade|appear|enter|leave|exit/.test(textLower)) hints.push('transition');
  if (/highlight|bright|fade|dim|glow|color/.test(textLower)) hints.push('emphasis');
  if (/timeline|ages|years|before|after|future|past|present/.test(textLower)) hints.push('timeline');
  if (/two|both|contrast|compare|versus|instead|different/.test(textLower)) hints.push('comparison');
  if (/freeze|static frame|stop scene motion|pattern interrupt/.test(textLower)) hints.push('patternInterrupt');
  let archetype = 'character-stage';
  if (hints.includes('timeline') && keywords.props.some((p) => p.kind === 'timeline' || p.kind === 'hardDrive')) archetype = 'timeline-build';
  else if (keywords.props.some((p) => p.kind === 'puzzle')) archetype = 'diagram-build';
  else if (keywords.props.some((p) => p.kind === 'brain' || p.kind === 'library')) archetype = 'brain';
  else if (hints.includes('comparison')) archetype = 'split-screen';
  else if (keywords.props.some((p) => p.kind === 'cake' || p.kind === 'mirror')) archetype = 'character-stage';
  const arcMood = /warm|emotional ending|slow|quiet|calm/.test(textLower) ? 'warm' : (/build|energy|fast|twist/.test(textLower) ? 'energetic' : 'calm');
  return {
    locale, sentences, beats, props: keywords.props, matchedTerms: keywords.matchedTerms,
    actions, hints, suggestedArchetype: archetype, mood: arcMood,
    hasContact: actions.some((a) => ['press', 'push', 'pull', 'grab', 'place', 'open'].includes(a.action))
  };
}

function extractSceneSignals(scene) {
  const multilingual = Object.assign({}, scene.textByLocale || {});
  const directionText = (scene.directions || []).map((d) => (typeof d === 'string' ? d : d.text + ' ' + (d.subitems || []).join(' ')));
  const keywordText = [scene.name, scene.goal].concat(multilingual.en ? [multilingual.en] : [], multilingual.fa ? [multilingual.fa] : [], directionText).join('\n');
  const kw = detectKeywords(keywordText);
  const acts = detectActions(directionText.join('\n'));
  const localeSignals = {};
  for (const lang of Object.keys(multilingual)) {
    localeSignals[lang] = {
      text: multilingual[lang],
      chunks: require('../timing').splitChunks(multilingual[lang], lang, {}),
      wordCount: i18n.wordCount(multilingual[lang]),
      props: detectKeywords(multilingual[lang]).props.map((p) => p.kind),
      actions: detectActions(multilingual[lang]).map((a) => a.action)
    };
  }
  return {
    sceneId: scene.id,
    goal: scene.goal,
    props: kw.props,
    propKinds: Array.from(new Set(kw.props.map((p) => p.kind))),
    actions: Array.from(new Set(acts.map((a) => a.action))),
    hints: extractSignals('', directionText).hints,
    directions: scene.directions || [],
    localeSignals
  };
}

module.exports = { PROP_LEXICON, ACTION_LEXICON, detectKeywords, detectActions, extractSignals, extractSceneSignals, splitSentencesSimple };
