'use strict';

const midnight = require('../../themes/midnight-glass.json');
const inkPaper = require('../../themes/ink-paper.json');
const signalPop = require('../../themes/signal-pop.json');
const storybookBright = require('../../themes/storybook-bright.json');

const THEMES = {
  'midnight-glass': midnight,
  'ink-paper': inkPaper,
  'signal-pop': signalPop,
  'storybook-bright': storybookBright
};

function list() {
  return Object.keys(THEMES).sort();
}

function get(id) {
  if (!id) return THEMES['storybook-bright'];
  if (typeof id === 'object') return id;
  if (!THEMES[id]) throw new Error('Unknown theme: ' + id + ' (available: ' + list().join(', ') + ')');
  return THEMES[id];
}

function has(id) {
  return Boolean(THEMES[id]);
}

function register(id, def) {
  if (!id || typeof id !== 'string') throw new Error('theme.register: id required');
  if (!def || !def.palette || !def.character) throw new Error('theme.register: palette and character required');
  THEMES[id] = Object.assign({ schemaVersion: 1, id }, def);
  return THEMES[id];
}

function palette(theme, role, fallback) {
  const t = get(theme);
  return (t.palette && t.palette[role]) || fallback || '#ffffff';
}

function withAlpha(theme, role, alpha) {
  const hex = palette(theme, role);
  const raw = String(hex).replace('#', '');
  const r = parseInt(raw.slice(0, 2), 16) || 0;
  const g = parseInt(raw.slice(2, 4), 16) || 0;
  const b = parseInt(raw.slice(4, 6), 16) || 0;
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

function accentRoles() {
  return ['accent1', 'accent2', 'accent3'];
}

function resolveAccent(theme, name) {
  if (!name) return palette(theme, 'accent1');
  if (/^#[0-9a-fA-F]{6}$/.test(name)) return name;
  if (name === 'accent') return palette(theme, 'accent1');
  if (name === 'success' || name === 'danger' || name === 'muted' || name === 'ink' || name === 'highlight') return palette(theme, name);
  return palette(theme, name, palette(theme, 'accent1'));
}

module.exports = { THEMES, list, get, has, register, palette, withAlpha, accentRoles, resolveAccent };
