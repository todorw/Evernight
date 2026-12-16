/**
 * The knight: third-person action controller and orbit camera.
 * Facing convention everywhere: yaw 0 looks down -Z, forward = (-sin yaw, -cos yaw).
 */
import * as THREE from 'three';
import type { GameContext, PlayerAPI } from '../core/contracts';
import { angleDelta, clamp, damp } from '../core/rng';
import type { ActorImpl } from './actor';
import { LOCO_SPEED, STRIKE_AT } from './clips';
import { disposeObject, shieldFromId, toObject, weaponFromId } from './weapons';

const RUN = 5.6;
const SPRINT = 8.2;
const BLOCK_WALK = 2.2;
const GRAVITY = 24;
const JUMP_V = 8.2;
const EYE = 1.55;
const MOUSE = 0.0024;

type ActionKind = 'attack' | 'heavy' | 'cast' | 'roll' | 'stagger';
interface Action {
  kind: ActionKind;
  t: number;
  dur: number;
  fireAt: number;
  fired: boolean;
  dirX: number;
  dirZ: number;
}

export function createPlayer(ctx: GameContext, model: ActorImpl): PlayerAPI {
  const position = model.root.position;
  const velocity = new THREE.Vector3();
  const cam = ctx.camera;
  ctx.scene.add(model.root);

  let action: Action | null = null;
  let combo = 0;
  let comboTimer = 0;
  let queued: 'attack' | 'heavy' | null = null;
  let dead = false;
  let iframes = 0;
  let stepPhase = 0;
  let airTime = 0;
  let camDist = 5.6;
  let camDistNow = 5.6;
  let fovKick = 0;
  let titleAngle = 0;
  let weaponObj: THREE.Object3D | null = null;
  let shieldObj: THREE.Object3D | null = null;
  const focus = new THREE.Vector3();
  let hasFocus = false;
  const camPos = new THREE.Vector3();
  const pivot = new THREE.Vector3();
  const look = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const baseFov = cam.fov;
  let camInit = false;

  const start = ctx.world.poi('start');
  if (start) {
    position.copy(start.position);
    model.root.rotation.y = start.yaw;
  } else {
    position.set(0, ctx.world.heightAt(0, 156), 156);
  }

  const api: PlayerAPI = {
    model,
    position,
    velocity,
    yaw: model.root.rotation.y,
    cameraYaw: model.root.rotation.y,
    cameraPitch: 0.22,
    grounded: true,
    invulnerable: false,
    blocking: false,
    busy: false,
    lockTargetId: null,
    teleport(x, z, yaw) {
      position.set(x, ctx.world.heightAt(x, z), z);
      velocity.set(0, 0, 0);
      if (yaw !== undefined) {
        api.yaw = yaw;
        api.cameraYaw = yaw;
        model.root.rotation.y = yaw;
      }
      api.grounded = true;
      camInit = false;
    },
    stagger(fromDir, strength = 1) {
      if (dead) return;
      const d = fromDir ? tmp.copy(fromDir).setY(0) : tmp.set(Math.sin(api.yaw), 0, Math.cos(api.yaw));
      if (d.lengthSq() < 1e-6) d.set(Math.sin(api.yaw), 0, Math.cos(api.yaw));
      d.normalize();
      const dur = model.duration('hit');
      action = { kind: 'stagger', t: 0, dur, fireAt: 2, fired: true, dirX: d.x, dirZ: d.z };
      velocity.x = d.x * 4.5 * strength;
      velocity.z = d.z * 4.5 * strength;
      queued = null;
      api.blocking = false;
      model.play('hit', { force: true });
    },
    kill() {
      if (dead) return;
      dead = true;
      action = null;
      queued = null;
      api.blocking = false;
      api.lockTargetId = null;
      velocity.set(0, 0, 0);
      model.play('die', { force: true });
    },
    revive() {
      dead = false;
      action = null;
      iframes = 1.5;
      model.setOpacity(1);
      model.play('idle', { force: true });
    },
    setEquipmentVisual(weaponId, offhandId, armorId) {
      if (weaponObj) disposeObject(weaponObj);
      if (shieldObj) disposeObject(shieldObj);
      weaponObj = weaponId ? toObject(ctx.art, weaponFromId(weaponId), weaponId) : null;
      shieldObj = offhandId ? toObject(ctx.art, shieldFromId(offhandId), offhandId) : null;
      model.attach('handR', weaponObj);
      model.attach('handL', shieldObj);
      const a = (armorId ?? '').toLowerCase();
      const plate = a.includes('shadow') || a.includes('dark') ? 0x6a70a8 : a.includes('gold') || a.includes('holy') || a.includes('king') ? 0xf0d890 : a.includes('leather') || a.includes('padded') ? 0xa89878 : a.includes('robe') ? 0xa8a0d8 : 0xc6cee6;
      model.tint('plate', plate);
    },
    setFocus(target) {
      hasFocus = !!target;
      if (target) focus.copy(target);
    },
    update(dt) {
      update(dt);
    },
  };

  const fwdX = (yaw: number): number => -Math.sin(yaw);
  const fwdZ = (yaw: number): number => -Math.cos(yaw);

  function lockTarget(): { position: THREE.Vector3; height: number } | null {
    if (api.lockTargetId === null) return null;
    const e = ctx.game?.entityById(api.lockTargetId);
    if (!e || !e.alive || e.position.distanceTo(position) > 34) {
      api.lockTargetId = null;
      return null;
    }
    return { position: e.position, height: e.model.height };
  }

  function begin(kind: ActionKind, anim: 'attack' | 'attack2' | 'heavy' | 'cast' | 'roll', speed: number, fireFrac: number, dx: number, dz: number): void {
    const dur = model.duration(anim) / speed;
    action = { kind, t: 0, dur, fireAt: dur * fireFrac, fired: false, dirX: dx, dirZ: dz };
    model.play(anim, { force: true, speed });
  }

  function aimDir(mx: number, mz: number): [number, number] {
    const t = lockTarget();
    if (t) {
      const dx = t.position.x - position.x;
      const dz = t.position.z - position.z;
      const l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    }
    if (mx !== 0 || mz !== 0) return [mx, mz];
    return [fwdX(api.yaw), fwdZ(api.yaw)];
  }

  function tryAttack(heavy: boolean, mx: number, mz: number): void {
    if (!ctx.game.requestAction(heavy ? 'heavy' : 'attack')) return;
    const [dx, dz] = aimDir(mx, mz);
    api.yaw = Math.atan2(-dx, -dz);
    if (heavy) {
      combo = 0;
      begin('heavy', 'heavy', 1.05, STRIKE_AT.heavy, dx, dz);
      ctx.audio.play('swingHeavy', { pos: position });
    } else {
      combo = comboTimer > 0 ? (combo + 1) % 3 : 0;
      begin('attack', combo === 1 ? 'attack2' : 'attack', combo === 2 ? 1.15 : 1.3, STRIKE_AT.attack, dx, dz);
      ctx.audio.play('swing', { pos: position });
    }
    velocity.x = dx * 3.2;
    velocity.z = dz * 3.2;
  }

  function control(dt: number): void {
    const input = ctx.input;
    const game = ctx.game;
    const axis = input.moveAxis();
    const cy = api.cameraYaw;
    // camera-relative move direction
    let mx = fwdX(cy) * axis.y + Math.cos(cy) * axis.x;
    let mz = fwdZ(cy) * axis.y - Math.sin(cy) * axis.x;
    const ml = Math.hypot(mx, mz);
    if (ml > 1e-4) {
      mx /= ml;
      mz /= ml;
    }
    const moving = ml > 0.1;

    if (input.keyPressed('Tab') || input.mousePressed(1)) {
      if (api.lockTargetId !== null) api.lockTargetId = null;
      else {
        tmp.set(fwdX(cy), 0, fwdZ(cy));
        const t = game.findTarget(position, tmp, 26);
        api.lockTargetId = t ? t.id : null;
      }
    }

    comboTimer = Math.max(0, comboTimer - dt);
    if (input.mousePressed(0)) queued = 'attack';
    if (input.keyPressed('KeyF')) queued = 'heavy';

    if (action) {
      action.t += dt;
      if (!action.fired && action.t >= action.fireAt) {
        action.fired = true;
        if (action.kind === 'attack' || action.kind === 'heavy') {
          tmp.set(position.x, position.y + 1.1, position.z);
          tmp2.set(action.dirX, 0, action.dirZ);
          ctx.events.emit('player:swing', { origin: tmp.clone(), dir: tmp2.clone(), heavy: action.kind === 'heavy', combo });
          tmp.x += action.dirX * 1.1;
          tmp.z += action.dirZ * 1.1;
          ctx.art.fx.slash(tmp, api.yaw, action.kind === 'heavy' ? 0xffe0a0 : 0xdfe8ff, action.kind === 'heavy' ? 1.35 : 1);
        } else if (action.kind === 'cast') {
          model.slotWorld('handL', tmp);
          const t = lockTarget();
          if (t) tmp2.set(t.position.x - tmp.x, t.position.y + t.height * 0.55 - tmp.y, t.position.z - tmp.z).normalize();
          else tmp2.set(fwdX(cy) * Math.cos(api.cameraPitch * 0.4), -Math.sin(api.cameraPitch * 0.4) + 0.06, fwdZ(cy) * Math.cos(api.cameraPitch * 0.4)).normalize();
          ctx.events.emit('player:cast', { origin: tmp.clone(), dir: tmp2.clone(), targetId: api.lockTargetId });
        }
      }
      // attacks can be chained once the blow has landed
      const chainable = (action.kind === 'attack' || action.kind === 'heavy') && action.fired && action.t > action.dur * 0.62;
      if (action.t >= action.dur || (chainable && queued)) {
        if (action.kind === 'attack') comboTimer = 0.55;
        action = null;
      }
    }
    if (action?.kind === 'roll') {
      const k = 1 - action.t / action.dur;
      velocity.x = action.dirX * (4 + 8 * k);
      velocity.z = action.dirZ * (4 + 8 * k);
    }

    api.blocking = false;
    if (!action) {
      if ((input.keyPressed('ControlLeft') || input.keyPressed('AltLeft')) && api.grounded && game.requestAction('roll')) {
        const dx = moving ? mx : fwdX(api.yaw);
        const dz = moving ? mz : fwdZ(api.yaw);
        api.yaw = Math.atan2(-dx, -dz);
        begin('roll', 'roll', 1.15, 2, dx, dz);
        iframes = Math.max(iframes, 0.42);
        queued = null;
        ctx.events.emit('player:rolled', {});
      } else if (queued) {
        const heavy = queued === 'heavy';
        queued = null;
        tryAttack(heavy, moving ? mx : 0, moving ? mz : 0);
      } else if (input.keyPressed('KeyR') && game.requestAction('cast')) {
        const [dx, dz] = lockTarget() ? aimDir(0, 0) : [fwdX(cy), fwdZ(cy)];
        api.yaw = Math.atan2(-dx, -dz);
        begin('cast', 'cast', 1.25, STRIKE_AT.cast, dx, dz);
      } else if (input.mouse(2) && game.requestAction('block')) {
        api.blocking = true;
      }
    } else if (action.t > 0.3) {
      // inputs pressed early in an action are forgotten unless they chain
      if (action.kind !== 'attack' && action.kind !== 'heavy') queued = null;
    }

    // ── locomotion ──
    if (!action) {
      let speed = 0;
      if (moving) {
        const sprint = !api.blocking && input.key('ShiftLeft') && api.grounded && game.requestAction('sprint');
        speed = api.blocking ? BLOCK_WALK : sprint ? SPRINT : RUN;
        fovKick += ((sprint ? 1 : 0) - fovKick) * damp(5, dt);
      } else {
        fovKick += (0 - fovKick) * damp(5, dt);
      }
      const k = damp(api.grounded ? 13 : 3, dt);
      velocity.x += (mx * speed - velocity.x) * k;
      velocity.z += (mz * speed - velocity.z) * k;
      const t = lockTarget();
      if (t) {
        api.yaw += angleDelta(api.yaw, Math.atan2(-(t.position.x - position.x), -(t.position.z - position.z))) * damp(14, dt);
      } else if (moving) {
        api.yaw += angleDelta(api.yaw, Math.atan2(-mx, -mz)) * damp(12, dt);
      }
      if (input.keyPressed('Space') && api.grounded && game.requestAction('jump')) {
        velocity.y = JUMP_V;
        api.grounded = false;
        ctx.events.emit('player:jumped', {});
      }
    } else if (action.kind !== 'roll') {
      const k = damp(action.kind === 'stagger' ? 5 : 9, dt);
      velocity.x -= velocity.x * k;
      velocity.z -= velocity.z * k;
    }
  }

  function physics(dt: number): void {
    const world = ctx.world;
    const nx = position.x + velocity.x * dt;
    const nz = position.z + velocity.z * dt;
    const hereOk = world.isWalkable(position.x, position.z);
    if (!hereOk || world.isWalkable(nx, nz)) {
      position.x = nx;
      position.z = nz;
    } else if (world.isWalkable(nx, position.z)) {
      position.x = nx;
      velocity.z = 0;
    } else if (world.isWalkable(position.x, nz)) {
      position.z = nz;
      velocity.x = 0;
    } else {
      velocity.x = 0;
      velocity.z = 0;
    }
    world.resolveCollision(position, model.radius);
    const half = world.size / 2 - 24;
    position.x = clamp(position.x, -half, half);
    position.z = clamp(position.z, -half, half);

    const ground = world.heightAt(position.x, position.z);
    if (api.grounded) {
      // stick to gentle slopes, fall off ledges
      if (position.y - ground > 0.6) {
        api.grounded = false;
        velocity.y = 0;
      } else {
        position.y = ground;
        velocity.y = 0;
      }
    }
    if (!api.grounded) {
      airTime += dt;
      velocity.y -= GRAVITY * dt;
      position.y += velocity.y * dt;
      if (position.y <= ground) {
        position.y = ground;
        api.grounded = true;
        if (airTime > 0.25) ctx.events.emit('player:landed', { speed: -velocity.y });
        velocity.y = 0;
        airTime = 0;
      }
    }
    model.shadowDrop = Math.max(0, position.y - ground);
  }

  function animate(dt: number): void {
    model.root.rotation.y = api.yaw;
    if (!action && !dead) {
      const sp = Math.hypot(velocity.x, velocity.z);
      if (!api.grounded && airTime > 0.12) model.play('fly');
      else if (api.blocking) model.play('block');
      else if (sp > 3.2) model.play('run', { speed: sp / LOCO_SPEED.run });
      else if (sp > 0.35) model.play('walk', { speed: Math.max(0.7, sp / LOCO_SPEED.walk) });
      else model.play('idle');
      if (api.grounded && sp > 0.8) {
        stepPhase += (sp / (sp > 3.2 ? 2.1 : 1.2)) * dt;
        if (stepPhase >= 1) {
          stepPhase -= 1;
          ctx.events.emit('player:step', { running: sp > 3.2 });
        }
      }
    }
    model.update(dt);
  }

  function camera(dt: number): void {
    const input = ctx.input;
    const world = ctx.world;
    if (ctx.mode === 'title') {
      titleAngle += dt * 0.05;
      const c = world.poi('start')?.position ?? position;
      const r = 30;
      camPos.set(c.x + Math.sin(titleAngle) * r, 0, c.z + Math.cos(titleAngle) * r);
      camPos.y = Math.max(world.heightAt(camPos.x, camPos.z) + 3.5, c.y + 7);
      cam.position.copy(camPos);
      cam.lookAt(c.x, c.y + 6, c.z);
      camInit = false;
      return;
    }

    if (ctx.mode === 'playing' && input.locked) {
      api.cameraYaw -= input.mouseDX * MOUSE;
      api.cameraPitch = clamp(api.cameraPitch + input.mouseDY * MOUSE, -0.75, 1.25);
      camDist = clamp(camDist + input.wheel * 0.6, 3, 9);
    }
    const t = lockTarget();
    if (t && ctx.mode === 'playing') {
      const want = Math.atan2(-(t.position.x - position.x), -(t.position.z - position.z));
      api.cameraYaw += angleDelta(api.cameraYaw, want) * damp(6, dt);
    }

    pivot.set(position.x, position.y + EYE, position.z);
    let yaw = api.cameraYaw;
    let pitch = api.cameraPitch;
    let dist = camDist;
    look.copy(pivot);
    if (hasFocus) {
      // dialog two-shot: look past the knight's shoulder at whoever is speaking
      yaw = Math.atan2(-(focus.x - position.x), -(focus.z - position.z)) + 0.5;
      pitch = 0.12;
      dist = 4.2;
      look.lerp(focus, 0.55);
    }
    const cp = Math.cos(pitch);
    tmp.set(pivot.x - fwdX(yaw) * dist * cp + Math.cos(yaw) * 0.55, pivot.y + Math.sin(pitch) * dist + 0.25, pivot.z - fwdZ(yaw) * dist * cp - Math.sin(yaw) * 0.55);

    // pull in when something is in the way
    let want = dist;
    if (world.lineBlocked(pivot, tmp)) {
      for (let f = 0.85; f >= 0.25; f -= 0.15) {
        tmp2.lerpVectors(pivot, tmp, f);
        if (!world.lineBlocked(pivot, tmp2)) {
          want = dist * f;
          break;
        }
        want = dist * 0.25;
      }
    }
    camDistNow += (want - camDistNow) * damp(want < camDistNow ? 18 : 4, dt);
    const d = camDistNow;
    tmp.set(pivot.x - fwdX(yaw) * d * cp + Math.cos(yaw) * 0.55, pivot.y + Math.sin(pitch) * d + 0.25, pivot.z - fwdZ(yaw) * d * cp - Math.sin(yaw) * 0.55);
    const floor = world.heightAt(tmp.x, tmp.z) + 0.45;
    if (tmp.y < floor) tmp.y = floor;

    if (!camInit) {
      camPos.copy(tmp);
      camInit = true;
    } else {
      camPos.lerp(tmp, damp(hasFocus ? 4 : 22, dt));
    }
    cam.position.copy(camPos);
    look.y += 0.2 - Math.sin(pitch) * 0.6;
    cam.lookAt(look);
    const fov = baseFov + fovKick * 7;
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }

  function update(dt: number): void {
    iframes = Math.max(0, iframes - dt);
    const playing = ctx.mode === 'playing';
    if (playing && !dead && !hasFocus && ctx.input.gameplayActive) {
      control(dt);
    } else {
      // no control: bleed off speed, finish whatever was happening
      if (action) {
        action.t += dt;
        if (action.t >= action.dur) action = null;
      }
      api.blocking = false;
      const k = damp(10, dt);
      velocity.x -= velocity.x * k;
      velocity.z -= velocity.z * k;
      fovKick += (0 - fovKick) * damp(5, dt);
    }
    if (ctx.mode !== 'title') physics(dt);
    api.busy = action !== null || dead;
    api.invulnerable = iframes > 0 || dead;
    animate(dt);
    camera(dt);
  }

  return api;
}
