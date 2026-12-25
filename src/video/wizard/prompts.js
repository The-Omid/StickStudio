'use strict';

const PROMPT_FILES = {
  system: 'system-planner.md',
  questions: 'question-master.md',
  contextMapper: 'context-mapper.md',
  storyArchitect: 'story-architect.md',
  chapterBreakdown: 'chapter-breakdown.md',
  sceneExpander: 'scene-expander.md',
  repair: 'repair.md',
  director: 'director.md',
  narration: 'narration.md',
  clarify: 'clarify.md'
};

let cached = null;

function loadAll() {
  if (cached) return cached;
  const fs = require('fs');
  const path = require('path');
  const dir = path.join(__dirname, '..', '..', '..', 'prompts');
  const out = {};
  for (const key of Object.keys(PROMPT_FILES)) {
    try { out[key] = fs.readFileSync(path.join(dir, PROMPT_FILES[key]), 'utf8'); } catch (e) { out[key] = ''; }
  }
  cached = out;
  return out;
}

function getPrompt(name) {
  return loadAll()[name] || '';
}

function buildMessages(name, vars) {
  const template = getPrompt(name);
  const v = vars || {};
  const filled = template.replace(/\{\{(\w+)\}\}/g, (m, key) => (v[key] === undefined ? '' : (typeof v[key] === 'string' ? v[key] : JSON.stringify(v[key], null, 2))));
  return [
    { role: 'system', content: getPrompt('system') },
    { role: 'user', content: filled }
  ];
}

function listPrompts() {
  return Object.keys(PROMPT_FILES).map((k) => ({ key: k, file: PROMPT_FILES[k], length: getPrompt(k).length }));
}

module.exports = { loadAll, getPrompt, buildMessages, listPrompts, PROMPT_FILES };
