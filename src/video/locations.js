'use strict';

const ALIASES = {
  stage: 'stage', void: 'void', timeline: 'void', room: 'room',
  park: 'park', garden: 'park', outdoor: 'park',
  office: 'office', workstation: 'office', computer: 'office', desk: 'office', work: 'office',
  cafe: 'cafe', coffeeShop: 'cafe', restaurant: 'cafe', kitchen: 'kitchen',
  home: 'home', livingRoom: 'home', house: 'home', bedroom: 'bedroom',
  classroom: 'classroom', school: 'classroom', library: 'library', study: 'library',
  street: 'street', city: 'street', road: 'street', crosswalk: 'street',
  gym: 'gym', beach: 'beach', sea: 'beach', forest: 'forest', woods: 'forest',
  mountain: 'mountain', hills: 'mountain', space: 'space', studio: 'studio',
  mirror: 'mirror', hospital: 'hospital', clinic: 'hospital', train: 'transit', bus: 'transit', airport: 'transit',
  night: 'street', parkNight: 'park'
};

const CATALOG = {
  stage: { backdrop: 'stage', ground: 'stage' },
  void: { backdrop: 'void', ground: 'void' },
  room: { backdrop: 'room', ground: 'wood' },
  park: { backdrop: 'park', ground: 'grass' },
  office: { backdrop: 'office', ground: 'wood' },
  cafe: { backdrop: 'cafe', ground: 'wood' },
  home: { backdrop: 'home', ground: 'wood' },
  bedroom: { backdrop: 'bedroom', ground: 'wood' },
  classroom: { backdrop: 'classroom', ground: 'wood' },
  library: { backdrop: 'library', ground: 'wood' },
  street: { backdrop: 'street', ground: 'pavement' },
  gym: { backdrop: 'gym', ground: 'wood' },
  beach: { backdrop: 'beach', ground: 'sand' },
  forest: { backdrop: 'forest', ground: 'grass' },
  mountain: { backdrop: 'mountain', ground: 'grass' },
  space: { backdrop: 'space', ground: 'void' },
  studio: { backdrop: 'studio', ground: 'stage' },
  mirror: { backdrop: 'mirror', ground: 'mirror' },
  kitchen: { backdrop: 'kitchen', ground: 'wood' },
  hospital: { backdrop: 'hospital', ground: 'pavement' },
  transit: { backdrop: 'transit', ground: 'pavement' }
};

const GROUND_Y = 760;
const W = 1920;

