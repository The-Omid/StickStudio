#!/usr/bin/env node
'use strict';

// Rebuilds the new-style sample line-up from original story definitions.
// Run: node scripts/create-samples.js [id ...]

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const core = require(path.join(root, 'src/video/studio-core'));

function wordTimings(text, start, end) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const span = Math.max(0.2, end - start);
  const weights = words.map((w) => Math.max(1, w.replace(/[\u200c\-.,،؛;:!?؟"'«»()]/g, '').length + 0.6));
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let cur = start;
  return words.map((w, i) => {
    const d = span * (weights[i] / total);
    const s = Math.round(cur * 1000) / 1000;
    const e = Math.round(Math.min(end, cur + d) * 1000) / 1000;
    cur += d;
    return { start: s, end: e, text: w };
  });
}
function cue(text, start, end, role) {
  return { text, role: role || 'explanation', start, end, layout: role === 'pop' ? 'pop' : 'auto', emphasis: [], wordReveal: true, wordTimings: wordTimings(text, start, end) };
}
const CONTRIB = (angle, sources, editorial) => ({ angle, research: [], sources: sources || [], editorialDecisions: editorial || ['Original story, cast, set and shot plan written for StickStudio.'], personalPerspective: angle });

function childAdventure() {
  return {
    title: 'The Kite in the Clover', logline: 'Two friends find a lost ball in a sunny park, play together and head home before sunset.',
    topic: 'friendship and play', locale: 'en', mode: 'explainer', theme: 'storybook-bright', format: '16:9',
    features: { captions: true, popups: false, bubbles: false, text: true, chrome: false, wordReveal: true },
    storyShape: 'adventure',
    contribution: CONTRIB('A small kindness story for children about sharing a found toy and playing together.', [], ['Kept every caption to a short present-tense line; no brand or existing story referenced.']),
    scenes: [
      {
        id: 's01', title: 'A Find in the Clover', setting: 'park', mood: 'bright', duration: 8, timeOfDay: 'day',
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'twoShot', at: 1.2, move: 1.1 }, { shot: 'medium', target: 'setareh', at: 5.2, move: 1.1 }] },
        cast: [
          { id: 'setareh', cast: 'setareh', name: 'Setareh', x: 680, y: 760, facing: 1, height: 300, expression: 'curious' },
          { id: 'kian', cast: 'kian', name: 'Kian', x: 1260, y: 760, facing: -1, height: 310, expression: 'happy' }
        ],
        props: [{ id: 'ball', kind: 'ball', x: 1130, y: 730, scale: 0.5, color: 'accent1' }],
        actions: [
          { actor: 'setareh', action: 'wave', at: 0.3, dur: 0.9 },
          { actor: 'kian', action: 'walkTo', at: 1.3, dur: 1.2, params: { x: 1040 } },
          { actor: 'setareh', action: 'point', at: 2.8, dur: 1.0, params: { x: 1130, y: 700 } },
          { actor: 'kian', action: 'crouch', at: 4.0, dur: 0.9 },
          { actor: 'setareh', action: 'cheer', at: 5.2, dur: 0.9 },
          { actor: 'kian', action: 'jumpForJoy', at: 6.3, dur: 0.8 }
        ],
        text: [cue('Look what we found!', 0.5, 3.1), cue('A bright ball in the clover!', 3.3, 6.2), cue('Let us play together.', 6.2, 7.9)]
      },
      {
        id: 's02', title: 'One Big Kick', setting: 'park', mood: 'bright', duration: 8, timeOfDay: 'day',
        camera: { shots: [{ shot: 'twoShot', at: 0, move: 0.5 }, { shot: 'medium', target: 'kian', at: 2.0, move: 1.1 }, { shot: 'medium', target: 'setareh', at: 5.0, move: 1.1 }] },
        cast: [
          { id: 'setareh', cast: 'setareh', name: 'Setareh', x: 720, y: 760, facing: 1, height: 300, expression: 'happy' },
          { id: 'kian', cast: 'kian', name: 'Kian', x: 1200, y: 760, facing: -1, height: 310, expression: 'determined' }
        ],
        props: [{ id: 'ball', kind: 'ball', x: 960, y: 730, scale: 0.5, color: 'accent1' }],
        actions: [
          { actor: 'kian', action: 'kick', at: 0.6, dur: 0.8 },
          { actor: 'setareh', action: 'runTo', at: 1.6, dur: 1.2, params: { x: 900 } },
          { actor: 'setareh', action: 'kick', at: 3.0, dur: 0.8 },
          { actor: 'kian', action: 'celebrate', at: 4.1, dur: 1.0 },
          { actor: 'setareh', action: 'laugh', at: 5.3, dur: 1.0 },
          { actor: 'kian', action: 'jumpForJoy', at: 6.4, dur: 0.8 },
          { actor: 'setareh', action: 'clap', at: 7.0, dur: 0.8 }
        ],
        text: [cue('Ready, set, kick!', 0.4, 2.8), cue('It bounces high and far.', 3.0, 5.6), cue('Your turn now, Setareh.', 5.8, 7.9)]
      },
      {
        id: 's03', title: 'Home Before Sunset', setting: 'park', mood: 'warm-evening', duration: 8, timeOfDay: 'day',
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'twoShot', at: 2.0, move: 1.1 }, { shot: 'medium', target: 'kian', at: 5.0, move: 1.1 }] },
        cast: [
          { id: 'setareh', cast: 'setareh', name: 'Setareh', x: 640, y: 760, facing: 1, height: 300, expression: 'happy' },
          { id: 'kian', cast: 'kian', name: 'Kian', x: 1280, y: 760, facing: -1, height: 310, expression: 'happy' }
        ],
        props: [],
        actions: [
          { actor: 'setareh', action: 'wave', at: 0.4, dur: 0.9 },
          { actor: 'kian', action: 'walkTo', at: 1.2, dur: 1.4, params: { x: 1020 } },
          { actor: 'setareh', action: 'walkTo', at: 1.4, dur: 1.3, params: { x: 860 } },
          { actor: 'kian', action: 'gesture', at: 3.2, dur: 1.0, params: { style: 'offer' } },
          { actor: 'setareh', action: 'clap', at: 4.6, dur: 1.0 },
          { actor: 'kian', action: 'cheer', at: 5.9, dur: 0.9 },
          { actor: 'setareh', action: 'smile', at: 6.9, dur: 0.8 }
        ],
        text: [cue('The sky turns warm.', 0.4, 2.8), cue('Time to carry the ball home.', 3.0, 5.7), cue('Same place tomorrow!', 5.8, 7.9)]
      }
    ]
  };
}

