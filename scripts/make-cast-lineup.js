#!/usr/bin/env node
'use strict';

// Renders one clean original cast lineup image through the normal character drawing path.
// Usage: node scripts/make-cast-lineup.js [--out docs/previews/cast-lineup.png]

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const { createCanvas } = require('@napi-rs/canvas');
const castLib = require(path.join(root, 'src/video/rig/cast'));
const charLib = require(path.join(root, 'src/video/rig/character'));
const skeleton = require(path.join(root, 'src/video/rig/skeleton'));
const poseLib = require(path.join(root, 'src/video/rig/pose'));
const themeLib = require(path.join(root, 'src/video/theme'));
const fonts = require(path.join(root, 'src/video/render/fonts'));

function main() {
  const outIdx = process.argv.indexOf('--out');
  const out = outIdx >= 0 ? path.resolve(process.cwd(), process.argv[outIdx + 1]) : path.join(root, 'docs', 'previews', 'cast-lineup.png');
  fonts.ensureFonts();
  const W = 1920, H = 1080;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const theme = themeLib.get('storybook-bright');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#D6F0FA');
  g.addColorStop(0.68, '#FDF4DF');
  g.addColorStop(1, '#F1E4C8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(124,179,66,0.28)';
  ctx.beginPath(); ctx.ellipse(W / 2, H - 120, W * 0.62, 130, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22303F';
  ctx.font = '700 54px "Poppins"';
  ctx.textAlign = 'center';
  ctx.fillText('StickStudio Cast', W / 2, 78);
  ctx.font = '400 24px "Poppins"';
  ctx.fillStyle = '#4B5867';
  ctx.fillText('Original layered characters · one universal white fill · cute cartoon hair · outlined eye rings with paired catchlights · no head coverings', W / 2, 116);
  const cast = castLib.list();
  const rows = [cast.slice(0, 6), cast.slice(6, 12)];
  const groundYs = [580, 920];
  rows.forEach((row, ri) => {
    row.forEach((c, i) => {
      const x = 1920 * ((i + 0.5) / 6);
      const groundY = groundYs[ri];
      const height = c.ageGroup === 'child' ? 190 : 230;
      const state = {
        x, y: groundY, groundY, facing: i % 2 === 0 ? 1 : -1, height: height,
        castId: c.id, cast: c, expression: i % 3 === 0 ? 'happy' : (i % 3 === 1 ? 'curious' : 'calm'),
        pose: 'stand', visible: true, seed: i + ri * 10, accessories: { bag: false },
        name: c.name
      };
      state.poseObj = poseLib.getPose('stand');
      const solved = skeleton.solveSkeleton(state);
      state.solved = solved;
      charLib.drawCharacter(ctx, state, theme, { solved, time: 1.2, seed: i + ri * 10 });
      ctx.fillStyle = '#22303F';
      ctx.font = '600 24px "Poppins"';
      ctx.textAlign = 'center';
      ctx.fillText(c.name, x, groundY + 34);
      ctx.fillStyle = '#576575';
      ctx.font = '400 17px "Poppins"';
      const trait = [c.ageGroup, c.hair, c.profession].join(' · ');
      ctx.fillText(trait, x, groundY + 58);
    });
  });
  ctx.fillStyle = 'rgba(34,48,63,0.65)';
  ctx.font = '400 17px "Poppins"';
  ctx.textAlign = 'right';
  ctx.fillText('All characters, clothes and names are original procedural work created for StickStudio.', W - 48, H - 22);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, canvas.toBuffer('image/png'));
  console.log('cast lineup -> ' + path.relative(root, out) + ' (' + cast.length + ' characters)');
}
main();
