'use strict';

const util = require('../util');
const movement = require('../movement');
const skeleton = require('./skeleton');
const poseLib = require('./pose');
const gait = require('./gait');
const contacts = require('./contacts');
const castLib = require('./cast');

function startState(actor) {
  const s = actor.start || actor.base || {};
  const cast = castLib.resolve(actor.castId, actor.name || s.name, actor.id);
  return {
    x: s.x === undefined ? 640 : s.x,
    y: s.y === undefined ? 760 : s.y,
    facing: s.facing === -1 ? -1 : 1,
    height: s.height || actor.height || 360,
    basePose: s.pose || 'stand',
    baseExpr: s.expression || 'neutral',
    visible: s.visible !== false,
    accessories: Object.assign({ scarf: false, hair: true, bag: false }, actor.accessories || s.accessories || {}),
    z: s.z === undefined ? (actor.z === undefined ? 5 : actor.z) : s.z,
    castId: actor.castId || actor.id,
    cast,
    bodyType: (cast && cast.ageGroup === 'child') ? 'child' : 'adult',
    outfitId: s.outfit !== undefined ? s.outfit : (actor.outfit !== undefined ? actor.outfit : null),
    profession: s.profession || actor.profession || cast.profession || null,
    packId: s.pack || actor.pack || (cast && cast.pack) || 'international',
    name: actor.name || s.name || cast.name,
    stoop: s.stoop !== undefined ? s.stoop : ((cast && cast.stoop) || 0),
    color: actor.color || null,
    variant: actor.variant || s.variant || null,
    stage: actor.stage || null,
    groundY: s.y === undefined ? 760 : s.y,
    handStyle: canon.handStyleOf(actor),
    handFShape: 'relaxed',
    handBShape: 'relaxed',
    gazeX: 0,
    gazeY: 0
  };
}

const acting = require('../acting');
const canon = require('./canon');

function envPulse(u, inEnd, outStart) {
  const enters = util.ease('easeInOutSine', util.clamp01(u / (inEnd || 0.26)));
  const leaves = 1 - util.ease('easeInOutSine', util.clamp01((u - (outStart || 0.78)) / (1 - (outStart || 0.78))));
  return enters * leaves;
}

function intensityOf(params) {
  return acting.clampIntensity(params && params.intensity);
}

function sortedActions(actor) {
  return (actor.actions || []).slice().sort((a, b) => a.at - b.at);
}

function poseWithBody(basePose, changes) {
  const p = poseLib.clonePose(basePose);
  if (changes) for (const k of Object.keys(changes)) {
    if (k === 'footF' || k === 'footB' || k === 'armF' || k === 'armB') p[k] = Object.assign({}, changes[k]);
    else p[k] = changes[k];
  }
  return p;
}