function nightMystery() {
  const G = 1236;
  return {
    title: 'The Tiny Light', logline: 'On a gentle night, an old neighbour and a young woman follow a tiny glow to find the garden lantern.',
    topic: 'gentle night mystery', locale: 'en', mode: 'explainer', theme: 'storybook-bright', format: '9:16',
    features: { captions: true, popups: false, bubbles: false, text: true, chrome: false, wordReveal: true },
    storyShape: 'mystery',
    contribution: CONTRIB('A calm, non-scary mystery about noticing a small light and solving it together.', [], ['No horror, jump scares or distress; night mood uses one warm light source.']),
    scenes: [
      {
        id: 's01', title: 'Where Did the Light Go?', setting: 'park', mood: 'night', timeOfDay: 'night', duration: 9,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.6 }, { shot: 'medium', target: 'tara', at: 2.4, move: 1.2 }, { shot: 'twoShot', at: 5.2, move: 1.1 }] },
        cast: [
          { id: 'tara', cast: 'tara', name: 'Tara', x: 330, y: G, facing: 1, height: 470, expression: 'curious' },
          { id: 'hossein', cast: 'hossein', name: 'Hossein', x: 760, y: G, facing: -1, height: 440, expression: 'thinking' }
        ],
        props: [],
        actions: [
          { actor: 'tara', action: 'lookAt', at: 0.4, dur: 1.1, params: { target: 'hossein' } },
          { actor: 'hossein', action: 'gesture', at: 1.5, dur: 1.1, params: { style: 'consider' } },
          { actor: 'tara', action: 'search', at: 2.8, dur: 1.3 },
          { actor: 'hossein', action: 'point', at: 4.2, dur: 1.0, params: { x: 540, y: G - 420 } },
          { actor: 'tara', action: 'crouch', at: 5.4, dur: 1.1 },
          { actor: 'hossein', action: 'react', at: 6.8, dur: 1.0, expression: 'surprised' }
        ],
        text: [cue('The garden lantern is gone.', 0.5, 3.4), cue('Everything else is quiet.', 3.6, 6.2), cue('Wait — a tiny glow!', 6.3, 8.8)]
      },
      {
        id: 's02', title: 'Under the Leaves', setting: 'park', mood: 'night', timeOfDay: 'night', duration: 9,
        camera: { shots: [{ shot: 'medium', target: 'tara', at: 0, move: 0.6 }, { shot: 'closeUp', target: 'hossein', at: 3.0, move: 1.3 }, { shot: 'twoShot', at: 6.0, move: 1.2 }] },
        cast: [
          { id: 'tara', cast: 'tara', name: 'Tara', x: 360, y: G, facing: 1, height: 470, expression: 'hopeful' },
          { id: 'hossein', cast: 'hossein', name: 'Hossein', x: 760, y: G, facing: -1, height: 440, expression: 'happy' }
        ],
        props: [],
        actions: [
          { actor: 'tara', action: 'crouch', at: 0.4, dur: 1.1 },
          { actor: 'hossein', action: 'lean', at: 1.8, dur: 1.0 },
          { actor: 'tara', action: 'lift', at: 3.0, dur: 1.0 },
          { actor: 'hossein', action: 'laugh', at: 4.2, dur: 1.0 },
          { actor: 'tara', action: 'smile', at: 5.4, dur: 1.0 },
          { actor: 'hossein', action: 'clap', at: 6.4, dur: 1.0 },
          { actor: 'tara', action: 'gesture', at: 7.4, dur: 1.0, params: { style: 'offer' } }
        ],
        text: [cue('It was under the leaves.', 0.5, 3.2), cue('The little light is safe.', 3.4, 6.0), cue('Let us hang it back up.', 6.2, 8.8)]
      }
    ]
  };
}

