'use strict';

// Single tunable line-weight setting for every character. Change `outlineRatio`
// (share of character height) here to tune all outlines at once.
const LINE_STYLE = {
  scale: 1.0,
  outlineRatio: 0.006,      // ~0.6% of character height (range 0.5-0.7%)
  headOutlineRatio: 0.007,  // head silhouette, slightly stronger than inner details
  detailRatio: 0.0035,      // eyes, mouth, folds, hair parting
  legRatio: 0.03,           // thin black legs remain readable on phones
  armRatio: 0.04,
  mittenRatio: 0.043,
  wobbleScale: 0.35
};

module.exports = { LINE_STYLE };
