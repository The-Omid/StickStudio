'use strict';

// One global style setting for hair: turns every hairstyle off while keeping
// characters complete and distinct through the universal white head, outlined
// eyes, real outfit, profession accessories, facial hair and silhouette.
const SETTINGS = { hairEnabled: true };

function hairEnabled() {
  if (process.env && process.env.STICKSTUDIO_HAIR === 'off') return false;
  return SETTINGS.hairEnabled !== false;
}
function setHairEnabled(value) { SETTINGS.hairEnabled = value !== false; return SETTINGS.hairEnabled; }
function getStyleSettings() { return { hairEnabled: hairEnabled() }; }

module.exports = { SETTINGS, hairEnabled, setHairEnabled, getStyleSettings };