function persianFamily() {
  const G = 1236;
  return {
    title: 'چای عصر جمعه', logline: 'یک عصر آرام، مادر و کودک و پدربزرگ دور هم چای می‌نوشند و ماجرای کوچکی را به خنده می‌گذرانند.',
    topic: 'خانواده و مهربانی روزمره', locale: 'fa', mode: 'explainer', theme: 'storybook-bright', format: '9:16',
    pack: 'iranian',
    features: { captions: true, popups: false, bubbles: false, text: true, chrome: false, wordReveal: true },
    storyShape: 'slice-of-life',
    contribution: CONTRIB('A warm Persian everyday family moment with a mother, a child and a grandfather; original characters and dialogue.', [], ['Captions are short Persian sentences with word-by-word reveal; no stereotypes.']),
    scenes: [
      {
        id: 's01', title: 'عطر چای تازه', setting: 'kitchen', mood: 'warm-evening', timeOfDay: 'day', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.6 }, { shot: 'medium', target: 'niloofar', at: 1.6, move: 1.1 }, { shot: 'twoShot', at: 4.8, move: 1.1 }] },
        cast: [
          { id: 'niloofar', cast: 'niloofar', name: 'نیلوفر', x: 250, y: G, facing: 1, height: 470, expression: 'happy' },
          { id: 'kian', cast: 'kian', name: 'کیان', x: 540, y: G, facing: 1, height: 320, expression: 'excited' },
          { id: 'hossein', cast: 'hossein', name: 'حسین', x: 820, y: G, facing: -1, height: 430, expression: 'calm' }
        ],
        props: [],
        actions: [
          { actor: 'niloofar', action: 'gesture', at: 0.3, dur: 1.0, params: { style: 'offer' } },
          { actor: 'kian', action: 'jumpForJoy', at: 1.4, dur: 0.9 },
          { actor: 'hossein', action: 'nod', at: 2.6, dur: 0.9 },
          { actor: 'niloofar', action: 'lift', at: 3.6, dur: 1.0 },
          { actor: 'kian', action: 'reach', at: 4.8, dur: 0.9, params: { x: 500, y: 1090 } },
          { actor: 'hossein', action: 'smile', at: 6.0, dur: 1.0 },
          { actor: 'niloofar', action: 'clap', at: 7.0, dur: 0.8 }
        ],
        text: [cue('عطر چای تازه پیچیده است.', 0.5, 3.2), cue('کیان فنجان را می‌خواهد.', 3.3, 6.0), cue('پدربزرگ لبخند می‌زند.', 6.1, 7.9)]
      },
      {
        id: 's02', title: 'قصه‌های قدیمی', setting: 'home', mood: 'warm-evening', timeOfDay: 'day', duration: 8,
        camera: { shots: [{ shot: 'twoShot', at: 0, move: 0.6 }, { shot: 'medium', target: 'hossein', at: 2.0, move: 1.1 }, { shot: 'medium', target: 'kian', at: 5.2, move: 1.1 }] },
        cast: [
          { id: 'niloofar', cast: 'niloofar', name: 'نیلوفر', x: 250, y: G, facing: 1, height: 470, expression: 'happy' },
          { id: 'kian', cast: 'kian', name: 'کیان', x: 540, y: G, facing: 1, height: 320, expression: 'curious' },
          { id: 'hossein', cast: 'hossein', name: 'حسین', x: 820, y: G, facing: -1, height: 430, expression: 'happy' }
        ],
        props: [],
        actions: [
          { actor: 'hossein', action: 'gesture', at: 0.4, dur: 1.1, params: { style: 'explain' } },
          { actor: 'kian', action: 'listen', at: 1.6, dur: 0.9 },
          { actor: 'niloofar', action: 'laugh', at: 2.8, dur: 1.0 },
          { actor: 'hossein', action: 'gesture', at: 4.0, dur: 1.0, params: { style: 'explain' } },
          { actor: 'kian', action: 'think', at: 5.3, dur: 1.0 },
          { actor: 'niloofar', action: 'smile', at: 6.4, dur: 1.0 },
          { actor: 'kian', action: 'laugh', at: 7.0, dur: 0.9 }
        ],
        text: [cue('پدربزرگ قصه‌ای تعریف می‌کند.', 0.5, 3.3), cue('کیان با دقت گوش می‌دهد.', 3.4, 6.0), cue('خانه پر از خنده می‌شود.', 6.1, 7.9)]
      },
      {
        id: 's03', title: 'قرار فردا', setting: 'home', mood: 'bright', timeOfDay: 'day', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.6 }, { shot: 'twoShot', at: 2.0, move: 1.1 }, { shot: 'medium', target: 'niloofar', at: 5.4, move: 1.1 }] },
        cast: [
          { id: 'niloofar', cast: 'niloofar', name: 'نیلوفر', x: 250, y: G, facing: 1, height: 470, expression: 'happy' },
          { id: 'kian', cast: 'kian', name: 'کیان', x: 540, y: G, facing: 1, height: 320, expression: 'excited' },
          { id: 'hossein', cast: 'hossein', name: 'حسین', x: 820, y: G, facing: -1, height: 430, expression: 'happy' }
        ],
        props: [{ id: 'cup', kind: 'cup', x: 500, y: G - 190, scale: 0.45 }],
        actions: [
          { actor: 'kian', action: 'wave', at: 0.4, dur: 0.9 },
          { actor: 'niloofar', action: 'clap', at: 1.4, dur: 1.0 },
          { actor: 'hossein', action: 'gesture', at: 2.6, dur: 1.0, params: { style: 'open' } },
          { actor: 'kian', action: 'hug', at: 3.8, dur: 1.1, params: { target: 'hossein' } },
          { actor: 'niloofar', action: 'smile', at: 5.2, dur: 1.0 },
          { actor: 'hossein', action: 'cheer', at: 6.4, dur: 0.9 }
        ],
        text: [cue('قرار شد فردا باز هم مهمانی بگیرند.', 0.5, 3.6), cue('خنده‌ها تا دم در همراهشان است.', 3.7, 6.2), cue('این بهترین عصر جمعه بود.', 6.3, 7.9)]
      }
    ]
  };
}

