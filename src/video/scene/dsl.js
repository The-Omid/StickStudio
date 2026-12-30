'use strict';

const util = require('../util');
const actions = require('../registry/actions');
const handCanon = require('../rig/canon');
const sanitize = require('../review/sanitize-text');
const storyShapes = require('../story-shapes');
const expressionsLib = require('../rig/expressions');
const castLib = require('../rig/cast');
const outfitsLib = require('../rig/outfits');

const BEAT_KINDS = new Set(['action', 'prop', 'camera', 'text', 'stage', 'effect', 'pause', 'contact']);
const TEXT_ROLES = new Set(['title', 'keyword', 'explanation', 'quote', 'chapter', 'takeaway', 'body', 'pop', 'caption']);
const TEXT_LAYOUTS = new Set(['auto', 'title', 'keyword', 'quote', 'takeaway', 'chapter', 'caption-center', 'caption', 'center', 'pop']);
const PRESENTATION_TYPES = new Set([
  'chapterCard', 'card', 'callout', 'quote', 'counter', 'bar', 'timeline', 'connector', 'progress', 'icon',
  'diagram', 'memoryBar', 'puzzle', 'photoStrip', 'brain', 'hippocampus', 'library', 'mirror', 'split',
  'stairs', 'domino', 'bridge', 'orbit', 'iceberg', 'takeawayStrip', 'spotlight', 'banner', 'recap', 'stat',
  'image', 'popText'
]);
const BUBBLE_STYLES = new Set(['box', 'cloud', 'round', 'speech', 'thought', 'shout', 'whisper']);
const IMAGE_EXT = /^[a-zA-Z0-9._\-/]+\.(png|jpe?g|webp|gif|bmp|svg)$/i;
const SAFE_ASSET_PATH = /^[a-zA-Z0-9._\-/]+$/;
const SAFE_FONT_NAME = /^[a-zA-Z0-9 _\.\-]{1,64}$/;
const FORBIDDEN_KEYS = new Set(['voice', 'voiceover', 'voice_over', 'voiceTrack', 'narration', 'tts', 'speech', 'lipSync', 'lip_sync', 'voicePrompt', 'narrationScript', 'vocal', 'vocals', 'singing', 'humming', 'chatter', 'laughAudio', 'voiceSample', 'speechAudio']);
const CODE_KEYS = new Set(['code', 'script', 'eval', 'js', 'javascript', 'python', 'shell', 'command', 'exec', 'imagePrompt', 'videoPrompt', 'generatedImage', 'videoClip', 'svgRaw', 'rawSvg']);

function scanForbidden(value, path, errors, seen) {
  if (!value || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((v, i) => scanForbidden(v, path + '[' + i + ']', errors, seen));
    return;
  }
  const ROOT_LEGACY_AUDIO = new Set(['music', 'sfx', 'soundtrack', 'song', 'audioTrack', 'ambience']);
  for (const key of Object.keys(value)) {
    const lower = key.toLowerCase();
    if (path === 'scene' && ROOT_LEGACY_AUDIO.has(key) && value[key] !== false && value[key] !== null && value[key] !== undefined) {
      errors.push({ code: 'audio_shape_invalid', path: 'scene.' + key, message: 'scene audio must live under scene.audio: ' + key });
    }
    if (FORBIDDEN_KEYS.has(key) || FORBIDDEN_KEYS.has(lower)) {
      if (value[key] !== false && value[key] !== null && value[key] !== undefined) {
        errors.push({ code: 'forbidden_voice_field', path: path + '.' + key, message: 'human voice/narration audio fields are not allowed: ' + key });
      }
    }
    if (CODE_KEYS.has(key) || CODE_KEYS.has(lower)) {
      if (value[key] !== null && value[key] !== undefined && value[key] !== '') {
        errors.push({ code: 'forbidden_code_field', path: path + '.' + key, message: 'executable/generated-media field is not allowed: ' + key });
      }
    }
    scanForbidden(value[key], path + '.' + key, errors, seen);
  }
}

function scanAudioFields(scene) {
  const errors = [];
  scanForbidden(scene, 'scene', errors, new Set());
  return errors;
}

function normalizeBeat(beat, index) {
  const b = Object.assign({}, beat);
  b.id = b.id || 'b' + (index + 1);
  b.kind = b.kind || 'action';
  b.dur = b.dur === undefined ? 1.0 : b.dur;
  b.at = b.at === undefined ? 0 : b.at;
  b.params = b.params || {};
  if (!b.action && b.kind === 'pause') b.action = 'pause';
  return b;
}

