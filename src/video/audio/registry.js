'use strict';

// Sound vocabulary shared by the DSL, composer, planner, studio and renderer.
// All sounds are synthesized offline by src/video/audio/synth.js (no samples,
// no network, no human voice; instrumental music and physical effects only).

const SFX = {
  impact: { desc: 'Short low sudden impact hit', dur: 0.5 },
  thud: { desc: 'Soft body/object thud', dur: 0.35 },
  whoosh: { desc: 'Fast air whoosh', dur: 0.55 },
  doorSlam: { desc: 'Heavy automatic door slam', dur: 0.6 },
  doorOpen: { desc: 'Door click and light creak', dur: 0.7 },
  doorClose: { desc: 'Door closing thump and latch', dur: 0.5 },
  doorCreak: { desc: 'Slow creaking hinge', dur: 1.1 },
  doorHandle: { desc: 'Metal handle rattle and turn', dur: 0.45 },
  knock: { desc: 'Single wooden knock', dur: 0.24 },
  knockThree: { desc: 'Three heavy knocks', dur: 0.95 },
  knockSlow: { desc: 'Three slow heavy knocks', dur: 1.6 },
  glassKnock: { desc: 'Knock on glass', dur: 0.35 },
  glassKnockThree: { desc: 'Three glass knocks from inside', dur: 1.15 },
  glassPressure: { desc: 'Hand pressing on frosted glass, low stress groan', dur: 0.9 },
  glassCrack: { desc: 'Sharp glass stress crackle', dur: 0.5 },
  canDrop: { desc: 'Metal can dropped on floor', dur: 0.3 },
  canRoll: { desc: 'Metal can rolling and wobbling on floor', dur: 1.6 },
  cartRoll: { desc: 'Metal shopping cart rolling and squeaking', dur: 1.8 },
  boxDrop: { desc: 'Cardboard box dropped and shoved', dur: 0.55 },
  boxStack: { desc: 'Boxes stacked with soft thumps', dur: 0.9 },
  phoneBuzz: { desc: 'Phone vibrating on a surface', dur: 0.75 },
  notification: { desc: 'Instrumental two-tone message chime', dur: 0.6 },
  click: { desc: 'Small button/remote click', dur: 0.1 },
  buttonPress: { desc: 'Confident button press', dur: 0.14 },
  heartbeat: { desc: 'Two-beat heartbeat', dur: 0.95 },
  heartbeatSlow: { desc: 'Slow single double-beat heartbeat', dur: 1.35 },
  powerDown: { desc: 'Electrical power winding down', dur: 1.2 },
  electricFlicker: { desc: 'Lights buzzing and crackling', dur: 0.7 },
  tvStatic: { desc: 'TV losing signal static burst', dur: 0.8 },
  calendarFlip: { desc: 'Paper calendar pages flipping', dur: 0.42 },
  calendarFlipFast: { desc: 'Several pages flipping quickly', dur: 0.9 },
  footstep: { desc: 'Single footstep', dur: 0.22 },
  footsteps: { desc: 'Several footsteps', dur: 1.5 },
  slowSteps: { desc: 'Slow creeping footsteps', dur: 2.0 },
  rise: { desc: 'Suspense riser', dur: 1.5 },
  scarySting: { desc: 'Horror sting cluster with low boom', dur: 1.4 },
  bassDrop: { desc: 'Deep bass impact drop', dur: 1.1 },
  hit: { desc: 'Dramatic short hit', dur: 0.8 },
  finalHit: { desc: 'Big final horror hit and sudden cut', dur: 1.2 },
  monsterRumble: { desc: 'Low non-vocal monster rumble from behind frosted glass', dur: 1.4 },
  tinFall: { desc: 'Metal tins clattering', dur: 0.75 },
  batPickup: { desc: 'Metal bat grabbed and scraped', dur: 0.5 },
  shadowReveal: { desc: 'Dark drone swell as a shadow appears', dur: 1.6 },
  lightBeam: { desc: 'Strange sky light shimmer', dur: 1.8 },
  zip: { desc: 'Quick zipper/plastic rustle', dur: 0.35 },
  switchFlick: { desc: 'Wall light switch flick', dur: 0.14 },
  carDoor: { desc: 'Car door shut', dur: 0.5 },
  engineStart: { desc: 'Engine blip and idle', dur: 1.0 },
  shopping: { desc: 'Items placed into a basket', dur: 0.65 },
  phoneError: { desc: 'Phone call failed: short disconnected beeps', dur: 1.0 },
  clothRustle: { desc: 'Soft cloth or bag rustle', dur: 0.4 },
  shelfCreak: { desc: 'Light shelf or wooden creak', dur: 0.5 },
  clockTick: { desc: 'Quiet room clock tick', dur: 0.09 },
  carCreak: { desc: 'Car suspension creak and settle', dur: 0.45 },
  softTap: { desc: 'Soft distant tap', dur: 0.18 }
};