function agentEn() {
  return {
    title: 'The Garden Plan', logline: 'Two friends sit in a warm cafe and plan a shared community garden, one small decision at a time.',
    topic: 'planning a community garden with a friend', locale: 'en', mode: 'dialogue', theme: 'storybook-bright', format: '16:9',
    features: { captions: false, popups: false, bubbles: true, text: false, chrome: false },
    storyShape: 'problem-solution',
    contribution: CONTRIB('A short dialogue about choosing one small shared task instead of waiting for a perfect plan.', [], ['Dialogue kept natural and short; no real people or brands referenced.']),
    scenes: [
      {
        id: 's01', title: 'Two Cups, One Plan', setting: 'cafe', mood: 'warm-evening', duration: 9,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'twoShot', at: 0.8, move: 1.0 }, { shot: 'medium', target: 'mira', at: 4.8, move: 1.0 }] },
        cast: [
          { id: 'mira', cast: 'mira', name: 'Mira', x: 620, y: 760, facing: 1, height: 390, expression: 'thinking' },
          { id: 'dara', cast: 'dara', name: 'Dara', x: 1280, y: 760, facing: -1, height: 400, expression: 'happy' }
        ],
        props: [],
        dialogue: [
          { actor: 'mira', text: 'Where do we even start the garden?', at: 0.8, dur: 2.4, style: 'box' },
          { actor: 'dara', text: 'How about one sunny corner?', at: 3.5, dur: 2.3, style: 'box' },
          { actor: 'mira', text: 'And one small weekly task?', at: 6.2, dur: 2.2, style: 'box' }
        ],
        actions: [
          { actor: 'mira', action: 'gesture', at: 0.3, dur: 1.0, params: { style: 'consider' } },
          { actor: 'dara', action: 'think', at: 1.6, dur: 1.0 },
          { actor: 'dara', action: 'point', at: 3.0, dur: 1.0, params: { x: 700, y: 540 } },
          { actor: 'mira', action: 'nod', at: 5.0, dur: 1.0 },
          { actor: 'dara', action: 'gesture', at: 6.4, dur: 1.0, params: { style: 'offer' } },
          { actor: 'mira', action: 'smile', at: 7.8, dur: 0.9 }
        ]
      },
      {
        id: 's02', title: 'A Small Promise', setting: 'cafe', mood: 'bright', duration: 9,
        camera: { shots: [{ shot: 'twoShot', at: 0, move: 0.6 }, { shot: 'medium', target: 'dara', at: 3.0, move: 1.0 }, { shot: 'medium', target: 'mira', at: 6.0, move: 1.0 }] },
        cast: [
          { id: 'mira', cast: 'mira', name: 'Mira', x: 620, y: 760, facing: 1, height: 390, expression: 'happy' },
          { id: 'dara', cast: 'dara', name: 'Dara', x: 1280, y: 760, facing: -1, height: 400, expression: 'confident' }
        ],
        dialogue: [
          { actor: 'dara', text: 'I will bring the seeds on Saturday.', at: 0.8, dur: 2.4, style: 'box' },
          { actor: 'mira', text: 'I will ask the neighbours to help.', at: 3.5, dur: 2.5, style: 'box' },
          { actor: 'dara', text: 'Then the garden starts this week.', at: 6.3, dur: 2.2, style: 'box' }
        ],
        actions: [
          { actor: 'dara', action: 'gesture', at: 0.3, dur: 1.0, params: { style: 'open' } },
          { actor: 'mira', action: 'listen', at: 1.8, dur: 1.0 },
          { actor: 'mira', action: 'clap', at: 4.2, dur: 1.0 },
          { actor: 'dara', action: 'laugh', at: 5.8, dur: 1.0 },
          { actor: 'mira', action: 'cheer', at: 7.2, dur: 0.9 }
        ]
      }
    ]
  };
}

