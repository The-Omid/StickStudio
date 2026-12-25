'use strict';

const LEAK_LABELS = /^(scene|shot|beat|narrator|voiceover|vo|sfx|bgm|music|caption|animation direction|pacing\/emotion notes?|narrative goal|stage direction|direction|title|body)\s*[:\-]/i;
const STAGE_DIRECTION = /^\s*[\[(]([^\])]+)[\])]\s*$/;
const CODE_PATTERNS = [
  /```/,
  /<\/?script\b/i,
  /\bjavascript:/i,
  /\bon\w+\s*=\s*["']/i,
  /\bfunction\s+\w*\s*\(/,
  /=>\s*\{/,
  /\b(eval|require|import|process\.env|child_process|execSync|spawnSync)\s*\(/,
  /<\/?[a-z][\s\S]*>/i,
  /\bSELECT\s+.*\bFROM\b/i,
  /^\s*[{[]\s*"/,
  /https?:\/\//i
];

function sanitizeText(input, options) {
  const opts = options || {};
  const maxChars = opts.maxChars || 420;
  let text = input === null || input === undefined ? '' : String(input);
  const removed = [];
  const original = text;
  text = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  text = text.replace(/\[\s*[^\]]*?(?:camera|zoom|pause|music|cut|transition|shot|beat|focus|close-?up|fade|sfx|voice|narrator|stage direction)[^\]]*?\]/gi, ' ').replace(/\s{2,}/g, ' ');
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1');
  text = text.replace(/`([^`]+)`/g, '$1');
  const lines = text.split('\n');
  const kept = [];
  for (let line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      kept.push('');
      continue;
    }
    if (LEAK_LABELS.test(trimmed)) {
      removed.push(trimmed);
      line = trimmed.replace(LEAK_LABELS, '').trim();
      if (!line) continue;
    }
    if (STAGE_DIRECTION.test(line)) {
      removed.push(line);
      continue;
    }
    kept.push(line.replace(/^\s*[-*•]\s+/, ''));
  }
  text = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  let rejected = false;
  let reason = null;
  for (const pattern of CODE_PATTERNS) {
    if (pattern.test(text)) {
      rejected = true;
      reason = 'code_or_markup_like_content';
      break;
    }
  }
  if (text.length > maxChars) {
    text = text.slice(0, maxChars).replace(/\s+\S*$/, '').trim();
    removed.push('[truncated]');
  }
  return {
    text,
    changed: original !== text,
    removed,
    rejected,
    reason,
    ok: !rejected && text.length > 0
  };
}

function sanitizeCue(cue, options) {
  if (!cue || typeof cue !== 'object') return { ok: false, reason: 'invalid_cue' };
  const result = sanitizeText(cue.text, options);
  return Object.assign({}, result, { id: cue.id });
}

module.exports = { sanitizeText, sanitizeCue, LEAK_LABELS, CODE_PATTERNS };