function normalizeLocation(name) {
  const raw = String(name || 'stage').trim();
  const key = raw.replace(/[\s_-]+(.)?/g, (m, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toLowerCase());
  if (CATALOG[key]) return key;
  const lower = raw.toLowerCase();
  if (ALIASES[raw]) return ALIASES[raw];
  if (ALIASES[lower]) return ALIASES[lower];
  for (const k of Object.keys(ALIASES)) {
    if (lower.includes(k.toLowerCase())) return ALIASES[k];
  }
  return 'stage';
}

function backdropFor(setting) {
  const loc = normalizeLocation(setting);
  return (CATALOG[loc] && CATALOG[loc].backdrop) || loc;
}

function envProp(id, kind, x, y, opts) {
  const o = opts || {};
  return Object.assign({
    id, kind, x, y, scale: o.scale === undefined ? 1 : o.scale,
    z: o.z === undefined ? 1 : o.z, environment: true,
    lockLayout: o.background === true, background: o.background !== false,
    at: o.at
  }, o.extra || {});
}

// Returns deterministic background/setting props. `focus` describes the lead
// actor so workstation-style locations place the desk in front of them.
function environmentProps(location, options) {
  const opts = options || {};
  const loc = normalizeLocation(location);
  const lead = opts.lead || null;
  const leadX = lead && typeof lead.x === 'number' ? lead.x : 540;
  const facing = lead && lead.facing === -1 ? -1 : 1;
  const base = GROUND_Y;
  const out = [];
  const add = (suffix, kind, x, y, o) => out.push(envProp(loc + '-' + suffix, kind, x, y, o));
  switch (loc) {
    case 'park':
      add('tree-l', 'tree', 200, base - 40, { scale: 0.88, z: 1, background: true });
      add('tree-r', 'tree', 1710, base - 40, { scale: 0.78, z: 1, background: true });
      add('bench', 'bench', 1560, base - 34, { scale: 0.9, z: 2 });
      add('lamp', 'lampPost', 360, base - 60, { scale: 0.8, z: 2 });
      add('cloud-1', 'cloud', 620, 190, { scale: 1.1, z: 0, background: true });
      add('cloud-2', 'cloud', 1380, 150, { scale: 0.85, z: 0, background: true });
      add('sun', 'sun', 1640, 150, { scale: 0.55, z: 0, background: true });
      break;
    case 'office':
      add('window', 'window', 1660, 300, { scale: 1.15, z: 0, background: true });
      add('shelf', 'library', 260, 330, { scale: 0.8, z: 0, background: true });
      add('desk', 'table', leadX + facing * 140, base - 78, { scale: 0.86, z: 2 });
      add('monitor', 'monitor', leadX + facing * 142, base - 212, { scale: 0.72, z: 3 });
      add('keyboard', 'keyboard', leadX + facing * 126, base - 122, { scale: 0.58, z: 3 });
      add('chair', 'chair', leadX - facing * 70, base - 58, { scale: 0.72, z: 2 });
      add('cup', 'cup', leadX + facing * 228, base - 118, { scale: 0.6, z: 3 });
      add('plant', 'plant', 210, base - 36, { scale: 0.84, z: 2 });
      break;
    case 'cafe':
      add('window', 'window', 1640, 310, { scale: 1.1, z: 0, background: true });
      add('table', 'table', leadX + facing * 130, base - 74, { scale: 0.8, z: 2 });
      add('cup', 'cup', leadX + facing * 132, base - 140, { scale: 0.62, z: 3 });
      add('chair-l', 'chair', 300, base - 54, { scale: 0.72, z: 2 });
      add('chair-r', 'chair', 1600, base - 54, { scale: 0.72, z: 2 });
      add('plant', 'plant', 1820, base - 30, { scale: 0.72, z: 2 });
      break;
    case 'home':
      add('window', 'window', 1630, 300, { scale: 1.12, z: 0, background: true });
      add('sofa', 'sofa', 1520, base - 34, { scale: 0.9, z: 2 });
      add('lamp', 'lampPost', 340, base - 60, { scale: 0.62, z: 2 });
      add('table', 'table', 840, base - 42, { scale: 0.7, z: 2 });
      add('plant', 'plant', 190, base - 30, { scale: 0.74, z: 2 });
      break;
    case 'bedroom':
      add('window', 'window', 1620, 290, { scale: 1.05, z: 0, background: true });
      add('bed', 'bed', 1460, base - 46, { scale: 0.94, z: 2 });
      add('lamp', 'lampPost', 340, base - 56, { scale: 0.56, z: 2 });
      add('desk', 'table', 760, base - 52, { scale: 0.68, z: 2 });
      add('laptop', 'laptop', 760, base - 128, { scale: 0.58, z: 3 });
      break;
    case 'classroom':
      add('board', 'whiteboard', 1360, 300, { scale: 1.05, z: 1, background: true });
      add('window', 'window', 360, 310, { scale: 1.0, z: 0, background: true });
      add('desk', 'table', 560, base - 60, { scale: 0.74, z: 2 });
      add('chair', 'chair', 420, base - 50, { scale: 0.66, z: 2 });
      break;
    case 'library':
      add('shelf-l', 'library', 300, 330, { scale: 0.95, z: 0, background: true });
      add('shelf-r', 'library', 1620, 330, { scale: 0.95, z: 0, background: true });
      add('table', 'table', 960, base - 46, { scale: 0.74, z: 2 });
      add('lamp', 'lampPost', 520, base - 56, { scale: 0.52, z: 2 });
      break;
    case 'street':
      add('building-l', 'building', 230, base - 180, { scale: 1.15, z: 0, background: true });
      add('building-r', 'building', 1680, base - 180, { scale: 1.05, z: 0, background: true });
      add('lamp-l', 'lampPost', 470, base - 60, { scale: 0.78, z: 2 });
      add('lamp-r', 'lampPost', 1460, base - 60, { scale: 0.78, z: 2 });
      add('bench', 'bench', 1180, base - 34, { scale: 0.8, z: 2 });
      break;
    case 'gym':
      add('bench', 'bench', 1560, base - 34, { scale: 0.85, z: 2 });
      add('ball', 'ball', 330, base - 46, { scale: 0.9, z: 2 });
      add('board', 'whiteboard', 980, 240, { scale: 0.85, z: 0, background: true });
      add('bottle', 'cup', 1720, base - 60, { scale: 0.56, z: 2 });
      break;
    case 'beach':
      add('sun', 'sun', 1580, 180, { scale: 0.95, z: 0, background: true });
      add('umbrella', 'umbrella', 1520, base - 80, { scale: 0.9, z: 2 });
      add('ball', 'ball', 1560, base - 36, { scale: 0.78, z: 2 });
      add('cloud', 'cloud', 520, 190, { scale: 1.0, z: 0, background: true });
      break;
    case 'forest':
      add('tree-l', 'tree', 220, base - 44, { scale: 1.0, z: 1, background: true });
      add('tree-r', 'tree', 1660, base - 44, { scale: 0.95, z: 1, background: true });
      add('tree-m', 'tree', 1460, base - 44, { scale: 0.72, z: 1, background: true });
      add('bird', 'bird', 760, 220, { scale: 0.7, z: 1, background: true });
      break;
    case 'mountain':
      add('mountain-l', 'mountain', 400, base - 160, { scale: 1.2, z: 0, background: true });
      add('mountain-r', 'mountain', 1520, base - 150, { scale: 1.05, z: 0, background: true });
      add('flag', 'flag', 1520, base - 280, { scale: 0.7, z: 2 });
      add('sun', 'sun', 300, 180, { scale: 0.8, z: 0, background: true });
      break;
    case 'space':
      add('moon', 'moon', 1560, 220, { scale: 0.9, z: 0, background: true });
      add('star-1', 'star', 320, 190, { scale: 0.5, z: 0, background: true });
      add('star-2', 'star', 720, 140, { scale: 0.4, z: 0, background: true });
      add('star-3', 'star', 1320, 300, { scale: 0.45, z: 0, background: true });
      break;
    default:
      break;
  }
  return out;
}

function locationName(locale, name) {
  const fa = {
    park: 'پارک', office: 'دفتر کار', cafe: 'کافه', home: 'خانه', bedroom: 'اتاق خواب', classroom: 'کلاس درس',
    library: 'کتابخانه', street: 'خیابان', gym: 'باشگاه', beach: 'ساحل', forest: 'جنگل', mountain: 'کوه',
    space: 'فضا', stage: 'صحنه', studio: 'استودیو', room: 'اتاق', kitchen: 'آشپزخانه', hospital: 'بیمارستان', transit: 'ایستگاه'
  };
  const en = {
    park: 'Park', office: 'Office', cafe: 'Cafe', home: 'Home', bedroom: 'Bedroom', classroom: 'Classroom',
    library: 'Library', street: 'Street', gym: 'Gym', beach: 'Beach', forest: 'Forest', mountain: 'Mountain',
    space: 'Space', stage: 'Stage', studio: 'Studio', room: 'Room', kitchen: 'Kitchen', hospital: 'Hospital', transit: 'Transit'
  };
  const id = normalizeLocation(name);
  return locale === 'fa' ? (fa[id] || id) : (en[id] || id);
}

module.exports = { CATALOG, ALIASES, normalizeLocation, backdropFor, environmentProps, locationName, GROUND_Y };