function explainerEn() {
  return {
    title: 'One Small List', logline: 'A busy morning turns calm when two colleagues try one short list and start with a single task.',
    topic: 'problem-solution for everyday focus', locale: 'en', mode: 'explainer', theme: 'storybook-bright', format: '16:9',
    features: { captions: true, popups: false, bubbles: false, text: true, chrome: false, wordReveal: true },
    storyShape: 'problem-solution',
    contribution: CONTRIB('A tiny practical focus story: fewer open tabs, write one short list, start with one item.', [], ['No claims about productivity science or health outcomes.']),
    scenes: [
      {
        id: 's01', title: 'Too Many Tabs', setting: 'office', mood: 'clean', duration: 9,
        camera: { shots: [{ shot: 'medium', target: 'rana', at: 0, move: 0.6 }, { shot: 'twoShot', at: 2.2, move: 1.1 }, { shot: 'closeUp', target: 'omid', at: 5.4, move: 1.3 }] },
        cast: [
          { id: 'rana', cast: 'rana', name: 'Rana', x: 640, y: 760, facing: 1, height: 390, expression: 'worried' },
          { id: 'omid', cast: 'omid', name: 'Omid', x: 1280, y: 760, facing: -1, height: 400, expression: 'thinking' }
        ],
        props: [],
        actions: [
          { actor: 'rana', action: 'facepalm', at: 0.4, dur: 1.1 },
          { actor: 'omid', action: 'type', at: 1.7, dur: 1.2 },
          { actor: 'rana', action: 'gesture', at: 3.2, dur: 1.1, params: { style: 'explain' } },
          { actor: 'omid', action: 'think', at: 4.8, dur: 1.1 },
          { actor: 'rana', action: 'sigh', at: 6.2, dur: 1.0 },
          { actor: 'omid', action: 'react', at: 7.4, dur: 1.0, expression: 'curious' }
        ],
        text: [cue('Three tabs are open.', 0.5, 3.0), cue('Rana cannot choose one.', 3.2, 5.8), cue('Omid writes a tiny list.', 6.0, 8.8)]
      },
      {
        id: 's02', title: 'Start With One', setting: 'park', mood: 'bright', duration: 9,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.6 }, { shot: 'twoShot', at: 1.6, move: 1.1 }, { shot: 'medium', target: 'rana', at: 5.2, move: 1.1 }] },
        cast: [
          { id: 'rana', cast: 'rana', name: 'Rana', x: 640, y: 760, facing: 1, height: 390, expression: 'hopeful' },
          { id: 'omid', cast: 'omid', name: 'Omid', x: 1280, y: 760, facing: -1, height: 400, expression: 'happy' }
        ],
        props: [],
        actions: [
          { actor: 'rana', action: 'walkTo', at: 0.4, dur: 1.3, params: { x: 860 } },
          { actor: 'omid', action: 'gesture', at: 1.9, dur: 1.0, params: { style: 'offer' } },
          { actor: 'rana', action: 'nod', at: 3.2, dur: 1.0 },
          { actor: 'rana', action: 'write', at: 4.4, dur: 1.1 },
          { actor: 'omid', action: 'smile', at: 5.8, dur: 1.0 },
          { actor: 'rana', action: 'cheer', at: 6.8, dur: 1.0 },
          { actor: 'omid', action: 'clap', at: 7.6, dur: 0.9 }
        ],
        text: [cue('They pick just one task.', 0.5, 3.1), cue('Rana starts for five minutes.', 3.3, 6.0), cue('The list begins to shrink.', 6.2, 8.8)]
      }
    ]
  };
}