const ALIASES = {
  slam: 'doorSlam', door: 'doorOpen', creak: 'doorCreak', knock3: 'knockThree', glass: 'glassKnock',
  can: 'canDrop', cart: 'cartRoll', boxes: 'boxDrop', buzz: 'phoneBuzz', chime: 'notification', msg: 'notification',
  power: 'powerDown', flicker: 'electricFlicker', calendar: 'calendarFlip', steps: 'footsteps', riser: 'rise',
  sting: 'scarySting', boom: 'bassDrop', rumble: 'monsterRumble', growl: 'monsterRumble', zombie: 'monsterRumble',
  bat: 'batPickup', reveal: 'shadowReveal', beam: 'lightBeam', switch: 'switchFlick', trash: 'tinFall', thump: 'thud',
  scare: 'scarySting', endHit: 'finalHit', noService: 'phoneError', disconnected: 'phoneError', bagRustle: 'clothRustle', rustle: 'clothRustle', creak: 'doorCreak', tick: 'clockTick'
};

const MUSIC = {
  tension: { bpm: 104, key: 'A', mode: 'minor', mood: 'tense pulsing' },
  horror: { bpm: 82, key: 'D', mode: 'phrygian', mood: 'dark dread' },
  suspense: { bpm: 94, key: 'A', mode: 'minor', mood: 'restrained suspense' },
  mystery: { bpm: 88, key: 'E', mode: 'minor', mood: 'curious mystery' },
  eerie: { bpm: 74, key: 'C', mode: 'minor', mood: 'eerie ambient dread' },
  upbeat: { bpm: 126, key: 'C', mode: 'major', mood: 'bright carefree' },
  funny: { bpm: 138, key: 'F', mode: 'major', mood: 'playful bouncy' },
  calm: { bpm: 72, key: 'C', mode: 'major', mood: 'calm pad' },
  sad: { bpm: 70, key: 'A', mode: 'minor', mood: 'melancholy' },
  epic: { bpm: 108, key: 'D', mode: 'minor', mood: 'driving epic' },
  chase: { bpm: 152, key: 'E', mode: 'minor', mood: 'fast chase' },
  triumph: { bpm: 116, key: 'C', mode: 'major', mood: 'uplifting resolve' },
  silence: { bpm: 0, key: 'A', mode: 'minor', mood: 'none' }
};
const MUSIC_ALIASES = { horrorTension: 'tension', scary: 'horror', upbeatFunny: 'funny', happy: 'upbeat', happyUpbeat: 'upbeat', action: 'chase', dramatic: 'epic', resolve: 'triumph' };

const AMBIENCE = {
  wind: { desc: 'Open-air wind' },
  rain: { desc: 'Steady rain' },
  room: { desc: 'Quiet indoor room tone' },
  supermarket: { desc: 'Supermarket fluorescent hum and air conditioning' },
  freezer: { desc: 'Cold freezer compressor drone and frost hiss' },
  city: { desc: 'Empty city hum and distant wind' },
  night: { desc: 'Night air with sparse insects' },
  waves: { desc: 'Distant sea wash' },
  horrorDrone: { desc: 'Low evolving dread drone' },
  silence: { desc: 'No ambience' }
};
const AMBIENCE_ALIASES = { indoor: 'room', store: 'supermarket', fridge: 'freezer', street: 'city', sea: 'waves', beach: 'waves', office: 'room', home: 'room', park: 'wind', forest: 'wind', mountain: 'wind', space: 'horrorDrone' };

const VOICE_LIKE = /^(voice|speech|vocal|vocals|sing|singing|song|hum|humming|chatter|laugh|laughter|cry|crying|sigh|scream|shout|whisper|tts|narrat|speak)/i;

function resolveSfx(name) {
  const key = String(name || '').trim();
  if (SFX[key]) return key;
  if (ALIASES[key]) return ALIASES[key];
  const lower = key.toLowerCase();
  if (SFX[lower]) return lower;
  if (ALIASES[lower]) return ALIASES[lower];
  return null;
}

function resolveMusic(name) {
  const key = String(name || '').trim();
  if (MUSIC[key]) return key;
  if (MUSIC_ALIASES[key]) return MUSIC_ALIASES[key];
  const lower = key.toLowerCase();
  if (MUSIC[lower]) return lower;
  if (MUSIC_ALIASES[lower]) return MUSIC_ALIASES[lower];
  return null;
}

function resolveAmbience(name) {
  const key = String(name || '').trim();
  if (AMBIENCE[key]) return key;
  if (AMBIENCE_ALIASES[key]) return AMBIENCE_ALIASES[key];
  const lower = key.toLowerCase();
  if (AMBIENCE[lower]) return lower;
  if (AMBIENCE_ALIASES[lower]) return AMBIENCE_ALIASES[lower];
  return null;
}

function list() {
  return { sfx: Object.keys(SFX), music: Object.keys(MUSIC), ambience: Object.keys(AMBIENCE) };
}