function validateScene(scene, options) {
  const opts = options || {};
  const errors = [];
  const warnings = [];
  const push = (code, message, extra) => errors.push(Object.assign({ code, message }, extra || {}));
  if (!scene || typeof scene !== 'object') {
    push('scene_missing', 'scene must be an object');
    return { ok: false, errors, warnings };
  }
  if (scene.schemaVersion !== 1) push('schema_version', 'scene.schemaVersion must be 1', { sceneId: scene.id });
  const idOk = typeof scene.id === 'string' && /^[a-zA-Z0-9_-]{2,48}$/.test(scene.id);
  if (!idOk) push('scene_id', 'invalid scene id', { sceneId: scene.id });
  if (typeof scene.duration !== 'number' || !(scene.duration >= 1 && scene.duration <= 600)) push('scene_duration', 'scene duration must be 1..600 seconds', { sceneId: scene.id });
  if (typeof scene.title !== 'string' || !scene.title.trim()) push('scene_title', 'scene title required', { sceneId: scene.id });
  if (!Array.isArray(scene.beats)) push('beats_missing', 'beats array required', { sceneId: scene.id });
  if (!Array.isArray(scene.actors)) push('actors_missing', 'actors array required', { sceneId: scene.id });
  if (!Array.isArray(scene.props)) push('props_missing', 'props array required', { sceneId: scene.id });
  if (!Array.isArray(scene.text)) push('text_missing', 'text array required', { sceneId: scene.id });
  if (!Array.isArray(scene.presentation)) push('presentation_missing', 'presentation array required', { sceneId: scene.id });
  errors.push(...scanAudioFields(scene));
  if (scene.mood !== undefined && (typeof scene.mood !== 'string' || scene.mood.length > 60)) push('scene_mood', 'scene mood must be a short string', { sceneId: scene.id });
  if (scene.storyShape !== undefined && scene.storyShape !== null) {
    const shape = storyShapes.get(scene.storyShape);
    if (!shape) push('story_shape_invalid', 'unknown storyShape "' + scene.storyShape + '"; allowed: ' + storyShapes.list().map((x) => x.id).join(', '), { sceneId: scene.id });
  }
  if (scene.symbol !== undefined && scene.symbol !== null && !(typeof scene.symbol === 'string' || (typeof scene.symbol === 'object' && (scene.symbol.kind || scene.symbol.label || scene.symbol.icon)))) {
    push('scene_symbol_invalid', 'scene symbol must be a string or {kind,label,icon}', { sceneId: scene.id });
  }
  if (scene.audio !== undefined && scene.audio !== null) {
    const audioCheck = require('../audio/registry').normalizeAudioSpec(scene.audio, scene.duration);
    if (!audioCheck.ok) for (const e of audioCheck.errors) errors.push({ code: e.code, message: e.message, path: e.path || ('scene.audio.' + (e.layer || '')) });
  }
  if (!scene.actors || !scene.props || !scene.text || !scene.beats || !scene.presentation) return { ok: errors.length === 0, errors, warnings };

  const actorIds = new Set();
  for (const actor of scene.actors) {
    if (!actor.id || actorIds.has(actor.id)) push('actor_id', 'duplicate or missing actor id', { sceneId: scene.id, actorId: actor.id });
    actorIds.add(actor.id);
    if (!actor.castId) push('actor_cast', 'actor castId required', { sceneId: scene.id, actorId: actor.id });
    if (!actor.start || typeof actor.start.x !== 'number' || typeof actor.start.y !== 'number') push('actor_start', 'actor start x/y required', { sceneId: scene.id, actorId: actor.id });
    if (actor.start && (actor.start.x < -400 || actor.start.x > 2400)) push('actor_bounds', 'actor start x out of stage', { sceneId: scene.id, actorId: actor.id });
    if (actor.start && actor.height !== undefined && (actor.start.height < 120 || actor.start.height > 1200)) push('actor_height', 'unreasonable actor height', { sceneId: scene.id, actorId: actor.id });
    if (actor.color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(String(actor.color))) push('actor_color', 'actor color must be #RRGGBB', { sceneId: scene.id, actorId: actor.id });
    const hs = (actor.start && actor.start.handStyle) !== undefined ? actor.start.handStyle : actor.handStyle;
    if (hs !== undefined && !handCanon.HAND_STYLES.includes(hs)) push('unsupported_hand_style', 'handStyle must be one of: ' + handCanon.HAND_STYLES.join(', '), { sceneId: scene.id, actorId: actor.id });
    const expr = (actor.start && actor.start.expression) || actor.expression;
    if (expr !== undefined && expr !== null && typeof expr === 'string' && !expressionsLib.EXPRESSIONS[expr]) {
      push('unknown_expression', 'unknown expression "' + expr + '"; allowed: ' + expressionsLib.list().join(', '), { sceneId: scene.id, actorId: actor.id });
    }
    if (actor.cast !== undefined && typeof actor.cast !== 'string') push('actor_cast', 'actor cast must be a cast id string', { sceneId: scene.id, actorId: actor.id });
    if (actor.pack !== undefined && typeof actor.pack === 'string' && !outfitsLib.isKnownPack(actor.pack)) push('unknown_pack', 'unknown outfit pack "' + actor.pack + '"', { sceneId: scene.id, actorId: actor.id });
    if (actor.profession !== undefined && actor.profession !== null && !outfitsLib.normalizeProfession(actor.profession)) push('unknown_profession', 'unknown profession "' + actor.profession + '"; allowed: ' + outfitsLib.listProfessions().join(', '), { sceneId: scene.id, actorId: actor.id });
    if (actor.outfit !== undefined && actor.outfit !== null && !outfitsLib.hasOutfit(actor.outfit)) push('unknown_outfit', 'unknown outfit "' + actor.outfit + '"', { sceneId: scene.id, actorId: actor.id });
    if (actor.skinTone !== undefined && actor.skinTone !== null && !outfitsLib.SKIN_TONES.some((t) => t.id === actor.skinTone || t.hex === actor.skinTone)) push('unknown_skin_tone', 'unknown skin tone "' + actor.skinTone + '"', { sceneId: scene.id, actorId: actor.id });
    if (actor.accessories && actor.accessories.scarf) warnings.push({ code: 'legacy_scarf_ignored', sceneId: scene.id, actorId: actor.id, message: 'Scarf/head-wrap is not drawn; use a normal hairstyle and an outfit.' });
  }
  if (scene.pack !== undefined && !outfitsLib.isKnownPack(scene.pack)) push('unknown_pack', 'unknown scene pack "' + scene.pack + '"', { sceneId: scene.id });
  const propIds = new Set();
  for (const prop of scene.props) {
    if (!prop.id || propIds.has(prop.id)) push('prop_id', 'duplicate or missing prop id', { sceneId: scene.id, propId: prop.id });
    propIds.add(prop.id);
    if (!prop.kind) push('prop_kind', 'prop kind required', { sceneId: scene.id, propId: prop.id });
    if (prop.x !== undefined && (typeof prop.x !== 'number' || !isFinite(prop.x))) push('prop_x', 'prop x must be finite', { sceneId: scene.id, propId: prop.id });
    if (prop.y !== undefined && (typeof prop.y !== 'number' || !isFinite(prop.y))) push('prop_y', 'prop y must be finite', { sceneId: scene.id, propId: prop.id });
    if (prop.vector) {
      const vec = require('../draw/vector');
      const check = vec.validateVector(prop.vector);
      if (!check.ok) push('vector_invalid', check.errors[0].message, { sceneId: scene.id, propId: prop.id });
    }
  }

  const checkFont = (value, where, id) => {
    if (value === undefined || value === null || value === '') return;
    if (typeof value !== 'string' || !SAFE_FONT_NAME.test(value)) push('font_name_invalid', 'font must be a plain font name (letters/numbers/space/._- up to 64 chars)', { sceneId: scene.id, where, id });
  };
  checkFont(scene.font, 'scene.font', scene.id);
  for (const cue of scene.text || []) checkFont(cue && cue.font, 'text.font', cue && cue.id);
  for (const d of scene.dialogue || []) checkFont(d && d.font, 'dialogue.font', d && d.id);
  for (const item of scene.presentation || []) checkFont(item && item.font, 'presentation.font', item && item.id);
  if (scene.camera && scene.camera.shots !== undefined) {
    if (!Array.isArray(scene.camera.shots)) push('camera_shots_array', 'camera.shots must be an array', { sceneId: scene.id });
    else {
      const knownTargets = new Set([...(scene.actors || []).map((a) => a && a.id), ...(scene.props || []).map((p) => p && p.id)].filter(Boolean));
      for (const shot of scene.camera.shots) {
        if (!shot || typeof shot !== 'object') { push('camera_shot_invalid', 'camera shot must be an object', { sceneId: scene.id }); continue; }
        if (shot.at !== undefined && (typeof shot.at !== 'number' || !Number.isFinite(shot.at) || shot.at < -0.001)) push('camera_shot_at', 'camera shot at must be a non-negative number', { sceneId: scene.id, shotId: shot.id });
        if (shot.move !== undefined && (typeof shot.move !== 'number' || !Number.isFinite(shot.move) || shot.move < 0.1)) push('camera_shot_move', 'camera shot move must be >= 0.1s', { sceneId: scene.id, shotId: shot.id });
        const targets = Array.isArray(shot.target) ? shot.target : (typeof shot.target === 'string' ? [shot.target] : []);
        for (const t of targets) {
          if (['stage', 'wide', 'scene', 'all', 'cast'].includes(String(t).toLowerCase())) continue;
          if (!knownTargets.has(t)) push('camera_target_missing', 'camera target not found: ' + t, { sceneId: scene.id, shotId: shot.id });
        }
      }
    }
  }
  const assetIds = new Set();
  for (const asset of scene.assets || []) {
    if (!asset || !asset.id || assetIds.has(asset.id)) push('asset_id', 'duplicate or missing asset id', { sceneId: scene.id });
    if (asset && asset.id) assetIds.add(asset.id);
    const file = asset && (asset.file || asset.src);
    if (!file || typeof file !== 'string') push('asset_file', 'asset needs a local file path', { sceneId: scene.id, assetId: asset && asset.id });
    else if (/^[a-z]+:|^\/\/|(^|\/)\.\.(\/|$)/i.test(file) || !SAFE_ASSET_PATH.test(file)) push('asset_path_unsafe', 'asset path must be a safe relative path', { sceneId: scene.id, assetId: asset.id });
    else if (!IMAGE_EXT.test(file)) push('asset_type', 'asset must be a raster image (png/jpg/webp/gif/bmp)', { sceneId: scene.id, assetId: asset.id });
  }
  if (scene.direction !== undefined && scene.direction !== null) {
    const directionLib = require('../direction');
    const derr = directionLib.validateDirection(scene.direction, scene);
    for (const e of derr) errors.push(Object.assign({ sceneId: scene.id }, e));
  }
  if (scene.dialogue !== undefined && !Array.isArray(scene.dialogue)) push('dialogue_array', 'dialogue must be an array', { sceneId: scene.id });
  const bubbleIds = new Set();
  const dialogueDuration = typeof scene.duration === 'number' ? scene.duration : 0;
  for (const b of scene.dialogue || []) {
    if (!b || !b.id || bubbleIds.has(b.id)) push('dialogue_id', 'duplicate or missing dialogue id', { sceneId: scene.id });
    if (b && b.id) bubbleIds.add(b.id);
    if (!b) continue;
    if (!b.actor || !actorIds.has(b.actor)) push('dialogue_actor', 'dialogue references unknown actor ' + b.actor, { sceneId: scene.id, dialogueId: b.id });
    if (typeof b.text !== 'string' || !b.text.trim()) push('dialogue_text', 'dialogue text required', { sceneId: scene.id, dialogueId: b.id });
    else {
      const clean = sanitize.sanitizeText(b.text);
      if (!clean.ok) push('dialogue_text_rejected', clean.reason || 'dialogue rejected', { sceneId: scene.id, dialogueId: b.id });
    }
    if (b.lang !== undefined && !['en', 'fa', 'both'].includes(b.lang)) push('dialogue_lang', 'dialogue lang must be en|fa|both', { sceneId: scene.id, dialogueId: b.id });
    if (b.style !== undefined && !BUBBLE_STYLES.has(b.style) && !BUBBLE_STYLES.has(b.bubble)) push('dialogue_style', 'unsupported bubble style', { sceneId: scene.id, dialogueId: b.id });
    if (typeof b.at !== 'number' || b.at < -0.001) push('dialogue_at', 'dialogue at must be >= 0', { sceneId: scene.id, dialogueId: b.id });
    const end = b.end === undefined ? b.at + (b.dur || 3) : b.end;
    if (typeof end !== 'number' || end <= b.at) push('dialogue_end', 'dialogue end must be after start', { sceneId: scene.id, dialogueId: b.id });
    if (end > dialogueDuration + 0.5) push('dialogue_bounds', 'dialogue extends past scene duration', { sceneId: scene.id, dialogueId: b.id });
  }
  const beatIds = new Set();
  const duration = typeof scene.duration === 'number' ? scene.duration : 0;
  let causalBeats = 0;
  for (let i = 0; i < scene.beats.length; i++) {
    const b = normalizeBeat(scene.beats[i], i);
    const bp = 'beats/' + (b.id || i);
    if (beatIds.has(b.id)) push('beat_id', 'duplicate beat id', { sceneId: scene.id, beatId: b.id });
    beatIds.add(b.id);
    if (!BEAT_KINDS.has(b.kind)) push('beat_kind', 'invalid beat kind ' + b.kind, { sceneId: scene.id, beatId: b.id });
    if (typeof b.at !== 'number' || b.at < -0.001) push('beat_at', 'beat at must be >= 0', { sceneId: scene.id, beatId: b.id });
    if (typeof b.dur !== 'number' || b.dur <= 0 || b.dur > 120) push('beat_dur', 'beat dur must be 0..120', { sceneId: scene.id, beatId: b.id });
    if (b.at + b.dur > duration + 0.8) push('beat_out_of_range', 'beat ends after scene duration', { sceneId: scene.id, beatId: b.id, at: b.at, dur: b.dur });
    if (typeof b.description !== 'string' || b.description.trim().length < 3) push('beat_description', 'every beat needs a causal description', { sceneId: scene.id, beatId: b.id });
    if (b.kind !== 'pause' && b.kind !== 'contact') {
      if (!b.action) push('beat_action', 'beat requires action', { sceneId: scene.id, beatId: b.id });
      else {
        const aerrs = actions.validateAction(b.action, b.params || {});
        for (const e of aerrs) push(e.code, e.message, { sceneId: scene.id, beatId: b.id, action: b.action });
      }
    } else if (b.kind === 'contact') {
      if (b.action && !actions.isProtected(b.action)) push('contact_action', 'contact beat action should be a protected physical action', { sceneId: scene.id, beatId: b.id });
      if (b.action) {
        const aerrs = actions.validateAction(b.action, b.params || {});
        for (const e of aerrs) push(e.code, e.message, { sceneId: scene.id, beatId: b.id });
      }
    }
    if (b.params && b.params.expression !== undefined && b.params.expression !== null && !expressionsLib.EXPRESSIONS[b.params.expression]) {
      push('unknown_expression', 'unknown expression "' + b.params.expression + '"; allowed: ' + expressionsLib.list().join(', '), { sceneId: scene.id, beatId: b.id });
    }
    if (b.kind === 'action' || b.kind === 'contact') {
      const aid = b.actor || b.actorId || (b.params && b.params.actor);
      if (aid && !actorIds.has(aid)) push('beat_actor', 'beat references unknown actor ' + aid, { sceneId: scene.id, beatId: b.id });
      if (!aid) push('beat_actor', 'action beat requires actor', { sceneId: scene.id, beatId: b.id });
      if (b.params && b.params.hand !== undefined && !handCanon.SIMPLE_HAND_POSES.includes(b.params.hand)) {
        const actor = (scene.actors || []).find((a) => a && a.id === aid);
        if (!handCanon.supportsFingers(actor)) {
          push('unsupported_hand_pose', 'character ' + aid + ' uses simple hands (no visible fingers); hand pose "' + b.params.hand + '" is not supported. Allowed for simple hands: ' + handCanon.SIMPLE_HAND_POSES.join(', ') + '. Opt in with actor handStyle:"fingers" only for a finger-capable character model.', { sceneId: scene.id, beatId: b.id, actorId: aid, hand: b.params.hand });
        }
      }
      if (b.action !== 'pause' && b.action !== 'nod' && b.action !== 'shakeHead') causalBeats++;
    }
    if (b.kind === 'action' && b.action === 'point' && b.params && b.params.target && !propIds.has(b.params.target) && !actorIds.has(b.params.target)) {
      push('beat_target', 'point target not found: ' + b.params.target, { sceneId: scene.id, beatId: b.id });
    }
    if (b.kind === 'prop') {
      const pid = b.target || b.propId || (b.params && b.params.target);
      if (pid && !propIds.has(pid)) push('beat_prop', 'beat references unknown prop ' + pid, { sceneId: scene.id, beatId: b.id });
    }
  }
  if (duration > 0 && causalBeats === 0) push('no_causal_action', 'scene must contain at least one visible causal action', { sceneId: scene.id });

  const cueIds = new Set();
  const sortedText = scene.text.slice().sort((a, b) => (a.start || 0) - (b.start || 0));
  for (const cue of scene.text) {
    if (!cue.id || cueIds.has(cue.id)) push('cue_id', 'duplicate or missing cue id', { sceneId: scene.id, cueId: cue.id });
    cueIds.add(cue.id);
    if (!['en', 'fa', 'both'].includes(cue.lang)) push('cue_lang', 'cue lang must be en|fa|both', { sceneId: scene.id, cueId: cue.id });
    if (!TEXT_ROLES.has(cue.role)) push('cue_role', 'invalid cue role ' + cue.role, { sceneId: scene.id, cueId: cue.id });
    if (cue.layout && !TEXT_LAYOUTS.has(cue.layout)) push('cue_layout', 'invalid cue layout', { sceneId: scene.id, cueId: cue.id });
    if (typeof cue.start !== 'number' || typeof cue.end !== 'number' || cue.end <= cue.start) push('cue_time', 'cue start/end invalid', { sceneId: scene.id, cueId: cue.id });
    if (cue.start < -0.01 || cue.end > duration + 0.25) push('cue_bounds', 'cue outside scene duration', { sceneId: scene.id, cueId: cue.id });
    const clean = sanitize.sanitizeText(cue.text);
    if (!clean.ok) push('cue_text_rejected', clean.reason || 'text rejected', { sceneId: scene.id, cueId: cue.id });
    if (clean.removed.length) warnings.push({ code: 'cue_text_sanitized', sceneId: scene.id, cueId: cue.id, removed: clean.removed });
    if (cue.emphasis && !Array.isArray(cue.emphasis)) push('cue_emphasis', 'emphasis must be array', { sceneId: scene.id, cueId: cue.id });
    if (cue.reveal !== undefined && !['word', 'line', 'none'].includes(cue.reveal)) push('cue_reveal', 'cue reveal must be word|line|none', { sceneId: scene.id, cueId: cue.id });
    if (cue.wordReveal !== undefined && typeof cue.wordReveal !== 'boolean') push('cue_word_reveal', 'wordReveal must be boolean', { sceneId: scene.id, cueId: cue.id });
    if (cue.wordTimings !== undefined) {
      if (!Array.isArray(cue.wordTimings)) push('cue_word_timings', 'wordTimings must be an array of {start,end}', { sceneId: scene.id, cueId: cue.id });
      else {
        let prev = -Infinity;
        for (let wi = 0; wi < cue.wordTimings.length; wi++) {
          const wt = cue.wordTimings[wi];
          if (!wt || typeof wt.start !== 'number' || typeof wt.end !== 'number' || !Number.isFinite(wt.start) || !Number.isFinite(wt.end) || wt.end < wt.start) {
            push('cue_word_timing_invalid', 'each word timing needs finite start <= end', { sceneId: scene.id, cueId: cue.id, wordIndex: wi });
            break;
          }
          if (wt.start < prev - 0.02) { push('cue_word_timing_order', 'word timings must be in reading order', { sceneId: scene.id, cueId: cue.id, wordIndex: wi }); break; }
          prev = wt.start;
          if (typeof cue.start === 'number' && typeof cue.end === 'number' && (wt.start < cue.start - 0.3 || wt.end > cue.end + 0.3)) {
            push('cue_word_timing_bounds', 'word timing outside cue bounds', { sceneId: scene.id, cueId: cue.id, wordIndex: wi });
            break;
          }
        }
      }
    }
  }
  for (const lang of ['en', 'fa']) {
    const cues = sortedText.filter((c) => c.lang === lang || c.lang === 'both');
    for (let i = 1; i < cues.length; i++) {
      if (cues[i].start < cues[i - 1].end - 0.05) push('cue_overlap', 'overlapping cues for ' + lang, { sceneId: scene.id, a: cues[i - 1].id, b: cues[i].id });
    }
  }

  const presIds = new Set();
  for (const item of scene.presentation) {
    if (!item.id || presIds.has(item.id)) push('presentation_id', 'duplicate or missing presentation id', { sceneId: scene.id, itemId: item.id });
    presIds.add(item.id);
    if (!PRESENTATION_TYPES.has(item.type)) push('presentation_type', 'unknown presentation type ' + item.type, { sceneId: scene.id, itemId: item.id });
    if (typeof item.at !== 'number' || item.at < -0.001 || item.at > duration + 0.5) push('presentation_at', 'presentation at out of range', { sceneId: scene.id, itemId: item.id });
    if (item.dur !== undefined && item.dur <= 0) push('presentation_dur', 'presentation dur must be positive', { sceneId: scene.id, itemId: item.id });
    if (item.type === 'image') {
      if (item.asset && !assetIds.has(item.asset)) push('asset_missing', 'image references unknown asset ' + item.asset, { sceneId: scene.id, itemId: item.id });
      if (item.src && (/^[a-z]+:/i.test(String(item.src)) || /(^|\/)\.\.(\/|$)/.test(String(item.src)))) push('asset_path_unsafe', 'image src must be local', { sceneId: scene.id, itemId: item.id });
      if (item.filter && typeof item.filter === 'string') push('image_filter_unsafe', 'image filter must be an object', { sceneId: scene.id, itemId: item.id });
    }
  }

  // Anti-repetition: identical non-protected lead actions more than twice in a row.
  const actionBeats = scene.beats.slice().sort((a, b) => a.at - b.at).filter((b) => b.kind === 'action');
  let runAction = null;
  let runLength = 0;
  for (const b of actionBeats) {
    if (b.protected || b.intentional_repeat || b.continuous_action || actions.isProtected(b.action)) {
      runAction = null;
      runLength = 0;
      continue;
    }
    if (b.action === runAction) runLength++;
    else {
      runAction = b.action;
      runLength = 1;
    }
    if (runLength > 2) {
      errors.push({ code: 'repeated_gesture', message: 'lead action repeated more than twice without flag: ' + b.action, sceneId: scene.id, beatId: b.id, action: b.action });
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

function repairRepetition(scene) {
  const clone = util.clone(scene);
  const actionBeats = clone.beats.slice().sort((a, b) => a.at - b.at).filter((b) => b.kind === 'action');
  let runAction = null;
  let runLength = 0;
  let repairs = 0;
  for (const b of actionBeats) {
    if (b.protected || b.intentional_repeat || b.continuous_action || actions.isProtected(b.action)) {
      runAction = null;
      runLength = 0;
      continue;
    }
    if (b.action === runAction) runLength++;
    else {
      runAction = b.action;
      runLength = 1;
    }
    if (runLength > 2) {
      const alts = actions.alternatives(b.action);
      if (alts.length) {
        const alt = alts[(runLength + b.id.length) % alts.length];
        b.repairedFrom = b.action;
        b.action = alt;
        b.repaired = true;
        runAction = alt;
        runLength = 1;
        repairs++;
      }
    }
  }
  return { scene: clone, repairs };
}

function normalizeScene(scene) {
  const s = util.clone(scene);
  s.schemaVersion = 1;
  s.title = s.title || 'Untitled scene';
  s.summary = s.summary || s.title;
  s.setting = s.setting || 'stage';
  s.mood = s.mood || 'bright';
  s.storyShape = s.storyShape || null;
  s.symbol = s.symbol || null;
  s.seed = s.seed === undefined ? util.hashString(String(s.id || s.title)) : s.seed;
  s.camera = s.camera || {};
  s.actors = s.actors || [];
  s.props = s.props || [];
  s.beats = (s.beats || []).map(normalizeBeat);
  if (s.direction && s.markers === undefined) s.markers = [];
  s.text = s.text || [];
  s.dialogue = s.dialogue || [];
  s.assets = s.assets || [];
  s.presentation = s.presentation || [];
  s.effects = s.effects || [];
  s.transitionIn = s.transitionIn || { type: 'fade', dur: 0.4 };
  s.transitionOut = s.transitionOut || { type: 'fade', dur: 0.3 };
  s.continuity = s.continuity || {};
  return s;
}

function isForbiddenAction(action) {
  return actions.isRejected(action);
}

module.exports = {
  BEAT_KINDS, TEXT_ROLES, TEXT_LAYOUTS, PRESENTATION_TYPES, BUBBLE_STYLES, FORBIDDEN_KEYS, CODE_KEYS,
  scanAudioFields, validateScene, normalizeScene, repairRepetition, isForbiddenAction, normalizeBeat
};
