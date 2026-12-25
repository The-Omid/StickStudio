'use strict';

const util = require('../util');

const BLUEPRINTS = {
  'diagnostic-ladder': {
    name: 'Diagnostic Ladder',
    thesis: 'We climb levels of understanding {topic}, from the obvious answer to the useful one.',
    throughline: 'Each rung deletes a simpler explanation and reveals a deeper mechanism.',
    chapters: ['The Question Everyone Asks', 'The Convenient Answer', 'The Hidden Mechanism', 'The Cost of Ignoring It', 'The Working Method', 'What Changes Tomorrow']
  },
  'system-autopsy': {
    name: 'System Autopsy',
    thesis: '{topic} behaves like a system with parts, incentives, and feedback loops that can be understood.',
    throughline: 'We open the system one layer at a time, from symptom to structure to leverage point.',
    chapters: ['The Symptom', 'Opening the Casing', 'The Feedback Loop', 'Where the Leverage Is', 'The Repair', 'The New Normal']
  },
  'parable-reset': {
    name: 'Parable and Reset',
    thesis: 'A small story about {topic} reveals a pattern you can recognize in your own life.',
    throughline: 'A single character meets a repeating situation, changes one action, and watches the outcome change.',
    chapters: ['A Small Story', 'The Same Day Again', 'The Hidden Pattern', 'The Choice', 'The Consequence', 'The Lesson That Sticks']
  },
  'scale-ladder': {
    name: 'Scale Ladder',
    thesis: 'Understanding {topic} means moving between scales: the single moment and the long pattern.',
    throughline: 'Zoom in to the mechanism, zoom out to the pattern, then return to the present.',
    chapters: ['The Close-Up', 'The Mechanism', 'The Wider Pattern', 'The Evidence', 'The Practical Rule', 'Back to You']
  },
  'business-machine': {
    name: 'Business Machine',
    thesis: '{topic} is a machine of inputs, decisions, and outcomes; improving it means seeing the machine clearly.',
    throughline: 'We trace one decision through input, process, output, and consequence.',
    chapters: ['The Machine in the Room', 'Inputs and Incentives', 'The Bottleneck', 'The Trade-off', 'The Operating Rule', 'The Compounding Effect']
  },
  'habit-loop': {
    name: 'Habit Loop',
    thesis: 'Habits defeat us when we treat {topic} as a willpower problem instead of a system problem.',
    throughline: 'Cue, routine, reward, and environment: each scene changes one link and shows the result.',
    chapters: ['The Moment You Repeat', 'The Cue You Miss', 'The Routine That Damps the Signal', 'The Environment Trap', 'The Smaller Loop', 'The Life That Fits']
  }
};

function chooseBlueprint(topic) {
  const text = String(topic || '').toLowerCase();
  if (/habit|focus|routine|discipline|procrastinat|عادت|تمرکز/.test(text)) return 'habit-loop';
  if (/science|brain|memory|biology|physics|ذهن|مغز|علم/.test(text)) return 'scale-ladder';
  if (/business|market|money|company|startup|کسب|پول/.test(text)) return 'business-machine';
  if (/story|parable|life|lesson|داستان|قصه/.test(text)) return 'parable-reset';
  if (/system|failure|risk|incentive|سیستم/.test(text)) return 'system-autopsy';
  return 'diagnostic-ladder';
}

function getBlueprint(name) {
  return BLUEPRINTS[name] || BLUEPRINTS['diagnostic-ladder'];
}

const SCENE_INTENT = ['setup', 'explanation', 'escalation', 'turn', 'payoff', 'resolution'];

function list() {
  return Object.keys(BLUEPRINTS).sort();
}

module.exports = { BLUEPRINTS, chooseBlueprint, getBlueprint, SCENE_INTENT, list };
