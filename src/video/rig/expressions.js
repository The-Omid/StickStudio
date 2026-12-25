'use strict';

const EXPRESSIONS = {
  neutral: { eyeOpen: 1, browY: 0, browAngle: 0, mouth: 'line', mouthCurve: 0 },
  calm: { eyeOpen: 0.9, browY: 0, browAngle: 0, mouth: 'softSmile', mouthCurve: 0.35 },
  happy: { eyeOpen: 0.78, browY: 0.02, browAngle: -0.06, mouth: 'smile', mouthCurve: 0.9 },
  curious: { eyeOpen: 1.12, browY: 0.04, browAngle: -0.16, mouth: 'smallO', mouthCurve: 0.1 },
  surprised: { eyeOpen: 1.38, browY: 0.08, browAngle: 0.08, mouth: 'o', mouthCurve: 0 },
  sad: { eyeOpen: 0.8, browY: -0.02, browAngle: 0.2, mouth: 'frown', mouthCurve: -0.75 },
  focused: { eyeOpen: 0.86, browY: -0.01, browAngle: 0.12, mouth: 'line', mouthCurve: -0.12 },
  thinking: { eyeOpen: 0.92, browY: 0.02, browAngle: -0.1, mouth: 'pursed', mouthCurve: -0.2 },
  worried: { eyeOpen: 1.0, browY: 0.02, browAngle: 0.22, mouth: 'smallO', mouthCurve: -0.4 },
  excited: { eyeOpen: 1.2, browY: 0.06, browAngle: -0.08, mouth: 'grin', mouthCurve: 0.95 },
  confident: { eyeOpen: 0.9, browY: -0.01, browAngle: 0.06, mouth: 'smirk', mouthCurve: 0.55 },
  confused: { eyeOpen: 1.05, browY: 0.03, browAngle: -0.18, mouth: 'wavy', mouthCurve: 0 },
  grief: { eyeOpen: 0.55, browY: -0.04, browAngle: 0.3, mouth: 'frown', mouthCurve: -1.0 },
  angry: { eyeOpen: 0.95, browY: -0.02, browAngle: 0.28, mouth: 'frown', mouthCurve: -0.7 },
  scared: { eyeOpen: 1.42, browY: 0.1, browAngle: 0.18, mouth: 'smallO', mouthCurve: -0.45 },
  bored: { eyeOpen: 0.62, browY: 0.0, browAngle: 0.04, mouth: 'line', mouthCurve: -0.15 },
  proud: { eyeOpen: 0.86, browY: 0.02, browAngle: -0.05, mouth: 'smile', mouthCurve: 0.8 },
  grateful: { eyeOpen: 0.72, browY: 0.02, browAngle: -0.1, mouth: 'softSmile', mouthCurve: 0.65 },
  embarrassed: { eyeOpen: 0.7, browY: 0.02, browAngle: 0.12, mouth: 'wavy', mouthCurve: -0.2 },
  hopeful: { eyeOpen: 1.08, browY: 0.05, browAngle: -0.14, mouth: 'softSmile', mouthCurve: 0.55 },
  relieved: { eyeOpen: 0.62, browY: 0.02, browAngle: -0.06, mouth: 'smile', mouthCurve: 0.5 },
  determined: { eyeOpen: 0.92, browY: -0.02, browAngle: 0.16, mouth: 'line', mouthCurve: 0.1 },
  awed: { eyeOpen: 1.3, browY: 0.08, browAngle: -0.16, mouth: 'o', mouthCurve: 0.2 },
  disgusted: { eyeOpen: 0.76, browY: -0.02, browAngle: 0.22, mouth: 'wavy', mouthCurve: -0.4 },
  sleepy: { eyeOpen: 0.34, browY: 0.01, browAngle: 0.04, mouth: 'smallO', mouthCurve: 0 },
  shy: { eyeOpen: 0.74, browY: 0.02, browAngle: 0.1, mouth: 'softSmile', mouthCurve: 0.5 }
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

module.exports = { EXPRESSIONS, getExpression, blinkFactor, list };
