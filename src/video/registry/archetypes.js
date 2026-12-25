'use strict';

const util = require('../util');

const DEFINITIONS = {
  'character-stage': { name: 'Character Stage', intent: 'story', setting: 'stage', layout: 'stage', description: 'Lead character performs causal action on a clean stage with supporting text.' },
  'interaction-contact': { name: 'Interaction & Contact', intent: 'story', setting: 'room', layout: 'two-actor', description: 'Two actors share a prop handoff, push, pull, or contact event.' },
  'split-screen': { name: 'Split Screen', intent: 'comparison', setting: 'void', layout: 'split', description: 'Two timelines, choices, or before/after states side by side.' },
  'scale-contrast': { name: 'Scale Contrast', intent: 'comparison', setting: 'void', layout: 'scale', description: 'Small vs large idea using proportional scale contrast.' },
  'crowd-reaction': { name: 'Crowd Reaction', intent: 'story', setting: 'stage', layout: 'crowd', description: 'Group reaction around one focal change.' },
  'big-typo-banner': { name: 'Big Typography Banner', intent: 'presentation', setting: 'void', layout: 'banner', description: 'One oversized typographic statement with animated accent underline.' },
  'editorial-spread': { name: 'Editorial Spread', intent: 'presentation', setting: 'paper', layout: 'editorial', description: 'Magazine-like split of headline, short body, and emblem.' },
  'kinetic-concept-card': { name: 'Kinetic Concept Card', intent: 'presentation', setting: 'void', layout: 'card', description: 'Single concept card that snaps in with keyword emphasis.' },
  'diagram-build': { name: 'Diagram Build', intent: 'presentation', setting: 'void', layout: 'diagram', description: 'Progressive diagram of connected concepts.' },
  'timeline-build': { name: 'Timeline Build', intent: 'presentation', setting: 'timeline', layout: 'timeline', description: 'Horizontal timeline with nodes appearing in causal order.' },
  'counter-chart': { name: 'Counter & Chart', intent: 'presentation', setting: 'void', layout: 'chart', description: 'Animated counter and proportion bar/chart.' },
  'quote-card': { name: 'Quote Card', intent: 'presentation', setting: 'paper', layout: 'quote', description: 'Centered quote card with attribution.' },
  'chapter-card': { name: 'Chapter Card', intent: 'bridge', setting: 'void', layout: 'chapter', description: 'Chapter marker with number, title, and motif callback.' },
  recap: { name: 'Recap / Bridge', intent: 'bridge', setting: 'void', layout: 'recap', description: 'Short recap strip and progress rail between chapters.' },
  'stairs-progress': { name: 'Stairs of Progress', intent: 'metaphor', setting: 'void', layout: 'stairs', description: 'Ascending steps with staged gains and setbacks.' },
  'domino-chain': { name: 'Domino Chain', intent: 'metaphor', setting: 'void', layout: 'domino', description: 'Cause-and-effect chain of falling dominoes.' },
  'spotlight-reveal': { name: 'Spotlight Reveal', intent: 'metaphor', setting: 'stage', layout: 'spotlight', description: 'Dark field with a targeted spotlight revealing one truth.' },
  'mirror-compare': { name: 'Mirror Compare', intent: 'metaphor', setting: 'mirror', layout: 'mirror', description: 'Reflection or paired comparison across a central axis.' },
  'bridge-cross': { name: 'Bridge Cross', intent: 'metaphor', setting: 'void', layout: 'bridge', description: 'Two sides joined by a bridge built with progress.' },
  'orbit-network': { name: 'Orbit Network', intent: 'metaphor', setting: 'void', layout: 'orbit', description: 'Central idea with orbiting related concepts.' },
  'iceberg-layers': { name: 'Iceberg Layers', intent: 'metaphor', setting: 'void', layout: 'iceberg', description: 'Visible layer above, hidden drivers below.' }
};

const defs = {};
for (const id of Object.keys(DEFINITIONS)) defs[id] = Object.assign({ id }, DEFINITIONS[id]);

function register(id, def) {
  if (!id || typeof id !== 'string') throw new Error('archetypes.register: id required');
  if (!def || !def.name) throw new Error('archetypes.register: name required');
  defs[id] = Object.assign({ intent: 'presentation', setting: 'void', layout: 'card' }, def, { id });
  return defs[id];
}

function get(id) {
  return defs[id] || defs['character-stage'];
}

function list() {
  return Object.keys(defs).sort();
}

function has(id) {
  return Boolean(defs[id]);
}

const INTENT_MAP = [
  [/chapter|recap|bridge/i, 'chapter-card'],
  [/compare|versus|contrast|mirror/i, 'split-screen'],
  [/quote/i, 'quote-card'],
  [/timeline|history|evidence|research/i, 'timeline-build'],
  [/data|counter|stat|proportion|percent/i, 'counter-chart'],
  [/diagram|network|system|process|how/i, 'diagram-build'],
  [/puzzle|connect|factors|reveal/i, 'diagram-build'],
  [/typo|statement|banner|title/i, 'big-typo-banner'],
  [/metaphor|habit|loop|stairs|bridge|iceberg/i, 'stairs-progress']
];

function suggest(intentText, options) {
  const opts = options || {};
  const text = String(intentText || '');
  for (const [re, id] of INTENT_MAP) if (re.test(text)) return id;
  if (opts.hasTwoActors) return 'interaction-contact';
  return 'character-stage';
}

function apply(scene, options) {
  const opts = options || {};
  const def = get(scene.archetype || suggest((scene.title || '') + ' ' + (scene.summary || ''), opts));
  if (!scene.setting) scene.setting = def.setting;
  if (!scene.archetype) scene.archetype = def.id;
  if (!Array.isArray(scene.presentation)) scene.presentation = [];
  if (!scene.presentation.some((p) => p.type === 'chapterCard') && def.layout === 'chapter' && !opts.skipChapterCard) {
    scene.presentation.unshift({
      id: 'chapter-card-' + scene.id,
      type: 'chapterCard',
      at: 0.15,
      dur: Math.min(4.2, Math.max(2.6, scene.duration * 0.35)),
      title: scene.title,
      subtitle: scene.chapterTitle || '',
      number: scene.chapterNumber || 1
    });
  }
  if (def.layout === 'two-actor' && scene.actors && scene.actors.length === 1) {
    scene.actors.push({
      id: 'partner', castId: 'partner', role: 'support',
      start: { x: 1240, y: 884, facing: -1, pose: 'stand', expression: 'calm', height: 350, scale: 1, z: 4 }
    });
  }
  scene.layout = def.layout;
  return scene;
}

module.exports = { register, get, list, has, suggest, apply, DEFINITIONS };
