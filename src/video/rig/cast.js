'use strict';

// Original StickStudio cast (identity: face, skin, hair, body + default outfit
// out). Characters are separate from outfits; outfits and professions,
// professions and packs live in data (`outfits.js`). No head coverings, wraps or
// hoods exist anywhere; legacy headscarf/wrap values resolve to a normal bob.

const CAST = {
  mira: {
    id: 'mira', name: 'Mira', label: { en: 'Mira', fa: 'میرا' }, ageGroup: 'adult', gender: 'woman', main: true,
    height: 360, profession: 'teacher', pack: 'international', outfitId: 'international:teacher', skinTone: 'white',
    hair: 'bob', hairColor: '#4A2F1F', brows: 'soft', feature: 'warm coral cardigan and round bob',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  dara: {
    id: 'dara', name: 'Dara', label: { en: 'Dara', fa: 'دارا' }, ageGroup: 'young-adult', gender: 'man', main: true,
    height: 360, profession: 'student', pack: 'international', outfitId: 'international:everyday', skinTone: 'white',
    hair: 'sidepart', hairColor: '#1F1B19', brows: 'thick', feature: 'swept side part and teal sweater',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  setareh: {
    id: 'setareh', name: 'Setareh', label: { en: 'Setareh', fa: 'ستاره' }, ageGroup: 'child', gender: 'girl', main: true,
    height: 242, profession: 'student', pack: 'international', outfitId: 'international:student', skinTone: 'white',
    hair: 'pigtails', hairColor: '#2E2420', brows: 'soft', feature: 'two bouncy pigtails and red pinafore',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  parvin: {
    id: 'parvin', name: 'Parvin', label: { en: 'Parvin', fa: 'پروین' }, ageGroup: 'elderly', gender: 'woman', main: true,
    height: 338, stoop: 0.14, profession: 'shopkeeper', pack: 'international', outfitId: 'international:shopkeeper', skinTone: 'white',
    hair: 'elder', hairColor: '#B9B6B0', brows: 'soft', feature: 'small grey side tufts and plum coat',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  niloofar: {
    id: 'niloofar', name: 'Niloofar', label: { en: 'Niloofar', fa: 'نیلوفر' }, ageGroup: 'adult', gender: 'woman',
    height: 355, profession: 'chef', pack: 'default', outfitId: 'default:chef', skinTone: 'white',
    hair: 'ponytail', hairColor: '#4A2F1F', brows: 'soft', feature: 'long ponytail and chef tunic',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  kian: {
    id: 'kian', name: 'Kian', label: { en: 'Kian', fa: 'کیان' }, ageGroup: 'child', gender: 'boy',
    height: 242, profession: 'student', pack: 'international', outfitId: 'international:student', skinTone: 'white',
    hair: 'childtuft', hairColor: '#3B2A1F', brows: 'thick', feature: 'curly dark hair and sunny yellow shirt',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  hossein: {
    id: 'hossein', name: 'Hossein', label: { en: 'Hossein', fa: 'حسین' }, ageGroup: 'elderly', gender: 'man',
    height: 348, stoop: 0.16, profession: 'farmer', pack: 'default', outfitId: 'default:farmerOld', skinTone: 'white',
    hair: 'elder', hairColor: '#B9B6B0', brows: 'bushy', feature: 'white side tufts, mustache and glasses',
    facialHair: 'mustache', facialHairColor: '#D8D4CA', accessory: null, signature: 'outlined-eye-ring'
  },
  tara: {
    id: 'tara', name: 'Tara', label: { en: 'Tara', fa: 'تارا' }, ageGroup: 'young-adult', gender: 'woman',
    height: 350, profession: 'athlete', pack: 'default', outfitId: 'default:athleteCap', skinTone: 'white',
    hair: 'ponytail', hairColor: '#8A4B27', brows: 'thick', feature: 'swinging high ponytail and sun hat',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  omid: {
    id: 'omid', name: 'Omid', label: { en: 'Omid', fa: 'امید' }, ageGroup: 'adult', gender: 'man',
    height: 364, profession: 'officeWorker', pack: 'international', outfitId: 'international:officeWorker', skinTone: 'white',
    hair: 'quiff', hairColor: '#201D1B', brows: 'thick', feature: 'slick hair and navy suit with red tie',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  rana: {
    id: 'rana', name: 'Rana', label: { en: 'Rana', fa: 'رعنا' }, ageGroup: 'adult', gender: 'woman',
    height: 352, profession: 'scientist', pack: 'international', outfitId: 'international:scientist', skinTone: 'white',
    hair: 'topbun', hairColor: '#1D1715', brows: 'soft', feature: 'top bun and round glasses',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  sahar: {
    id: 'sahar', name: 'Sahar', label: { en: 'Sahar', fa: 'سحر' }, ageGroup: 'adult', gender: 'woman',
    height: 356, profession: 'doctor', pack: 'international', outfitId: 'international:nurse', skinTone: 'white',
    hair: 'bob', hairColor: '#1F1B19', brows: 'thick', feature: 'short bob and teal scrubs',
    facialHair: null, accessory: null, signature: 'outlined-eye-ring'
  },
  reza: {
    id: 'reza', name: 'Reza', label: { en: 'Reza', fa: 'رضا' }, ageGroup: 'adult', gender: 'man',
    height: 366, profession: 'builder', pack: 'default', outfitId: 'default:officeWorker', skinTone: 'white',
    hair: 'crop', hairColor: '#1B1715', brows: 'thick', feature: 'short hair and neat beard',
    facialHair: 'beard', facialHairColor: '#1B1715', accessory: null, signature: 'outlined-eye-ring'
  }
};

const ALIASES = {
  alex: 'dara', sam: 'mira', partner: 'tara', young: 'kian', 'alex-young': 'kian',
  zombie: 'omid', guard: 'omid', officer: 'reza', child: 'setareh', kid: 'kian',
  mother: 'mira', father: 'dara', grandmother: 'parvin', grandfather: 'hossein',
  woman: 'mira', man: 'omid', girl: 'setareh', boy: 'kian', elder: 'hossein', elderly: 'parvin',
  hero: 'tara', friend: 'mira', friend2: 'dara', narrator: 'rana', officer2: 'tara',
  alexa: 'mira', sara: 'mira', sara_fa: 'mira', aram: 'dara', noor: 'niloofar', omid_fa: 'omid'
};

function cleanKey(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
}
function list() { return Object.keys(CAST).map((id) => CAST[id]); }
function get(id) {
  const key = cleanKey(id);
  if (CAST[key]) return CAST[key];
  if (ALIASES[key] && CAST[ALIASES[key]]) return CAST[ALIASES[key]];
  return null;
}
function aliasesFor(id) {
  const key = cleanKey(id);
  const out = [key];
  for (const k of Object.keys(ALIASES)) if (ALIASES[k] === key) out.push(k);
  return out;
}
function resolve(castId, name, fallbackId) {
  const direct = get(castId) || get(name);
  if (direct) return direct;
  const key = cleanKey(castId || name || fallbackId || 'mira') || 'mira';
  const ids = Object.keys(CAST);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return CAST[ids[h % ids.length]];
}
function register(id, def) {
  const key = cleanKey(id);
  if (!key) throw new Error('cast id required');
  const d = Object.assign({
    id: key, name: def.name || key, label: def.label || { en: def.name || key, fa: def.name || key },
    ageGroup: 'adult', gender: 'person', main: false, height: 360, profession: 'everyday', pack: 'international',
    outfitId: null, skinTone: 'white', hair: 'crop', hairColor: '#2b2622', brows: 'soft', facialHair: null,
    feature: 'custom character', accessory: null, signature: 'outlined-eye-ring'
  }, def, { id: key });
  d.hair = require('./outfits').normaliseHair(d.hair);
  CAST[key] = d;
  return d;
}

const EXPRESSIONS = ['neutral', 'happy', 'laughing', 'sad', 'crying', 'angry', 'worried', 'scared', 'surprised', 'thinking', 'suspicious', 'proud', 'tired', 'shy', 'calm', 'curious', 'focused', 'excited', 'confident', 'confused', 'grief', 'bored', 'grateful', 'embarrassed', 'hopeful', 'relieved', 'determined', 'awed', 'disgusted', 'sleepy'];
const HAIR_STYLES = ['sidepart', 'crop', 'quiff', 'childtuft', 'ponytail', 'topbun', 'pigtails', 'bob', 'elder'];
const CLOTHING_STYLES = ['suit', 'shirt', 'tee', 'sweater', 'vest', 'cardigan', 'coat', 'pinafore', 'uniform', 'jacket'];
const ACCESSORIES = ['glasses', 'hat', 'cap', 'bag', null];

module.exports = { CAST, ALIASES, list, get, resolve, register, cleanKey, aliasesFor, EXPRESSIONS, HAIR_STYLES, CLOTHING_STYLES, ACCESSORIES };