function actionPose(active, state, basePose, time) {
  const action = active.action;
  const a = action.action;
  const params = action.params || {};
  const u = util.clamp01(active.u);
  const H = state.height;
  const facing = state.facing;
  const target = params.x !== undefined ? { x: params.x, y: params.y } : null;
  const out = { pose: basePose, expression: null, x: null, y: null, rotate: 0, motion: null, handFShape: null, handBShape: null, gazeX: null, gazeY: null, groundY: null, airborne: null };

  const blendInto = (targetPose, env) => {
    out.pose = poseLib.blendPose(basePose, targetPose, env);
  };

  switch (a) {
    case 'enter': {
      const from = params.from || (facing === 1 ? 'left' : 'right');
      const targetX = params.x === undefined ? state.x : params.x;
      const startX = movement.offscreenX('enter', from, { width: state.stage && state.stage.width, actorHeight: H });
      const dir = targetX >= startX ? 1 : -1;
      const x = util.lerp(startX, targetX, u);
      const y = params.y === undefined ? state.y : util.lerp(state.y, params.y, u);
      out.x = x;
      out.y = y;
      out.facing = dir;
      out.visible = true;
      state.facing = dir;
      const mode = action.mode || 'walk';
      out.pose = gait.gaitPose({ progress: u, distance: Math.abs(targetX - startX), height: H, mode, basePose });
      out.motion = { mode, distance: Math.abs(targetX - startX), progress: u, moving: true, speed: movement.effectiveSpeed(mode, H) };
      return out;
    }
    case 'exit': {
      const to = params.to || (facing === 1 ? 'right' : 'left');
      const targetX = movement.offscreenX('exit', to, { width: state.stage && state.stage.width, actorHeight: H });
      const startX = state.x;
      out.x = util.lerp(startX, targetX, u);
      out.y = state.y;
      const exitMode = action.mode || 'walk';
      out.pose = gait.gaitPose({ progress: u, distance: Math.abs(targetX - startX), height: H, mode: exitMode, basePose });
      out.motion = { mode: exitMode, distance: Math.abs(targetX - startX), progress: u, moving: true, speed: movement.effectiveSpeed(exitMode, H) };
      return out;
    }
    case 'walkTo':
    case 'runTo':
    case 'sneakTo': {
      const fromX = params.fromX !== undefined ? params.fromX : state.x;
      const fromY = params.fromY !== undefined ? params.fromY : state.y;
      const toX = params.x === undefined ? fromX : params.x;
      const toY = params.y === undefined ? fromY : params.y;
      const mode = a === 'runTo' ? 'run' : (a === 'sneakTo' ? 'sneak' : 'walk');
      out.x = util.lerp(fromX, toX, u);
      out.y = util.lerp(fromY, toY, u);
      if (!params.keepFacing) { out.facing = toX >= fromX ? 1 : -1; state.facing = out.facing; }
      out.pose = gait.gaitPose({ progress: u, distance: Math.abs(toX - fromX), height: H, mode, basePose });
      out.motion = { mode, distance: Math.abs(toX - fromX), progress: u, moving: true, speed: movement.effectiveSpeed(mode, H) };
      return out;
    }
    case 'stepBack': {
      const dx = params.dx === undefined ? -0.22 * H * facing : params.dx;
      const fromX = params.fromX !== undefined ? params.fromX : state.x;
      const toX = fromX + dx;
      out.x = util.lerp(fromX, toX, u);
      out.y = state.y;
      out.pose = gait.gaitPose({ progress: u, distance: dx, height: H, mode: 'walk', basePose });
      out.motion = { mode: 'walk', distance: Math.abs(dx), progress: u, moving: true };
      return out;
    }
    case 'turn': {
      const fromFacing = params.fromFacing || facing;
      state.facing = u >= 0.5 ? -fromFacing : fromFacing;
      out.pose = basePose;
      return out;
    }
    case 'jump':
    case 'jumpForJoy': {
      const fromX = params.fromX !== undefined ? params.fromX : state.x;
      const toX = params.x === undefined ? fromX : params.x;
      const fromY = state.y;
      const toY = params.toY === undefined ? fromY : params.toY;
      const intensity = intensityOf(params);
      const peak = Math.sin(Math.PI * util.clamp01(u));
      const arcH = (params.height || H * 0.26) * (a === 'jumpForJoy' ? intensity : 1);
      out.x = util.lerp(fromX, toX, u);
      out.y = util.lerp(fromY, toY, u) - peak * arcH;
      out.groundY = toY;
      out.airborne = peak * arcH;
      if (a === 'jumpForJoy') {
        const env = Math.sin(Math.PI * util.clamp01(u / 0.96));
        const pose = poseLib.getPose('celebrate');
        const squash = Math.max(0, 1 - u / 0.16);
        pose.footF = { x: 0.12 * env + 0.035 * (1 - env), y: 0.12 + peak * 0.12 };
        pose.footB = { x: -0.12 * env - 0.045 * (1 - env), y: 0.1 + peak * 0.12 };
        pose.armF = { x: util.lerp(0.045, 0.24, env), y: util.lerp(-0.295, 0.3 + peak * 0.1, env) };
        pose.armB = { x: util.lerp(-0.02, -0.24, env), y: util.lerp(-0.295, 0.3 + peak * 0.1, env) };
        pose.pelvisDrop = basePose.pelvisDrop + squash * 0.11;
        pose.lean = basePose.lean;
        pose.headTilt = basePose.headTilt - 0.04 * env;
        pose.pelvisDrop = basePose.pelvisDrop;
        out.pose = pose;
        out.expression = 'excited';
        out.handFShape = 'open'; out.handBShape = 'open';
      } else {
        out.pose = poseLib.blendPose(basePose, poseLib.getPose(u < 0.5 ? 'jump' : 'land'), Math.sin(Math.PI * Math.min(1, u * 1.4)));
        out.handFShape = u < 0.5 ? 'open' : 'relaxed';
        out.handBShape = u < 0.5 ? 'open' : 'relaxed';
      }
      return out;
    }
    case 'fall': {
      const fromY = params.fromY !== undefined ? params.fromY : state.y;
      const toY = params.toY === undefined ? state.y : params.toY;
      out.y = util.lerp(fromY, toY, util.ease('easeInQuad', u));
      out.x = params.x === undefined ? state.x : util.lerp(state.x, params.x, u);
      out.pose = poseLib.blendPose(basePose, poseLib.getPose('fall'), Math.sin(Math.PI * Math.min(1, u)) * 0.9 + 0.1);
      out.motion = { mode: 'fall', progress: u, moving: true };
      return out;
    }
    case 'land': {
      const env = envPulse(u, 0.25, 0.7);
      out.pose = poseLib.blendPose(basePose, poseLib.getPose('land'), env);
      return out;
    }
    case 'sit': {
      const env = util.ease('easeInOutCubic', util.clamp01(u / 0.7));
      out.pose = poseLib.blendPose(basePose, poseLib.getPose('sit'), env);
      out.expression = 'calm';
      return out;
    }
    case 'stand': {
      const env = util.ease('easeInOutCubic', util.clamp01(u / 0.75));
      out.pose = poseLib.blendPose(basePose, poseLib.getPose('stand'), env);
      return out;
    }
    case 'crouch': {
      out.pose = poseLib.blendPose(basePose, poseLib.getPose('crouch'), envPulse(u, 0.25, 0.78));
      return out;
    }
    case 'lean': {
      const amt = params.amount === undefined ? 0.1 : params.amount;
      const target = poseLib.clonePose(basePose);
      target.lean += amt;
      out.pose = poseLib.blendPose(basePose, target, envPulse(u, 0.25, 0.78));
      return out;
    }
    case 'notice': {
      const env = envPulse(u, 0.18, 0.82);
      const targetPose = poseLib.clonePose(basePose);
      const tgt = target || { x: state.x + facing * H * 0.4, y: state.y - H * 0.7 };
      const delta = (tgt.x - (state.x + facing * H * 0.02)) * facing;
      targetPose.headTilt = util.clamp(delta / (H * 0.8), -0.42, 0.42) * 0.9 * env;
      targetPose.lean = basePose.lean - 0.11 * env;
      targetPose.headY = -0.014 * env;
      targetPose.armF = { x: 0.2 * env + 0.045 * (1 - env), y: 0.05 * env - 0.295 * (1 - env) };
      targetPose.armB = { x: -0.16 * env + basePose.armB.x * (1 - env), y: 0.05 * env + basePose.armB.y * (1 - env) };
      targetPose.pelvisDrop = basePose.pelvisDrop + 0.018 * env;
      out.pose = targetPose;
      out.expression = u > 0.35 ? 'surprised' : 'curious';
      out.gazeX = util.clamp(delta / (H * 0.45), -1, 1);
      out.gazeY = -0.1;
      out.handFShape = 'open';
      return out;
    }
    case 'point':
    case 'reach':
    case 'lookAt':
    case 'write':
    case 'draw': {
      const env = envPulse(u, 0.25, 0.82);
      const tgt = target || { x: state.x + facing * H * 0.42, y: state.y - H * 0.68 };
      const gazeDelta = (tgt.x - (state.x + facing * H * 0.02)) * facing;
      out.gazeX = util.clamp(gazeDelta / (H * 0.6), -1, 1);
      out.gazeY = util.clamp((tgt.y - (state.y - H * 0.86)) / (H * 0.4), -1, 1);
      let targetPose;
      if (a === 'point' || a === 'reach') { targetPose = poseLib.poseReachToward(state, basePose, tgt, {}); targetPose.lean = (basePose.lean || 0) + 0.08 * env; if (a === 'point') targetPose.armB = { x: -0.08 * env + basePose.armB.x, y: -0.28 * env + basePose.armB.y * (1 - env) }; }
      else if (a === 'write' || a === 'draw') {
        targetPose = poseLib.clonePose(basePose);
        targetPose.lean = basePose.lean + 0.08;
        targetPose.armF = { x: 0.25, y: -0.02 + Math.sin(u * Math.PI * 6) * 0.02 };
        targetPose.armB = { x: 0.13, y: -0.12 };
      } else {
        targetPose = poseLib.clonePose(basePose);
        targetPose.headTilt = util.clamp(gazeDelta / (H * 1.2), -0.22, 0.22);
      }
      blendInto(targetPose, env);
      if (a === 'point') out.handFShape = 'point';
      if (a === 'reach') out.handFShape = 'open';
      if (a === 'point' || a === 'reach' || a === 'lookAt') out.expression = 'focused';
      if (a === 'write' || a === 'draw') out.expression = 'focused';
      if (a === 'reach' && target) {
        out.handTarget = { x: target.x, y: target.y };
      }
      return out;
    }
    case 'grab':
    case 'place':
    case 'press':
    case 'open':
    case 'close':
    case 'closeDoor': {
      const env = envPulse(u, 0.26, 0.82);
      const tgt = target || { x: state.x + facing * H * 0.3, y: state.y - H * 0.55 };
      const reachBase = poseWithBody(basePose, { lean: (basePose.lean || 0) + (a === 'press' || a === 'place' || a === 'closeDoor' ? 0.08 : 0.03) });
      const targetPose = poseLib.poseReachToward(state, reachBase, tgt, {});
      blendInto(targetPose, env);
      out.expression = 'focused';
      out.handTarget = { x: tgt.x, y: tgt.y };
      out.handFShape = a === 'grab' ? 'grip' : (a === 'place' || a === 'closeDoor' ? 'palmOut' : 'open');
      return out;
    }
    case 'lift': {
      const env = envPulse(u, 0.26, 0.82);
      const intensity = intensityOf(params);
      const tgt = target || { x: state.x + facing * H * 0.24, y: state.y - H * 0.78 };
      const liftTgt = { x: tgt.x, y: tgt.y - H * 0.08 * env * intensity };
      const bodyLift = poseWithBody(basePose, { pelvisDrop: basePose.pelvisDrop + 0.06, lean: (basePose.lean || 0) + 0.05 * (1 - env) * Math.sin(Math.PI * Math.min(1, u * 2)) });
      const liftPose = poseLib.poseReachToward(state, bodyLift, liftTgt, { both: true });
      blendInto(liftPose, env);
      out.expression = 'determined';
      out.handFShape = 'grip'; out.handBShape = 'grip';
      out.handTarget = { x: tgt.x, y: tgt.y };
      return out;
    }
    case 'carry': {
      const env = envPulse(u, 0.2, 0.86);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.armF = { x: util.lerp(basePose.armF.x, 0.16, env), y: util.lerp(basePose.armF.y, -0.2, env) };
      targetPose.armB = { x: util.lerp(basePose.armB.x, 0.06, env), y: util.lerp(basePose.armB.y, -0.2, env) };
      targetPose.lean = basePose.lean + 0.04 * env;
      targetPose.pelvisDrop = basePose.pelvisDrop + 0.015 * env;
      out.pose = targetPose;
      out.expression = 'focused';
      out.handFShape = 'grip'; out.handBShape = 'grip';
      return out;
    }
    case 'block': {
      const env = envPulse(u, 0.26, 0.82);
      const intensity = intensityOf(params);
      const tgt = target || { x: state.x + facing * H * 0.26, y: state.y - H * 0.6 };
      const windupB = u < 0.16 ? -Math.sin((u / 0.16) * Math.PI * 0.5) : 0;
      const bodyBlock = poseWithBody(basePose, {
        lean: (basePose.lean || 0) + 0.22 * intensity + windupB * -0.08,
        pelvisDrop: basePose.pelvisDrop + 0.045,
        footF: { x: 0.15, y: 0 },
        footB: { x: -0.16, y: 0 }
      });
      const targetPose = poseLib.poseReachToward(state, bodyBlock, tgt, { both: true, backOffset: { x: -facing * H * 0.02, y: H * 0.08 } });
      blendInto(targetPose, env);
      out.expression = 'determined';
      out.handFShape = 'palmOut';
      out.handBShape = 'palmOut';
      out.handTarget = { x: tgt.x, y: tgt.y };
      return out;
    }
    case 'bang': {
      // Repeated one/two-handed pounding on glass/door target
      const tgt = target || { x: state.x + facing * H * 0.3, y: state.y - H * 0.5 };
      const times = params.times || 3;
      const swing = Math.abs(Math.sin(u * Math.PI * times));
      const altPose = poseLib.poseReachToward(state, basePose, tgt, { both: true });
      const pulled = poseLib.clonePose(altPose);
      pulled.armF = { x: altPose.armF.x * 0.62, y: altPose.armF.y * 0.62 };
      pulled.armB = { x: altPose.armB.x * 0.7, y: altPose.armB.y * 0.7 };
      pulled.lean = basePose.lean + 0.04;
      out.pose = poseLib.blendPose(pulled, altPose, swing);
      out.expression = 'determined';
      out.handTarget = { x: tgt.x, y: tgt.y };
      return out;
    }
    case 'swing': {
      // Wind-up then a fast horizontal swing (bat, tool, arm)
      const env = envPulse(u, 0.12, 0.88);
      const k = util.clamp01((u - 0.34) / 0.34);
      const windup = util.clamp01(u / 0.34);
      const targetPose = poseLib.clonePose(basePose);
      if (u < 0.34) {
        targetPose.armF = { x: 0.05, y: 0.12 + 0.1 * windup };
        targetPose.armB = { x: -0.12, y: -0.1 };
        targetPose.lean = basePose.lean - 0.08 * windup;
        targetPose.headTilt = basePose.headTilt - 0.08 * windup;
      } else {
        const sw = Math.sin(Math.PI * k);
        targetPose.armF = { x: 0.18 + 0.16 * sw, y: 0.16 * sw - 0.02 };
        targetPose.armB = { x: -0.16, y: 0.02 };
        targetPose.lean = basePose.lean + 0.16 * sw;
        targetPose.footF = { x: 0.1, y: 0 };
        targetPose.footB = { x: -0.12, y: 0 };
      }
      out.pose = poseLib.blendPose(basePose, targetPose, env);
      out.expression = 'determined';
      if (u >= 0.34 && u <= 0.72) out.handTarget = { x: state.x + facing * H * 0.42, y: state.y - H * 0.58 };
      return out;
    }
    case 'push':
    case 'pull': {
      const env = envPulse(u, 0.26, 0.82);
      const intensity = intensityOf(params);
      const tgt = target || { x: state.x + facing * H * 0.3, y: state.y - H * 0.5 };
      const windup = u < 0.16 ? -Math.sin((u / 0.16) * Math.PI * 0.5) : 0;
      const bodyPush = poseWithBody(basePose, {
        lean: (basePose.lean || 0) + (a === 'push' ? 0.24 : -0.17) * intensity + windup * (a === 'push' ? -0.09 : 0.05),
        pelvisDrop: basePose.pelvisDrop + 0.04,
        footF: { x: 0.14, y: 0 },
        footB: { x: -0.15, y: 0 }
      });
      const targetPose = poseLib.poseReachToward(state, bodyPush, tgt, { both: true });
      blendInto(targetPose, env);
      out.expression = 'determined';
      out.handFShape = 'palmOut';
      out.handBShape = 'palmOut';
      const dx = params.dx || 0;
      if (dx) out.x = state.x + dx * 0.4 * util.ease('easeInOutCubic', u);
      return out;
    }
    case 'lift':
    case 'carry':
    case 'hold': {
      const env = envPulse(u, 0.25, 0.84);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.armF = { x: 0.21, y: -0.04 };
      targetPose.armB = { x: 0.17, y: -0.07 };
      targetPose.lean += 0.04;
      blendInto(targetPose, env);
      out.expression = 'focused';
      return out;
    }
    case 'throw': {
      const targetPose = poseLib.clonePose(basePose);
      const throwU = util.clamp01((u - 0.25) / 0.5);
      targetPose.armF = { x: 0.16 + 0.16 * Math.sin(Math.PI * throwU), y: 0.16 * Math.sin(Math.PI * throwU) + 0.04 };
      targetPose.lean = basePose.lean + 0.1 * Math.sin(Math.PI * u);
      blendInto(targetPose, envPulse(u, 0.2, 0.85));
      out.expression = 'focused';
      return out;
    }
    case 'hug': {
      const env = envPulse(u, 0.3, 0.82);
      blendInto(poseLib.getPose('hug'), env);
      out.expression = 'happy';
      return out;
    }
    case 'react': {
      const expr = params.expression || 'surprised';
      const env = envPulse(u, 0.2, 0.78);
      const targetPose = poseLib.clonePose(basePose);
      if (expr === 'surprised' || expr === 'excited') {
        targetPose.lean = basePose.lean - 0.12;
        targetPose.headTilt = basePose.headTilt - 0.05;
        targetPose.armF = { x: 0.25, y: 0.16 };
        targetPose.armB = { x: -0.24, y: 0.14 };
        targetPose.pelvisDrop = basePose.pelvisDrop + 0.025;
        targetPose.footF = { x: 0.09, y: 0 };
        targetPose.footB = { x: -0.1, y: 0 };
      } else if (expr === 'sad' || expr === 'grief' || expr === 'hopeful') {
        targetPose.lean = basePose.lean + (expr === 'grief' ? 0.13 : 0.09);
        targetPose.headTilt = basePose.headTilt + (expr === 'grief' ? 0.2 : 0.14);
        targetPose.armF = { x: 0.03, y: -0.30 };
        if (expr === 'grief') targetPose.pelvisDrop = basePose.pelvisDrop + 0.035;
        if (expr === 'hopeful') { targetPose.headTilt = basePose.headTilt - 0.04; targetPose.armF = { x: 0.12, y: 0.04 }; }
      } else if (expr === 'happy' || expr === 'proud' || expr === 'grateful' || expr === 'relieved') {
        targetPose.lean = basePose.lean - 0.03;
        targetPose.armF = { x: 0.16, y: 0.12 };
        targetPose.armB = { x: -0.12, y: 0.06 };
        if (expr === 'proud') { targetPose.headTilt = basePose.headTilt - 0.05; targetPose.armF = { x: 0.18, y: -0.03 }; }
      } else if (expr === 'angry' || expr === 'determined') {
        targetPose.lean = basePose.lean + 0.07;
        targetPose.armF = { x: 0.13, y: 0.03 };
        targetPose.armB = { x: 0.1, y: 0.02 };
        targetPose.footF = { x: 0.09, y: 0 };
      } else if (expr === 'scared' || expr === 'embarrassed' || expr === 'shy') {
        targetPose.lean = basePose.lean - (expr === 'scared' ? 0.08 : 0.03);
        targetPose.armF = { x: 0.1, y: 0.06 };
        targetPose.armB = { x: 0.08, y: 0.05 };
        targetPose.pelvisDrop = basePose.pelvisDrop + 0.025;
        if (expr === 'shy' || expr === 'embarrassed') targetPose.headTilt = basePose.headTilt + 0.1;
      } else if (expr === 'bored' || expr === 'sleepy') {
        targetPose.headTilt = basePose.headTilt + 0.16;
        targetPose.lean = basePose.lean + 0.08;
        targetPose.armF = { x: 0.06, y: -0.18 };
      } else {
        targetPose.headTilt = basePose.headTilt + 0.04;
        targetPose.lean = basePose.lean + 0.03;
      }
      blendInto(targetPose, env);
      out.expression = expr;
      return out;
    }
    case 'nod': {
      const targetPose = poseLib.clonePose(basePose);
      const times = params.times || 1;
      targetPose.headTilt = basePose.headTilt + Math.sin(u * Math.PI * 2 * times) * 0.16 * envPulse(u, 0.12, 0.88);
      out.pose = targetPose;
      return out;
    }
    case 'shakeHead': {
      const targetPose = poseLib.clonePose(basePose);
      targetPose.headTilt = basePose.headTilt + Math.sin(u * Math.PI * 2 * 2) * 0.14 * envPulse(u, 0.12, 0.88);
      targetPose.armF = { x: 0.16, y: 0.04 };
      out.pose = targetPose;
      out.expression = 'confused';
      return out;
    }
    case 'shrug': {
      const env = envPulse(u, 0.25, 0.78);
      blendInto(poseLib.getPose('shrug'), env);
      out.expression = 'confused';
      return out;
    }
    case 'wave': {
      const targetPose = poseLib.getPose('wave');
      out.handFShape = 'open';
      targetPose.armF.x += Math.sin(u * Math.PI * 5) * 0.07;
      targetPose.armF.y += Math.cos(u * Math.PI * 5) * 0.032;
      targetPose.lean += Math.sin(u * Math.PI * 5) * 0.018;
      blendInto(targetPose, envPulse(u, 0.2, 0.84));
      out.expression = 'happy';
      return out;
    }
    case 'celebrate': {
      const targetPose = poseLib.getPose('celebrate');
      out.handFShape = 'open'; out.handBShape = 'open';
      targetPose.pelvisDrop += Math.abs(Math.sin(u * Math.PI * 3)) * 0.045;
      targetPose.armF.y += Math.abs(Math.sin(u * Math.PI * 3)) * 0.04;
      targetPose.armB.y += Math.abs(Math.sin(u * Math.PI * 3)) * 0.04;
      blendInto(targetPose, envPulse(u, 0.18, 0.86));
      out.expression = 'excited';
      return out;
    }
    case 'type': {
      const targetPose = poseLib.getPose('type');
      targetPose.armF.x += Math.sin(u * Math.PI * 10) * 0.016;
      targetPose.armB.x += Math.sin(u * Math.PI * 10 + Math.PI) * 0.014;
      blendInto(targetPose, envPulse(u, 0.2, 0.84));
      out.expression = 'focused';
      return out;
    }
    case 'think': {
      const env = envPulse(u, 0.3, 0.82);
      blendInto(poseLib.getPose('think'), env);
      out.expression = 'thinking';
      return out;
    }
    case 'facepalm': {
      const env = envPulse(u, 0.25, 0.8);
      blendInto(poseLib.getPose('facepalm'), env);
      out.expression = 'worried';
      return out;
    }
    case 'reflect': {
      const env = envPulse(u, 0.3, 0.82);
      blendInto(poseLib.getPose('reflect'), env);
      out.expression = 'calm';
      return out;
    }
    case 'gesture': {
      const style = params.style || 'explain';
      const env = envPulse(u, 0.22, 0.82);
      let targetPose;
      if (style === 'open') targetPose = poseLib.getPose('openHands');
      else if (style === 'offer') targetPose = poseLib.getPose('offer');
      else if (style === 'wave') targetPose = poseLib.getPose('wave');
      else if (style === 'consider') targetPose = poseLib.getPose('think');
      else targetPose = poseLib.getPose('explain');
      if (style === 'explain') targetPose.armF.x += Math.sin(u * Math.PI * 4) * 0.025;
      if (style === 'offer' && target) targetPose = poseLib.poseReachToward(state, targetPose, target, {});
      blendInto(targetPose, env);
      out.expression = style === 'consider' ? 'thinking' : 'calm';
      return out;
    }
    case 'cry': {
      const targetPose = poseLib.getPose('cry');
      targetPose.headTilt += Math.sin(u * Math.PI * 8) * 0.02;
      blendInto(targetPose, envPulse(u, 0.25, 0.82));
      out.expression = 'sad';
      return out;
    }
    case 'laugh': {
      const targetPose = poseLib.getPose('laugh');
      targetPose.pelvisDrop += Math.abs(Math.sin(u * Math.PI * 6)) * 0.012;
      blendInto(targetPose, envPulse(u, 0.2, 0.84));
      out.expression = 'happy';
      return out;
    }
    case 'smile': {
      const env = envPulse(u, 0.22, 0.82);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.lean = basePose.lean - 0.03;
      targetPose.armF = { x: 0.16, y: 0.1 };
      blendInto(targetPose, env);
      out.expression = 'happy';
      return out;
    }
    case 'frown': {
      const env = envPulse(u, 0.25, 0.82);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.lean = basePose.lean + 0.08;
      targetPose.headTilt = basePose.headTilt + 0.12;
      blendInto(targetPose, env);
      out.expression = 'sad';
      return out;
    }
    case 'grieve': {
      const env = envPulse(u, 0.28, 0.86);
      const targetPose = poseLib.getPose('cry');
      targetPose.headTilt += 0.12 * env;
      targetPose.pelvisDrop += 0.04 * env;
      targetPose.lean += 0.08 * env;
      blendInto(targetPose, env);
      out.expression = 'grief';
      return out;
    }
    case 'sigh': {
      const env = envPulse(u, 0.3, 0.8);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.lean = basePose.lean + 0.06 * env;
      targetPose.headTilt = basePose.headTilt + 0.14 * env;
      targetPose.armF = { x: 0.08, y: -0.26 };
      blendInto(targetPose, env);
      out.expression = 'sad';
      return out;
    }
    case 'cheer': {
      const env = envPulse(u, 0.16, 0.86);
      const targetPose = poseLib.getPose('celebrate');
      out.handFShape = 'open'; out.handBShape = 'open';
      targetPose.pelvisDrop += Math.abs(Math.sin(u * Math.PI * 5)) * 0.065;
      targetPose.armF.y += Math.abs(Math.sin(u * Math.PI * 5)) * 0.055;
      targetPose.armB.y += Math.abs(Math.sin(u * Math.PI * 5)) * 0.055;
      blendInto(targetPose, env);
      out.expression = 'excited';
      return out;
    }
    case 'clap': {
      const env = envPulse(u, 0.16, 0.86);
      const times = params.times || 3;
      const targetPose = poseLib.clonePose(basePose);
      const swing = Math.sin(u * Math.PI * 2 * times);
      targetPose.armF = { x: 0.2, y: 0.06 + swing * 0.03 };
      targetPose.armB = { x: 0.15, y: 0.06 - swing * 0.03 };
      targetPose.lean = basePose.lean - 0.02;
      blendInto(targetPose, env);
      out.expression = 'happy';
      return out;
    }
    case 'tremble': {
      const env = envPulse(u, 0.16, 0.88);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.armF = { x: 0.09, y: 0.05 };
      targetPose.armB = { x: 0.07, y: 0.04 };
      targetPose.pelvisDrop = basePose.pelvisDrop + 0.02;
      targetPose.lean = basePose.lean + Math.sin(u * Math.PI * 20) * 0.012 * env;
      blendInto(targetPose, env);
      out.expression = 'scared';
      return out;
    }
    case 'pace': {
      const distance = params.distance || 120;
      const dir = params.direction === -1 ? -1 : 1;
      const seq = [distance, -distance, distance];
      const idx = Math.min(seq.length - 1, Math.floor(u * 3));
      const phase = (u * 3) % 1;
      out.pose = gait.gaitPose({ progress: phase, distance: Math.abs(seq[idx]), height: H, mode: 'walk', basePose });
      out.motion = { mode: 'walk', distance: Math.abs(seq[idx]), progress: phase, moving: true };
      out.expression = 'thinking';
      return out;
    }
    case 'kneel': {
      const env = envPulse(u, 0.28, 0.84);
      const targetPose = poseLib.getPose('crouch');
      targetPose.pelvisDrop += 0.12 * env;
      targetPose.lean = basePose.lean + 0.06 * env;
      blendInto(targetPose, env);
      out.expression = 'determined';
      return out;
    }
    case 'bow': {
      const env = envPulse(u, 0.25, 0.82);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.lean = basePose.lean + 0.28 * env;
      targetPose.headTilt = basePose.headTilt + 0.22 * env;
      targetPose.armF = { x: 0.1, y: -0.05 };
      blendInto(targetPose, env);
      out.expression = 'grateful';
      return out;
    }
    case 'stretch':
    case 'yawn': {
      const env = envPulse(u, 0.22, 0.82);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.armF = { x: 0.16, y: -0.18 };
      targetPose.armB = { x: -0.14, y: -0.18 };
      targetPose.lean = basePose.lean - 0.04;
      targetPose.headTilt = basePose.headTilt - 0.05;
      blendInto(targetPose, env);
      out.expression = a === 'yawn' ? 'sleepy' : 'relieved';
      return out;
    }
    case 'dance': {
      const env = envPulse(u, 0.15, 0.88);
      const targetPose = poseLib.clonePose(basePose);
      const beat = Math.sin(u * Math.PI * 8);
      targetPose.pelvisDrop += Math.abs(beat) * 0.03;
      targetPose.lean = basePose.lean + Math.sin(u * Math.PI * 4) * 0.09;
      targetPose.armF = { x: 0.2 + Math.sin(u * Math.PI * 8) * 0.05, y: -0.06 + beat * 0.06 };
      targetPose.armB = { x: -0.18, y: -0.04 - beat * 0.06 };
      targetPose.footF = { x: 0.09, y: Math.max(0, beat) * 0.03 };
      targetPose.footB = { x: -0.09, y: Math.max(0, -beat) * 0.03 };
      blendInto(targetPose, env);
      out.expression = 'excited';
      return out;
    }
    case 'kick': {
      const env = envPulse(u, 0.2, 0.78);
      const targetPose = poseLib.clonePose(basePose);
      const k = Math.sin(Math.PI * util.clamp01((u - 0.2) / 0.5));
      targetPose.footF = { x: 0.08 + k * 0.2, y: 0.04 + k * 0.22 };
      targetPose.lean = basePose.lean - 0.08 * k;
      targetPose.armF = { x: 0.16, y: 0.08 };
      blendInto(targetPose, env);
      out.expression = 'determined';
      return out;
    }
    case 'read': {
      const env = envPulse(u, 0.24, 0.84);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.armF = { x: 0.17, y: 0.02 };
      targetPose.armB = { x: 0.15, y: 0.0 };
      targetPose.headTilt = basePose.headTilt + 0.16;
      targetPose.lean = basePose.lean + 0.05;
      blendInto(targetPose, env);
      out.expression = 'focused';
      return out;
    }
    case 'eat':
    case 'drink': {
      const env = envPulse(u, 0.22, 0.84);
      const targetPose = poseLib.clonePose(basePose);
      const lift = Math.sin(Math.PI * util.clamp01((u - 0.15) / 0.55));
      targetPose.armF = { x: 0.14 + lift * 0.04, y: -0.02 - lift * 0.14 };
      targetPose.headTilt = basePose.headTilt + lift * 0.08;
      blendInto(targetPose, env);
      out.expression = 'happy';
      return out;
    }
    case 'listen':
    case 'whisper': {
      const env = envPulse(u, 0.24, 0.84);
      const targetPose = poseLib.clonePose(basePose);
      if (a === 'listen') {
        // attentive head over + small acknowledging nod part-way through
        const nod = Math.sin(u * Math.PI * 3) * 0.05 * (u > 0.4 ? 1 : 0.3);
        targetPose.headTilt = basePose.headTilt + 0.12 + nod;
        targetPose.armF = { x: 0.14, y: -0.12 };
        if (target) {
          const delta = (target.x - (state.x + facing * H * 0.02)) * facing;
          targetPose.headTilt = util.clamp(delta / (H * 1.1), -0.28, 0.28) + nod;
        }
      } else {
        targetPose.lean = basePose.lean + 0.1;
        targetPose.armF = { x: 0.16, y: -0.06 };
      }
      blendInto(targetPose, env);
      out.expression = a === 'listen' ? 'curious' : 'calm';
      return out;
    }
    case 'give':
    case 'take': {
      const env = envPulse(u, 0.22, 0.84);
      const tgt = target || { x: state.x + facing * H * 0.32, y: state.y - H * 0.55 };
      const targetPose = poseLib.poseReachToward(state, basePose, tgt, {});
      blendInto(targetPose, env);
      out.expression = 'happy';
      return out;
    }
    case 'search': {
      const env = envPulse(u, 0.22, 0.84);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.armF = { x: 0.16, y: -0.15 };
      targetPose.headTilt = basePose.headTilt + Math.sin(u * Math.PI * 4) * 0.12;
      blendInto(targetPose, env);
      out.expression = 'curious';
      return out;
    }
    case 'sleep': {
      const env = util.ease('easeInOutCubic', util.clamp01(u / 0.4));
      blendInto(poseLib.getPose('sit'), env);
      out.expression = 'sleepy';
      return out;
    }
    case 'wake': {
      const env = envPulse(u, 0.2, 0.8);
      const targetPose = poseLib.clonePose(basePose);
      targetPose.armF = { x: 0.16, y: -0.14 };
      targetPose.headTilt = basePose.headTilt - 0.05;
      blendInto(targetPose, env);
      out.expression = 'surprised';
      return out;
    }
    default:
      out.pose = basePose;
      return out;
  }
}

