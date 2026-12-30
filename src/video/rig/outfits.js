'use strict';

// Characters (face, white head, hair, body) are separate from outfits and
// accessories. Plain data: registerOutfit / registerPack / cast.register.
// One universal outfit pack; no skin-tone variants, ethnic features or
// culture-specific packs. Outfits read naturally anywhere in the world.

const PROFESSIONS = [
  'everyday', 'doctor', 'nurse', 'teacher', 'student', 'chef', 'shopkeeper', 'officeWorker',
  'farmer', 'builder', 'driver', 'policeOfficer', 'firefighter', 'scientist', 'artist', 'athlete'
];

const C = { blue: '#3E6FA8', teal: '#2E7C82', coral: '#D9644A', yellow: '#F2B441', red: '#C94F5C', green: '#5E8A4A', purple: '#7A6A95', navy: '#2E4566', cream: '#F3E7CF', slate: '#3A3A46', brown: '#8A5A3C', white: '#FAF7EF', orange: '#E8914A', grey: '#6F7885', pink: '#E8A2A8', indigo: '#3B4C8C', olive: '#6B8F4E', gold: '#D9A441' };

function makeOutfit(id, profession, label, clothing, accessories, pattern) {
  return { id: 'default:' + id, key: id, pack: 'default', profession, label, clothing: Object.assign({ pattern: pattern || null }, clothing), accessories: accessories || {} };
}

const DEFAULT_DEFS = [
  makeOutfit('everyday', 'everyday', 'Everyday sweater', { style: 'sweater', top: C.teal, under: C.cream, bottom: C.slate, shoes: '#2B2B33' }, {}),
  makeOutfit('student', 'student', 'Student tee + backpack', { style: 'tee', top: C.yellow, under: C.yellow, bottom: C.slate, shoes: C.coral }, { bag: true }),
  makeOutfit('teacher', 'teacher', 'Teacher cardigan', { style: 'cardigan', top: C.coral, under: C.cream, bottom: C.slate, shoes: '#3A312B' }, { glasses: true }),
  makeOutfit('doctor', 'doctor', 'Doctor coat', { style: 'coat', top: C.white, under: C.teal, bottom: C.slate, shoes: C.white }, {}),
  makeOutfit('nurse', 'nurse', 'Nurse scrubs', { style: 'shirt', top: C.teal, under: C.teal, bottom: C.teal, shoes: C.white }, {}),
  makeOutfit('chef', 'chef', 'Chef jacket + cap', { style: 'jacket', top: C.white, under: C.cream, bottom: C.slate, shoes: '#2B2B33' }, { cap: true }),
  makeOutfit('shopkeeper', 'shopkeeper', 'Shopkeeper apron', { style: 'vest', top: C.olive, under: C.cream, bottom: C.brown, shoes: '#3A312B' }, {}),
  makeOutfit('officeWorker', 'officeWorker', 'Office suit + tie', { style: 'suit', top: C.navy, under: C.white, tie: C.red, bottom: C.navy, shoes: '#1F222A' }, {}),
  makeOutfit('officeBlazer', 'officeWorker', 'Office blazer', { style: 'jacket', top: C.navy, under: C.white, bottom: C.slate, shoes: '#2B2B33' }, {}),
  makeOutfit('farmer', 'farmer', 'Farmer shirt + cap', { style: 'shirt', top: C.olive, under: C.cream, bottom: C.brown, shoes: C.brown }, { cap: true }),
  makeOutfit('builder', 'builder', 'Builder vest + helmet', { style: 'vest', top: C.orange, under: C.cream, bottom: C.slate, shoes: C.brown }, { cap: true }, 'stripe'),
  makeOutfit('driver', 'driver', 'Driver jacket + cap', { style: 'jacket', top: C.indigo, under: C.cream, bottom: C.slate, shoes: '#22242B' }, { cap: true }),
  makeOutfit('policeOfficer', 'policeOfficer', 'Officer uniform + cap', { style: 'uniform', top: C.navy, under: C.white, bottom: C.navy, shoes: '#1B1D24' }, { cap: true }),
  makeOutfit('firefighter', 'firefighter', 'Firefighter coat', { style: 'coat', top: C.red, under: C.cream, bottom: C.slate, shoes: '#22242B' }, { cap: true }),
  makeOutfit('scientist', 'scientist', 'Scientist cardigan + glasses', { style: 'cardigan', top: C.purple, under: C.cream, bottom: C.slate, shoes: '#33333D' }, { glasses: true }),
  makeOutfit('artist', 'artist', 'Artist shirt + beret', { style: 'shirt', top: C.pink, under: C.cream, bottom: C.indigo, shoes: C.brown }, { hat: true }),
  makeOutfit('athlete', 'athlete', 'Athlete jersey', { style: 'tee', top: C.green, under: C.cream, bottom: C.slate, shoes: C.coral }, {}),
  makeOutfit('athleteCap', 'athlete', 'Athlete jersey + cap', { style: 'tee', top: C.coral, under: C.cream, bottom: C.slate, shoes: C.yellow }, { cap: true }, 'stripe'),
  makeOutfit('everydayCardigan', 'everyday', 'Everyday cardigan', { style: 'cardigan', top: C.gold, under: C.cream, bottom: C.brown, shoes: '#3A312B' }, {}, 'dots'),
  makeOutfit('teacherVest', 'teacher', 'Teacher vest', { style: 'vest', top: C.teal, under: C.cream, bottom: C.slate, shoes: C.brown }, { glasses: true }, 'stripe'),
  makeOutfit('farmerOld', 'farmer', 'Farmer cardigan + glasses', { style: 'cardigan', top: C.olive, under: C.cream, bottom: C.brown, shoes: C.brown }, { glasses: true }, 'dots'),
  makeOutfit('femaleOffice', 'officeWorker', 'Office blazer', { style: 'jacket', top: C.coral, under: C.cream, bottom: C.slate, shoes: '#2B2B33' }, {})
];

