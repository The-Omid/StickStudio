'use strict';

// Expression library: every face is built from movable upper lids, large white
// oval eyes, detached brows, pupils, highlights and a shape-driven mouth.
// Required storybook set: neutral, happy, laughing, sad, crying, angry, worried,
// scared, surprised, thinking, suspicious, proud, tired, shy (+ legacy aliases).
const EXPRESSIONS = {
  neutral: { eyeOpen: 1, lidTilt: 0, browY: 0, browAngle: 0, browAsym: 0, mouth: 'line', mouthCurve: 0, pupil: 0, tear: 0, sweat: 0, blush: 0 },
  calm: { eyeOpen: 0.86, lidTilt: 0.05, browY: 0.01, browAngle: -0.04, browAsym: 0, mouth: 'softSmile', mouthCurve: 0.35, pupil: 0, tear: 0, sweat: 0, blush: 0.15 },
  happy: { eyeOpen: 0.82, lidTilt: 0.12, browY: 0.03, browAngle: -0.08, browAsym: 0, mouth: 'smile', mouthCurve: 0.9, pupil: 0, tear: 0, sweat: 0, blush: 0.4 },
  laughing: { eyeOpen: 0.38, lidTilt: 0.14, browY: 0.04, browAngle: -0.12, browAsym: 0, mouth: 'laugh', mouthCurve: 1, pupil: 0, tear: 0.15, sweat: 0, blush: 0.45 },
  curious: { eyeOpen: 1.08, lidTilt: -0.02, browY: 0.05, browAngle: -0.1, browAsym: 0.45, mouth: 'smallO', mouthCurve: 0.1, pupil: 0.1, tear: 0, sweat: 0, blush: 0 },
  surprised: { eyeOpen: 1.32, lidTilt: -0.05, browY: 0.1, browAngle: 0.04, browAsym: 0, mouth: 'o', mouthCurve: 0, pupil: -0.15, tear: 0, sweat: 0.2, blush: 0 },
  sad: { eyeOpen: 0.72, lidTilt: 0.16, browY: -0.02, browAngle: 0.22, browAsym: 0, mouth: 'frown', mouthCurve: -0.75, pupil: 0.1, tear: 0, sweat: 0, blush: 0 },
  crying: { eyeOpen: 0.55, lidTilt: 0.18, browY: -0.03, browAngle: 0.28, browAsym: 0, mouth: 'cry', mouthCurve: -1, pupil: 0.1, tear: 1, sweat: 0, blush: 0.25 },
  focused: { eyeOpen: 0.84, lidTilt: 0.1, browY: -0.01, browAngle: 0.12, browAsym: 0, mouth: 'line', mouthCurve: -0.1, pupil: 0, tear: 0, sweat: 0, blush: 0 },
  thinking: { eyeOpen: 0.78, lidTilt: 0.08, browY: 0.03, browAngle: -0.06, browAsym: 0.55, mouth: 'pursed', mouthCurve: -0.1, pupil: -0.45, tear: 0, sweat: 0, blush: 0 },
  suspicious: { eyeOpen: 0.6, lidTilt: 0.14, browY: 0.01, browAngle: 0.22, browAsym: 0.5, mouth: 'smirk', mouthCurve: 0.35, pupil: -0.35, tear: 0, sweat: 0, blush: 0 },
  worried: { eyeOpen: 0.94, lidTilt: 0.12, browY: 0.02, browAngle: 0.22, browAsym: 0.15, mouth: 'wavy', mouthCurve: -0.35, pupil: 0.05, tear: 0, sweat: 0.35, blush: 0 },
  scared: { eyeOpen: 1.34, lidTilt: -0.04, browY: 0.09, browAngle: 0.18, browAsym: 0.1, mouth: 'gasp', mouthCurve: -0.3, pupil: -0.2, tear: 0, sweat: 0.6, blush: 0 },
  angry: { eyeOpen: 0.8, lidTilt: 0.15, browY: -0.02, browAngle: 0.34, browAsym: 0, mouth: 'frown', mouthCurve: -0.8, pupil: 0, tear: 0, sweat: 0, blush: 0.15 },
  proud: { eyeOpen: 0.82, lidTilt: 0.1, browY: 0.03, browAngle: -0.06, browAsym: 0, mouth: 'smile', mouthCurve: 0.8, pupil: 0, tear: 0, sweat: 0, blush: 0.3 },
  tired: { eyeOpen: 0.42, lidTilt: 0.15, browY: 0.0, browAngle: 0.14, browAsym: 0, mouth: 'line', mouthCurve: -0.2, pupil: 0.1, tear: 0, sweat: 0.15, blush: 0 },
  shy: { eyeOpen: 0.66, lidTilt: 0.1, browY: 0.02, browAngle: 0.12, browAsym: 0.1, mouth: 'softSmile', mouthCurve: 0.45, pupil: 0.35, tear: 0, sweat: 0, blush: 0.55 },
  excited: { eyeOpen: 1.16, lidTilt: -0.02, browY: 0.07, browAngle: -0.1, browAsym: 0, mouth: 'grin', mouthCurve: 0.95, pupil: 0, tear: 0, sweat: 0, blush: 0.35 },
  confident: { eyeOpen: 0.82, lidTilt: 0.1, browY: -0.01, browAngle: 0.08, browAsym: 0.1, mouth: 'smirk', mouthCurve: 0.55, pupil: 0, tear: 0, sweat: 0, blush: 0 },
  confused: { eyeOpen: 1.02, lidTilt: 0.02, browY: 0.03, browAngle: -0.16, browAsym: 0.6, mouth: 'wavy', mouthCurve: 0, pupil: -0.2, tear: 0, sweat: 0, blush: 0 },
  grief: { eyeOpen: 0.5, lidTilt: 0.18, browY: -0.04, browAngle: 0.34, browAsym: 0, mouth: 'frown', mouthCurve: -1, pupil: 0.1, tear: 0.5, sweat: 0, blush: 0 },
  bored: { eyeOpen: 0.5, lidTilt: 0.14, browY: 0.0, browAngle: 0.04, browAsym: 0, mouth: 'line', mouthCurve: -0.15, pupil: 0.2, tear: 0, sweat: 0, blush: 0 },
  grateful: { eyeOpen: 0.64, lidTilt: 0.12, browY: 0.03, browAngle: -0.1, browAsym: 0, mouth: 'softSmile', mouthCurve: 0.65, pupil: 0, tear: 0.1, sweat: 0, blush: 0.35 },
  embarrassed: { eyeOpen: 0.66, lidTilt: 0.12, browY: 0.02, browAngle: 0.14, browAsym: 0.2, mouth: 'wavy', mouthCurve: -0.15, pupil: 0.3, tear: 0, sweat: 0.4, blush: 0.6 },
  hopeful: { eyeOpen: 1.02, lidTilt: -0.02, browY: 0.06, browAngle: -0.12, browAsym: 0, mouth: 'softSmile', mouthCurve: 0.55, pupil: -0.2, tear: 0, sweat: 0, blush: 0.2 },
  relieved: { eyeOpen: 0.58, lidTilt: 0.14, browY: 0.02, browAngle: -0.06, browAsym: 0, mouth: 'smile', mouthCurve: 0.5, pupil: 0, tear: 0, sweat: 0, blush: 0.25 },
  determined: { eyeOpen: 0.84, lidTilt: 0.12, browY: -0.02, browAngle: 0.2, browAsym: 0, mouth: 'line', mouthCurve: 0.12, pupil: 0, tear: 0, sweat: 0, blush: 0 },
  awed: { eyeOpen: 1.24, lidTilt: 0.0, browY: 0.09, browAngle: -0.14, browAsym: 0, mouth: 'o', mouthCurve: 0.2, pupil: -0.1, tear: 0, sweat: 0, blush: 0.15 },
  disgusted: { eyeOpen: 0.68, lidTilt: 0.16, browY: -0.02, browAngle: 0.24, browAsym: 0.15, mouth: 'wavy', mouthCurve: -0.45, pupil: 0, tear: 0, sweat: 0, blush: 0 },
  sleepy: { eyeOpen: 0.24, lidTilt: 0.16, browY: 0.01, browAngle: 0.04, browAsym: 0, mouth: 'smallO', mouthCurve: 0, pupil: 0.15, tear: 0, sweat: 0, blush: 0 }
};

function getExpression(name) {
  return EXPRESSIONS[name] || EXPRESSIONS.neutral;
}

function blinkFactor(t, seed) {
  const period = 4.1 + ((seed || 0) % 7) * 0.23;
  const phase = ((t + (seed || 0) * 0.37) % period + period) % period;
  if (phase < 0.13) return Math.max(0.08, Math.abs(phase - 0.065) / 0.065);
  return 1;
}

function list() {
  return Object.keys(EXPRESSIONS).sort();
}

const STORYBOOK_REQUIRED = ['neutral', 'happy', 'laughing', 'sad', 'crying', 'angry', 'worried', 'scared', 'surprised', 'thinking', 'suspicious', 'proud', 'tired', 'shy'];

module.exports = { EXPRESSIONS, getExpression, blinkFactor, list, STORYBOOK_REQUIRED };