function animationEn() {
  return {
    title: 'Play Break', logline: 'Pure animation: two friends meet in a sunny park, play with a ball, then head home as the light turns warm.',
    topic: 'play and friendship', locale: 'en', mode: 'animation', theme: 'storybook-bright', format: '16:9',
    features: { captions: false, popups: false, bubbles: false, text: false, chrome: false },
    storyShape: 'adventure',
    contribution: CONTRIB('A wordless play vignette showing friendship through movement, shared props and a warm ending.', [], ['No text or symbols; story told through acting, props and camera.']),
    scenes: [
      {
        id: 's01', title: 'Park Play', setting: 'park', mood: 'bright', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'twoShot', at: 1.5, move: 1.1 }, { shot: 'medium', target: 'kian', at: 4.8, move: 1.1 }] },
        cast: [
          { id: 'kian', cast: 'kian', name: 'Kian', x: 700, y: 760, facing: 1, height: 330, expression: 'excited' },
          { id: 'setareh', cast: 'setareh', name: 'Setareh', x: 1240, y: 760, facing: -1, height: 320, expression: 'happy' }
        ],
        props: [{ id: 'ball', kind: 'ball', x: 960, y: 730, scale: 0.5, color: 'accent1' }],
        actions: [
          { actor: 'kian', action: 'wave', at: 0.3, dur: 0.9 },
          { actor: 'kian', action: 'kick', at: 1.5, dur: 0.8 },
          { actor: 'setareh', action: 'runTo', at: 2.6, dur: 1.2, params: { x: 900 } },
          { actor: 'setareh', action: 'kick', at: 4.1, dur: 0.8 },
          { actor: 'kian', action: 'jumpForJoy', at: 5.3, dur: 0.9 },
          { actor: 'setareh', action: 'laugh', at: 6.4, dur: 1.0 }
        ]
      },
      {
        id: 's02', title: 'Home as Light Turns Warm', setting: 'park', mood: 'warm-evening', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'twoShot', at: 2.0, move: 1.1 }, { shot: 'closeUp', target: 'setareh', at: 5.4, move: 1.3 }] },
        cast: [
          { id: 'kian', cast: 'kian', name: 'Kian', x: 680, y: 760, facing: 1, height: 330, expression: 'happy' },
          { id: 'setareh', cast: 'setareh', name: 'Setareh', x: 1260, y: 760, facing: -1, height: 320, expression: 'happy' }
        ],
        props: [],
        actions: [
          { actor: 'setareh', action: 'walkTo', at: 0.4, dur: 1.4, params: { x: 1000 } },
          { actor: 'kian', action: 'follow', at: 0.5, dur: 1.4, params: { target: 'setareh' } },
          { actor: 'kian', action: 'gesture', at: 2.4, dur: 1.0, params: { style: 'offer' } },
          { actor: 'setareh', action: 'clap', at: 3.8, dur: 1.0 },
          { actor: 'kian', action: 'cheer', at: 5.0, dur: 1.0 },
          { actor: 'setareh', action: 'smile', at: 6.2, dur: 1.0 },
          { actor: 'kian', action: 'wave', at: 7.0, dur: 0.8 }
        ]
      }
    ]
  };
}

function previewEn() {
  return {
    title: 'Three Quiet Signals', logline: 'A clean three-card explainer about noticing when a small habit is working.',
    topic: 'three quiet signals of a working habit', locale: 'en', mode: 'presentation', theme: 'storybook-bright', format: '16:9',
    features: { captions: true, popups: true, bubbles: false, text: true, chrome: false, wordReveal: true },
    storyShape: 'comparison',
    contribution: CONTRIB('A clean visual comparison of three simple signals; intentionally no factual claims or metrics.', [], ['Presentation uses three short cards; numbers are illustrative labels only, not statistics.']),
    scenes: [
      {
        id: 's01', title: 'Signal One', setting: 'explainer', mood: 'clean', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'medium', target: 'rana', at: 2.0, move: 1.1 }] },
        cast: [{ id: 'rana', cast: 'rana', name: 'Rana', x: 300, y: 760, facing: 1, height: 420, expression: 'thinking' }],
        presentation: [{ type: 'card', x: 760, y: 250, w: 980, h: 300, title: '1 · It gets easier to start', body: 'The first minute feels lighter than before.', at: 0.6, dur: 4.4 }, { type: 'takeawayStrip', text: 'Start is the signal.', at: 5.5, dur: 2.1 }],
        actions: [
          { actor: 'rana', action: 'gesture', at: 0.3, dur: 1.1, params: { style: 'explain' } },
          { actor: 'rana', action: 'nod', at: 2.2, dur: 1.0 },
          { actor: 'rana', action: 'point', at: 4.0, dur: 1.1, params: { x: 1100, y: 420 } },
          { actor: 'rana', action: 'smile', at: 6.2, dur: 1.0 }
        ],
        text: [cue('Notice how starting feels.', 0.5, 3.4), cue('Easier starts are a signal.', 3.6, 7.6)]
      },
      {
        id: 's02', title: 'Signal Two', setting: 'explainer', mood: 'clean', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'medium', target: 'omid', at: 2.0, move: 1.1 }] },
        cast: [{ id: 'omid', cast: 'omid', name: 'Omid', x: 300, y: 760, facing: 1, height: 420, expression: 'focused' }],
        presentation: [{ type: 'card', x: 760, y: 220, w: 980, h: 280, title: '2 · You return without a fight', body: 'Coming back takes less effort each time.', at: 0.6, dur: 4.2 }, { type: 'bar', x: 820, y: 550, w: 900, h: 280, title: 'Returning gets smoother', values: [{ label: 'Week 1', value: 3 }, { label: 'Week 2', value: 5 }, { label: 'Week 3', value: 7 }], at: 5.0, dur: 2.8 }],
        actions: [
          { actor: 'omid', action: 'gesture', at: 0.3, dur: 1.1, params: { style: 'offer' } },
          { actor: 'omid', action: 'reflect', at: 2.0, dur: 1.1 },
          { actor: 'omid', action: 'point', at: 4.0, dur: 1.1, params: { x: 1100, y: 460 } },
          { actor: 'omid', action: 'nod', at: 6.4, dur: 1.0 }
        ],
        text: [cue('Watch how you come back.', 0.5, 3.4), cue('Returning easily is signal two.', 3.6, 7.6)]
      },
      {
        id: 's03', title: 'Signal Three', setting: 'explainer', mood: 'bright', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'medium', target: 'rana', at: 2.0, move: 1.1 }] },
        cast: [{ id: 'rana', cast: 'rana', name: 'Rana', x: 300, y: 760, facing: 1, height: 420, expression: 'happy' }],
        presentation: [{ type: 'card', x: 760, y: 250, w: 980, h: 300, title: '3 · It fits your normal day', body: 'The habit shares space with your real life.', at: 0.6, dur: 4.3 }, { type: 'takeawayStrip', text: 'Small and repeatable wins.', at: 5.2, dur: 2.5 }],
        actions: [
          { actor: 'rana', action: 'gesture', at: 0.3, dur: 1.1, params: { style: 'open' } },
          { actor: 'rana', action: 'think', at: 2.0, dur: 1.0 },
          { actor: 'rana', action: 'clap', at: 4.0, dur: 1.0 },
          { actor: 'rana', action: 'cheer', at: 6.3, dur: 1.0 }
        ],
        text: [cue('Fit matters more than size.', 0.5, 3.4), cue('Small and steady is the goal.', 3.6, 7.6)]
      }
    ]
  };
}