const PACKS = {
  default: { id: 'default', label: 'Universal', description: 'One universal wardrobe with varied colours, simple patterns, professions and accessories; readable anywhere.', outfits: DEFAULT_DEFS }
};
const OUTFITS = {};
for (const o of DEFAULT_DEFS) OUTFITS[o.id] = o;

function listPacks() { return Object.keys(PACKS).map((id) => PACKS[id]); }
function listProfessions() { return PROFESSIONS.slice(); }
function listOutfits(pack) { return Object.values(OUTFITS).filter((o) => !pack || o.pack === pack || pack === 'international' || pack === 'iranian'); }
function normalizePack() { return 'default'; }
function isKnownPack(id) {
  const raw = String(id || '').trim().toLowerCase();
  return !raw || ['default', 'universal', 'international', 'iranian', 'ir', 'iran', 'persian'].includes(raw);
}
function normalizeProfession(p) {
  const raw = String(p || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  const map = { doctor: 'doctor', physician: 'doctor', nurse: 'nurse', teacher: 'teacher', student: 'student', chef: 'chef', cook: 'chef', shopkeeper: 'shopkeeper', vendor: 'shopkeeper', officeworker: 'officeWorker', office: 'officeWorker', farmer: 'farmer', builder: 'builder', construction: 'builder', driver: 'driver', policeofficer: 'policeOfficer', police: 'policeOfficer', firefighter: 'firefighter', scientist: 'scientist', artist: 'artist', athlete: 'athlete', everyday: 'everyday', casual: 'everyday' };
  return map[raw] || null;
}
function registerOutfit(def) {
  if (!def || !def.id) throw new Error('outfit id required');
  const o = {
    id: def.id.includes(':') ? def.id : 'default:' + def.id, key: def.key || def.id, pack: 'default',
    profession: normalizeProfession(def.profession) || 'everyday', label: def.label || def.id,
    clothing: Object.assign({ style: 'tee', top: '#4E7C8C', under: '#F3E7CF', bottom: '#3A3A46', shoes: '#2B2B33', pattern: null }, def.clothing || {}),
    accessories: Object.assign({}, def.accessories || {})
  };
  OUTFITS[o.id] = o; PACKS.default.outfits.push(o); return o;
}
function registerPack(def) {
  if (!def || !def.id) throw new Error('pack id required');
  const pack = { id: String(def.id), label: def.label || def.id, description: def.description || '', outfits: [] };
  PACKS[pack.id] = pack;
  for (const o of def.outfits || []) {
    const key = String(o.id || o.key || '').split(':').pop();
    const item = { id: pack.id + ':' + key, key, pack: pack.id, profession: normalizeProfession(o.profession) || 'everyday', label: o.label || key, clothing: Object.assign({ style: 'tee', top: '#4E7C8C', under: '#F3E7CF', bottom: '#3A3A46', shoes: '#2B2B33', pattern: null }, o.clothing || {}), accessories: Object.assign({}, o.accessories || {}) };
    OUTFITS[item.id] = item; pack.outfits.push(item);
  }
  return pack;
}
function findOutfit(idOrKey) {
  if (!idOrKey) return null;
  const key = String(idOrKey);
  if (OUTFITS[key]) return OUTFITS[key];
  if (OUTFITS['default:' + key]) return OUTFITS['default:' + key];
  // legacy pack prefixes resolve to universal outfits
  if (key.includes(':')) {
    const base = key.split(':').pop();
    if (OUTFITS['default:' + base]) return OUTFITS['default:' + base];
    const byKey = Object.values(OUTFITS).find((o) => o.key === base);
    if (byKey) return byKey;
  }
  return Object.values(OUTFITS).find((o) => o.key === key) || null;
}
function hasOutfit(id) { return Boolean(id && (typeof id === 'object' || findOutfit(id))); }

function resolveOutfit(castMember, state) {
  const st = state || {};
  if (st.outfitId && typeof st.outfitId === 'object') {
    const raw = st.outfitId;
    return { id: raw.id || 'custom', key: raw.key || 'custom', pack: 'default', profession: normalizeProfession(raw.profession) || 'everyday', label: raw.label || 'Custom outfit', clothing: Object.assign({ style: 'tee', top: '#4E7C8C', under: '#F3E7CF', bottom: '#3A3A46', shoes: '#2B2B33', pattern: null }, raw.clothing || {}), accessories: Object.assign({}, raw.accessories || {}) };
  }
  let outfit = findOutfit(st.outfitId);
  if (!outfit && st.profession) {
    const prof = normalizeProfession(st.profession);
    if (prof) outfit = Object.values(OUTFITS).find((o) => o.profession === prof);
  }
  if (!outfit && castMember && castMember.outfitId) outfit = findOutfit(castMember.outfitId);
  if (!outfit && castMember && castMember.profession) {
    const prof = normalizeProfession(castMember.profession);
    outfit = Object.values(OUTFITS).find((o) => o.profession === prof);
  }
  return outfit || OUTFITS['default:everyday'] || Object.values(OUTFITS)[0];
}

function normaliseHair(style) {
  const s = String(style || 'crop').toLowerCase();
  if (['headscarf', 'wrap', 'hijab', 'short', 'slick', 'curly'].includes(s)) return s === 'short' ? 'crop' : (s === 'slick' ? 'sidepart' : (s === 'curly' ? 'childtuft' : 'bob'));
  if (s === 'long') return 'ponytail';
  if (s === 'bun') return 'topbun';
  if (s === 'buns') return 'pigtails';
  if (s === 'braid') return 'ponytail';
  if (s === 'spiky') return 'crop';
  if (s === 'bald') return 'elder';
  if (!['sidepart', 'crop', 'quiff', 'childtuft', 'ponytail', 'topbun', 'pigtails', 'bob', 'elder'].includes(s)) return 'crop';
  return s;
}
function normaliseClothingStyle(style) {
  const s = String(style || 'tee');
  if (s === 'hoodie') return 'sweater';
  if (s === 'dress') return 'pinafore';
  return s;
}

function resolveAppearance(castMember, state) {
  const cast = castMember || {};
  const outfit = resolveOutfit(cast, state);
  const clothing = Object.assign({}, outfit.clothing, { style: normaliseClothingStyle(outfit.clothing.style), pattern: outfit.clothing.pattern || null });
  if (state && state.color && /^#[0-9a-fA-F]{6}$/.test(state.color)) clothing.top = state.color;
  const acc = Object.assign({}, outfit.accessories || {});
  if (state && state.accessories && state.accessories.bag) acc.bag = true;
  const accessory = acc.hat ? 'hat' : acc.cap ? 'cap' : acc.glasses ? 'glasses' : null;
  return {
    cast: {
      id: cast.id, name: cast.name, ageGroup: cast.ageGroup, gender: cast.gender,
      hair: normaliseHair(cast.hair), hairColor: cast.hairColor || '#2A2321',
      brows: cast.brows || 'soft', facialHair: cast.facialHair || null, facialHairColor: cast.facialHairColor || cast.hairColor,
      skin: '#FFFFFF', accessory, accessories: acc, signature: 'outlined-eye-ring'
    },
    outfit, clothing, accessories: acc, skin: '#FFFFFF'
  };
}

module.exports = {
  PROFESSIONS, PACKS, OUTFITS,
  listPacks, listProfessions, listOutfits, normalizePack, isKnownPack, normalizeProfession,
  registerOutfit, registerPack, findOutfit, resolveOutfit, resolveAppearance, hasOutfit,
  normaliseHair, normaliseClothingStyle
};