function validateCueName(layer, name) {
  if (VOICE_LIKE.test(String(name || ''))) return { ok: false, error: 'voice_not_allowed' };
  const resolved = layer === 'music' ? resolveMusic(name) : layer === 'ambience' ? resolveAmbience(name) : resolveSfx(name);
  if (!resolved) return { ok: false, error: 'unknown_' + layer + '_name' };
  return { ok: true, name: resolved };
}

function normalizeAudioSpec(spec, sceneDuration) {
  const errors = [];
  if (spec === undefined || spec === null) return { ok: true, audio: null, errors };
  if (spec === false) return { ok: true, audio: { enabled: false }, errors };
  if (spec === true) return { ok: true, audio: { enabled: true }, errors };
  if (typeof spec !== 'object' || Array.isArray(spec)) return { ok: false, audio: null, errors: [{ code: 'audio_invalid', message: 'scene.audio must be an object, true, false or null' }] };
  const raw = JSON.parse(JSON.stringify(spec));
  for (const key of Object.keys(raw)) {
    if (/^(voice|voiceover|voice_over|tts|speech|vocal|vocals|sing|singing|humming|laughter|narrationScript|voicePrompt)$/i.test(key)) {
      if (raw[key] !== false && raw[key] !== null && raw[key] !== undefined) errors.push({ code: 'voice_not_allowed', path: 'audio.' + key, message: 'human voice or vocal audio is not allowed' });
    }
  }
  const out = { enabled: raw.enabled === false ? false : true };
  const layers = ['music', 'ambience', 'sfx'];
  for (const layer of layers) {
    let list = raw[layer];
    if (list === undefined || list === null || list === false) continue;
    if (typeof list === 'string') list = [{ name: list, at: 0 }];
    else if (typeof list === 'object' && !Array.isArray(list)) list = [list];
    if (!Array.isArray(list)) { errors.push({ code: 'audio_layer_invalid', layer, message: layer + ' must be a cue, string or array' }); continue; }
    const cues = [];
    for (const entry of list) {
      const cue = typeof entry === 'string' ? { name: entry } : Object.assign({}, entry || {});
      const name = cue.name || cue.type || cue.mood || cue.id;
      const check = validateCueName(layer, name);
      if (!check.ok) { errors.push({ code: check.error, layer, name: String(name || ''), message: 'invalid ' + layer + ' cue: ' + (name || '(empty)') }); continue; }
      const at = cue.at === undefined ? 0 : Number(cue.at);
      if (!Number.isFinite(at) || at < 0) { errors.push({ code: 'audio_cue_at', layer, message: 'cue at must be a non-negative number' }); continue; }
      let dur = cue.dur !== undefined ? Number(cue.dur) : undefined;
      if (dur !== undefined && (!Number.isFinite(dur) || dur <= 0)) { errors.push({ code: 'audio_cue_dur', layer, message: 'cue dur must be > 0' }); continue; }
      if (layer !== 'sfx') {
        if (dur === undefined) dur = Math.max(0.2, (sceneDuration || 0) - at);
        if (at > (sceneDuration || 9999) + 0.01) continue;
        dur = Math.min(dur, Math.max(0.2, (sceneDuration || dur) - at));
      } else if (dur === undefined) {
        dur = (SFX[check.name] && SFX[check.name].dur) || 0.6;
      }
      const gain = cue.gain === undefined ? 1 : Number(cue.gain);
      if (!Number.isFinite(gain) || gain < 0) { errors.push({ code: 'audio_cue_gain', layer, message: 'cue gain must be >= 0' }); continue; }
      const clean = { name: check.name, at: Math.round(at * 1000) / 1000, dur: Math.round(dur * 1000) / 1000, gain: Math.round(gain * 1000) / 1000 };
      if (cue.fadeIn !== undefined) clean.fadeIn = Math.max(0, Number(cue.fadeIn) || 0);
      if (cue.fadeOut !== undefined) clean.fadeOut = Math.max(0, Number(cue.fadeOut) || 0);
      if (cue.volume !== undefined) clean.volume = Math.max(0, Math.min(1.5, Number(cue.volume) || 0));
      if (cue.params && typeof cue.params === 'object') {
        const params = {};
        for (const k of Object.keys(cue.params)) {
          if (/voice|speech|vocal|tts|sing|hum/i.test(k)) { errors.push({ code: 'voice_not_allowed', layer, message: 'voice-like parameter not allowed: ' + k }); continue; }
          const v = cue.params[k];
          if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') params[k] = v;
        }
        clean.params = params;
      }
      for (const key of ['pan', 'pitch', 'variation', 'intensity']) if (cue[key] !== undefined && Number.isFinite(Number(cue[key]))) clean[key] = Number(cue[key]);
      cues.push(clean);
    }
    if (cues.length) out[layer] = cues;
  }
  return { ok: errors.length === 0, audio: out, errors };
}

module.exports = { SFX, MUSIC, AMBIENCE, ALIASES, MUSIC_ALIASES, AMBIENCE_ALIASES, resolveSfx, resolveMusic, resolveAmbience, list, validateCueName, normalizeAudioSpec, VOICE_LIKE };