function previewFa() {
  return {
    title: 'سه نشانه آرام', logline: 'یک توضیح سه‌کارتی آرام درباره نشانه‌های کوچک یک عادت خوب.',
    topic: 'نشانه‌های کوچک یک عادت خوب', locale: 'fa', mode: 'presentation', theme: 'storybook-bright', format: '16:9',
    features: { captions: true, popups: true, bubbles: false, text: true, chrome: false, wordReveal: true },
    storyShape: 'comparison',
    contribution: CONTRIB('ارائه ساده و بدون آمار درباره سه نشانه کوچک؛ همه متن‌ها اصلی هستند.', [], ['اعداد نمودار فقط نمونه تصویری‌اند و ادعای آماری نیستند.']),
    scenes: [
      {
        id: 's01', title: 'نشانه اول', setting: 'explainer', mood: 'clean', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'medium', target: 'niloofar', at: 2.0, move: 1.1 }] },
        cast: [{ id: 'niloofar', cast: 'niloofar', name: 'نیلوفر', x: 1500, y: 760, facing: -1, height: 400, expression: 'thinking' }],
        presentation: [{ type: 'card', x: 180, y: 250, w: 720, h: 300, title: '۱ · شروع آسان‌تر می‌شود', body: 'اولین دقیقه سبک‌تر از قبل است.', align: 'right', at: 0.6, dur: 4.3 }, { type: 'takeawayStrip', text: 'شروع، نشانه اول است.', align: 'right', at: 5.4, dur: 2.4 }],
        actions: [
          { actor: 'niloofar', action: 'gesture', at: 0.3, dur: 1.1, params: { style: 'explain' } },
          { actor: 'niloofar', action: 'nod', at: 2.2, dur: 1.0 },
          { actor: 'niloofar', action: 'point', at: 4.0, dur: 1.1, params: { x: 550, y: 420 } },
          { actor: 'niloofar', action: 'smile', at: 6.2, dur: 1.0 }
        ],
        text: [cue('به شروع کار دقت کنید.', 0.5, 3.4), cue('شروع آسان، نشانه خوبی است.', 3.6, 7.6)]
      },
      {
        id: 's02', title: 'نشانه دوم', setting: 'explainer', mood: 'clean', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'medium', target: 'omid', at: 2.0, move: 1.1 }] },
        cast: [{ id: 'omid', cast: 'omid', name: 'امید', x: 1500, y: 760, facing: -1, height: 410, expression: 'focused' }],
        presentation: [{ type: 'card', x: 180, y: 250, w: 720, h: 300, title: '۲ · بازگشت راحت‌تر است', body: 'هر بار برگشتن کمی ساده‌تر می‌شود.', align: 'right', at: 0.6, dur: 4.3 }, { type: 'bar', x: 900, y: 610, w: 520, h: 260, title: 'بازگشت روان‌تر', values: [{ label: 'هفته ۱', value: 3 }, { label: 'هفته ۲', value: 5 }, { label: 'هفته ۳', value: 7 }], at: 5.0, dur: 2.8 }],
        actions: [
          { actor: 'omid', action: 'gesture', at: 0.3, dur: 1.1, params: { style: 'offer' } },
          { actor: 'omid', action: 'reflect', at: 2.0, dur: 1.1 },
          { actor: 'omid', action: 'point', at: 4.0, dur: 1.1, params: { x: 550, y: 460 } },
          { actor: 'omid', action: 'nod', at: 6.4, dur: 1.0 }
        ],
        text: [cue('به بازگشت دقت کنید.', 0.5, 3.4), cue('برگشتن راحت، نشانه دوم است.', 3.6, 7.6)]
      },
      {
        id: 's03', title: 'نشانه سوم', setting: 'explainer', mood: 'bright', duration: 8,
        camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'medium', target: 'niloofar', at: 2.0, move: 1.1 }] },
        cast: [{ id: 'niloofar', cast: 'niloofar', name: 'نیلوفر', x: 1500, y: 760, facing: -1, height: 400, expression: 'happy' }],
        presentation: [{ type: 'card', x: 180, y: 250, w: 720, h: 300, title: '۳ · در روز عادی جا می‌شود', body: 'عادت خوب با زندگی واقعی هم‌خانه می‌شود.', align: 'right', at: 0.6, dur: 4.3 }, { type: 'takeawayStrip', text: 'کوچک و تکرارشدنی برنده است.', align: 'right', at: 5.2, dur: 2.6 }],
        actions: [
          { actor: 'niloofar', action: 'gesture', at: 0.3, dur: 1.1, params: { style: 'open' } },
          { actor: 'niloofar', action: 'think', at: 2.0, dur: 1.0 },
          { actor: 'niloofar', action: 'clap', at: 4.0, dur: 1.0 },
          { actor: 'niloofar', action: 'cheer', at: 6.3, dur: 1.0 }
        ],
        text: [cue('اندازه مهم نیست، جا شدن مهم است.', 0.5, 3.8), cue('کوچک و پیوسته، هدف اصلی است.', 4.0, 7.6)]
      }
    ]
  };
}

