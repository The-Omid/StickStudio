'use strict';

const util = require('../util');

function create(options) {
  const opts = options || {};
  const stats = { calls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  async function complete(request) {
    const req = request || {};
    stats.calls++;
    const combined = [req.system || ''].concat((req.messages || []).map((m) => m.content)).join('\n');
    const task = (combined.match(/TASK:([a-zA-Z_-]+)/) || [])[1] || 'generic';
    let value;
    if (task === 'planBrief') {
      value = { title: opts.title || 'StickStudio Mock Film', logline: 'A mock brief generated offline.', durationSec: opts.durationSec || 720, locale: opts.locale || 'en', stylePack: opts.stylePack || 'midnight-glass', questions: [], assumptions: [{ field: 'stylePack', value: opts.stylePack || 'midnight-glass', why: 'mock provider default', confidence: 0.5 }] };
    } else if (task === 'outline') {
      value = { title: opts.title || 'StickStudio Mock Film', thesis: 'A mock outline.', hook: 'A question opens the film.', throughline: 'A single idea develops across chapters.', chapters: [{ id: 'ch01', title: 'Opening', goal: 'Introduce the question', durationSec: 60, sceneCount: 3 }] };
    } else if (task === 'sceneExpander') {
      value = { scenes: [] };
    } else {
      value = { ok: true, mock: true, task, note: 'Deterministic mock provider response.' };
    }
    const content = JSON.stringify(value);
    stats.promptTokens += util.hashString(combined).toString(16).length;
    stats.completionTokens += content.length;
    stats.totalTokens = stats.promptTokens + stats.completionTokens;
    return { ok: true, text: content, rawText: content, json: value, validated: true, errors: [], usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 }, model: 'mock', attempts: 1 };
  }
  return { name: 'mock', model: 'mock', complete, stats, configured: true, extractJson: (t) => ({ ok: true, value: JSON.parse(t), text: t }) };
}

module.exports = { create };
