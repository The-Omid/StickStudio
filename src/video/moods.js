'use strict';

// Scene moods map a scene's dramatic intention to a starting palette and light.
// Five starting palettes (bright day is the default storybook look). Themes
// still own typography and accents; moods own the world's color temperature.

const MOODS = {
  bright: {
    id: 'bright', label: 'Bright day',
    palette: {
      bg: '#D6F0FA', bgAlt: '#FDF4DF', surface: '#FFFDF7', surfaceAlt: '#F4F0E3',
      ink: '#21262E', body: '#2F3945', muted: '#566373', line: '#2A3440',
      accent1: '#E0893C', accent2: '#5E9C6E', accent3: '#3D83B5', highlight: '#F4C95D',
      success: '#4E8C5A', danger: '#B5453C', textOnAccent: '#FFFFFF', chromeInk: '#FFFFFF'
    },
    caption: { background: '#FFFBF0', backgroundAlpha: 0.92, ink: '#1F252C', muted: '#4B5867', border: '#2A3440', borderAlpha: 0.28 },
    light: 'bright', dark: false
  },
  'warm-evening': {
    id: 'warm-evening', label: 'Warm evening',
    palette: {
      bg: '#F0B27A', bgAlt: '#9C86B8', surface: '#FFF3E0', surfaceAlt: '#F5E2C8',
      ink: '#2B1D16', body: '#3D2A20', muted: '#6D5342', line: '#3A261B',
      accent1: '#D98A45', accent2: '#7E6AA0', accent3: '#9A5B32', highlight: '#F4C95D',
      success: '#5F8A58', danger: '#A84437', textOnAccent: '#FFFFFF', chromeInk: '#FFFFFF'
    },
    caption: { background: '#FFF5E6', backgroundAlpha: 0.92, ink: '#2B1D16', muted: '#6D5342', border: '#3A261B', borderAlpha: 0.28 },
    light: 'warm', dark: false
  },
  night: {
    id: 'night', label: 'Calm night',
    palette: {
      bg: '#0F1A38', bgAlt: '#27447A', surface: '#18264A', surfaceAlt: '#12203F',
      ink: '#F4EFE4', body: '#DDE4F2', muted: '#A8B6D1', line: '#9FB2D8',
      accent1: '#FFC978', accent2: '#7EA6E0', accent3: '#E3A35C', highlight: '#FFC978',
      success: '#7FBF95', danger: '#E66C5E', textOnAccent: '#151B2B', chromeInk: '#FFFFFF'
    },
    caption: { background: '#101C3A', backgroundAlpha: 0.9, ink: '#F7F2E7', muted: '#B8C4DA', border: '#9FB2D8', borderAlpha: 0.26 },
    light: 'night', dark: true
  },
  dramatic: {
    id: 'dramatic', label: 'Dramatic',
    palette: {
      bg: '#0C0C10', bgAlt: '#1A1216', surface: '#17171D', surfaceAlt: '#101015',
      ink: '#FAF4EA', body: '#E6DDD2', muted: '#B0A79C', line: '#D8CEC2',
      accent1: '#E5483D', accent2: '#FF9A3C', accent3: '#C46A5A', highlight: '#FF9A3C',
      success: '#88B47F', danger: '#E5483D', textOnAccent: '#FFFFFF', chromeInk: '#FFFFFF'
    },
    caption: { background: '#121216', backgroundAlpha: 0.9, ink: '#FBF6EC', muted: '#C4B9AC', border: '#E5483D', borderAlpha: 0.3 },
    light: 'dramatic', dark: true
  },
  clean: {
    id: 'clean', label: 'Clean explainer',
    palette: {
      bg: '#FDFCF8', bgAlt: '#CFE3F2', surface: '#FFFFFF', surfaceAlt: '#F2F7FB',
      ink: '#1F2833', body: '#2E3A48', muted: '#5F6E7E', line: '#2A3440',
      accent1: '#E0893C', accent2: '#4C86B8', accent3: '#D3644A', highlight: '#F4C95D',
      success: '#4E8C5A', danger: '#B5453C', textOnAccent: '#FFFFFF', chromeInk: '#1F2833'
    },
    caption: { background: '#FFFFFF', backgroundAlpha: 0.94, ink: '#1F2833', muted: '#4D5B6B', border: '#2A3440', borderAlpha: 0.2 },
    light: 'bright', dark: false
  }
};

const ALIASES = {
  'bright': 'bright', 'bright-day': 'bright', 'day': 'bright', 'daylight': 'bright', 'cheerful': 'bright', 'happy': 'bright', 'sunny': 'bright', 'joyful': 'bright', 'calm': 'bright', 'playful': 'bright', 'adventure': 'bright',
  'warm-evening': 'warm-evening', 'evening': 'warm-evening', 'dusk': 'warm-evening', 'sunset': 'warm-evening', 'warm': 'warm-evening', 'autumn': 'warm-evening', 'golden': 'warm-evening',
  'night': 'night', 'calm-night': 'night', 'mystery': 'night', 'gentle-night': 'night', 'starry': 'night', 'midnight': 'night', 'cozy-night': 'night',
  'dramatic': 'dramatic', 'tense': 'dramatic', 'tense-horror': 'dramatic', 'horror': 'dramatic', 'thriller': 'dramatic', 'dark': 'dramatic', 'suspense': 'dramatic', 'storm': 'dramatic',
  'clean': 'clean', 'clean-explainer': 'clean', 'explainer': 'clean', 'minimal': 'clean', 'white': 'clean', 'educational': 'clean'
};

function normalizeMood(mood) {
  if (!mood) return 'bright';
  const raw = String(mood).trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (MOODS[raw]) return raw;
  if (ALIASES[raw]) return ALIASES[raw];
  for (const key of Object.keys(ALIASES)) if (raw.includes(key)) return ALIASES[key];
  return 'bright';
}

function get(mood) {
  return MOODS[normalizeMood(mood)];
}

function list() { return Object.keys(MOODS); }

module.exports = { MOODS, ALIASES, normalizeMood, get, list };