const SCRIPTS = {
  'example-child-adventure-en': childAdventure,
  'example-night-mystery-en': nightMystery,
  'example-persian-family-fa': persianFamily,
  'example-agent-en': agentEn,
  'example-explainer-en': explainerEn,
  'example-animation-en': animationEn,
  'example-preview-en': previewEn,
  'example-preview-fa': previewFa
};

const NARRATION = {
  'example-word-reveal-en': {
    file: 'sample-word-reveal-en.md',
    markdown: `# Why small steps grow\n\nA single acorn looks too small to matter. So does one five minute walk, or one page read before bed. Yet a forest is built from acorns, and a calm mind is built from small steps.\n\nStart with a step so small that it feels almost easy. Repeat it on an ordinary day. When you miss a day, return without a fight.\n\nThe goal is not a perfect week. The goal is a direction you can keep choosing.`,
    opts: { locale: 'en', format: '16:9', mode: 'explainer', stylePack: 'storybook-bright', features: { captions: true, wordReveal: true }, shape: 'problem-solution', angle: 'A short visual essay that reframes habit building as direction rather than perfection.', sources: [], editorialDecisions: ['Original text written for this sample; no statistics or external claims.'] }
  },
  'example-agent-fa': {
    file: 'sample-agent-fa.md',
    markdown: `# صبح یک مادر\n\nصبح زود، مادر پرده را کنار می‌زند و نور به اتاق می‌آید. دختر کوچکش کیف مدرسه را پیدا نمی‌کند.\n\nمادر آرام کنارش می‌نشیند و می‌گوید اول نفس بگیریم. آن‌ها با هم اتاق را نگاه می‌کنند و کیف زیر میز پیدا می‌شود.\n\nخنده‌کنان از خانه بیرون می‌روند. یک روز عادی، با کمی آرامش شروع می‌شود.`,
    opts: { locale: 'fa', format: '16:9', mode: 'explainer', stylePack: 'storybook-bright', features: { captions: true, wordReveal: true }, shape: 'slice-of-life', angle: 'یک صحنه کوتاه و گرم از زندگی روزمره مادر و کودک، با تمرکز بر آرامش.', sources: [], editorialDecisions: ['متن اصلی و بدون آمار یا نقل قول بیرونی.'] }
  }
};

async function main() {
  const wanted = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const ids = wanted.length ? wanted : Object.keys(SCRIPTS).concat(Object.keys(NARRATION));
  let failed = 0;
  for (const id of ids) {
    let res;
    if (SCRIPTS[id]) {
      const script = SCRIPTS[id]();
      const keepProps = new Set(['ball', 'cup', 'book', 'lightbulb']);
      for (const sc of script.scenes) {
        delete sc.camera;
        sc.fillMotion = false;
        for (const a of sc.cast || []) a.enter = false;
        sc.props = (sc.props || []).filter((p) => keepProps.has(p.kind) && p.kind === 'ball');
      }
      res = await core.create({ id, director: script, auto: true, stylePack: script.theme, audio: true });
    } else if (NARRATION[id]) {
      const def = NARRATION[id];
      const file = path.join(root, 'docs', 'examples', def.file);
      fs.writeFileSync(file, def.markdown);
      res = await core.create(Object.assign({ id, narrationPath: file, auto: true }, def.opts));
    } else { console.log('unknown sample ' + id); failed++; continue; }
    const ok = res.ok !== false;
    console.log((ok ? 'OK   ' : 'FAIL ') + id + (res.plan ? ' · scenes ' + res.plan.scenes + ' · ' + res.plan.durationSec + 's' : '') + (res.ok === false ? ' · ' + JSON.stringify((res.plan && res.plan.errors) || res.errors || res).slice(0, 900) : ''));
    if (!ok) failed++;
  }
  process.exitCode = failed ? 1 : 0;
}
if (require.main === module) main().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
module.exports = { SCRIPTS, NARRATION };