function evaluateActor(actor, t, options) {
  const opts = options || {};
  const st = startState(actor);
  const actions = sortedActions(actor);
  let active = null;
  let basePoseName = st.basePose;
  let baseExpr = st.baseExpr;

  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    if (t < a.at) break;
    const dur = Math.max(0.001, a.dur || 1);
    const u = (t - a.at) / dur;
    if (u < 1) {
      active = { action: a, u: u, index: i };
      break;
    }
    const params = a.params || {};
    switch (a.action) {
      case 'enter':
        st.x = params.x === undefined ? st.x : params.x;
        if (params.y !== undefined) st.y = params.y;
        st.visible = true;
        break;
      case 'exit':
        st.visible = false;
        break;
      case 'walkTo':
      case 'runTo':
      case 'sneakTo': {
        const fromX = params.fromX !== undefined ? params.fromX : st.x;
        const toX = params.x === undefined ? st.x : params.x;
        if (!params.keepFacing) st.facing = toX >= fromX ? 1 : -1;
        st.x = toX;
        if (params.y !== undefined) st.y = params.y;
        break;
      }
      case 'stepBack': {
        const dx = params.dx === undefined ? -0.22 * st.height * st.facing : params.dx;
        const fromX = params.fromX !== undefined ? params.fromX : st.x;
        st.x = fromX + dx;
        break;
      }
      case 'turn':
        st.facing = -(params.fromFacing || st.facing);
        break;
      case 'jump':
        st.x = params.x === undefined ? st.x : params.x;
        if (params.toY !== undefined) st.y = params.toY;
        break;
      case 'fall':
        if (params.x !== undefined) st.x = params.x;
        if (params.toY !== undefined) st.y = params.toY;
        break;
      case 'sit':
        basePoseName = 'sit';
        if (params.y !== undefined) st.y = params.y;
        break;
      case 'stand':
        basePoseName = 'stand';
        break;
      default:
        break;
    }
  }

  const basePose = poseLib.evaluatePose(basePoseName, t, { seed: (actor.seed || 0) + st.x * 0.001 });
  let finalPose = basePose;
  let expression = baseExpr || basePose.expression || 'neutral';
  let x = st.x;
  let y = st.y;
  let motion = null;
  let rotate = 0;
  let handTarget = null;
  let handFShape = st.handFShape;
  let handBShape = st.handBShape;
  let gazeX = 0;
  let gazeY = 0;
  let groundY = st.y;
  let airborne = 0;

  if (active) {
    const params = active.action.params || {};
    const preState = Object.assign({}, st, { x: params.fromX !== undefined ? params.fromX : st.x, y: params.fromY !== undefined ? params.fromY : st.y });
    // For actions that don't pre-record fromX, state.x is start position.
    const res = actionPose(active, preState, basePose, t);
    finalPose = res.pose || basePose;
    expression = res.expression || expression;
    if (res.x !== null && res.x !== undefined) x = res.x;
    if (res.y !== null && res.y !== undefined) y = res.y;
    if (res.facing !== undefined) st.facing = res.facing;
    if (res.visible !== undefined) st.visible = res.visible;
    motion = res.motion || null;
    rotate = res.rotate || 0;
    handTarget = res.handTarget || null;
    if (res.handFShape) handFShape = res.handFShape;
    if (res.handBShape) handBShape = res.handBShape;
    if (res.gazeX !== null && res.gazeX !== undefined) gazeX = res.gazeX;
    if (res.gazeY !== null && res.gazeY !== undefined) gazeY = res.gazeY;
    if (res.groundY !== null && res.groundY !== undefined) groundY = res.groundY;
    if (res.airborne !== null && res.airborne !== undefined) airborne = res.airborne;
    if (res.visible === true && active.action.action === 'enter') groundY = y;
    if (active.action.action === 'enter' && params.x === undefined) x = res.x;
  }

  if (!active) {
    // completed turn handled; if currently idle, report facing from st
  }

  if (!active) groundY = y;
  const stateOut = {
    id: actor.id, castId: st.castId, cast: st.cast, name: st.name, bodyType: st.bodyType, outfitId: st.outfitId, profession: st.profession, packId: st.packId, stoop: st.stoop, x, y, facing: st.facing, height: st.height,
    pose: finalPose, poseName: active ? active.action.action : basePoseName,
    expression, visible: st.visible, accessories: st.accessories, z: st.z,
    moving: Boolean(motion && motion.moving), motion, rotate, handTarget, color: st.color,
    variant: st.variant, activeAction: active ? active.action : null, seed: actor.seed || 0, sceneTime: t,
    handFShape, handBShape, gazeX, gazeY, groundY, airborne, handStyle: st.handStyle || canon.DEFAULT_HAND_STYLE
  };
  stateOut.solved = opts.noSolve ? null : skeleton.solveSkeleton(stateOut);
  return stateOut;
}

module.exports = { evaluateActor, startState, sortedActions };
