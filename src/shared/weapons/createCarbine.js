import * as THREE from 'three';
import {
  WEAPONS, RANGE, KNIFE_REACH, KNIFE_ATTACKS, VIEWMODEL_FOV,
  RIFLE_MUZZLE_Z, RIFLE_ROLL, PISTOL_MUZZLE_Z, RIFLE_VIEW, PISTOL_VIEW,
} from './constants.js';
import {
  aim, gunMuzzle, flightDir,
  chipGeo, holeGeo, slashGeo, flameGeo, tracerGeo,
  _origin, _aim, _dir, _muzzleLocal, aimQuat,
} from './resources.js';
import { KNIFE_IDLE, KNIFE_SLASH, KNIFE_STAB, sampleKnife } from './knifeMotion.js';
import { createHudDom, drawWeaponIcon } from './hud.js';
import { createTone } from './audio.js';
import { createGunEffects } from './effects.js';
import { createWeaponViews } from './viewmodels.js';
import { traceWorldShot, WALL_OPTIONS } from '../shotResult.js';

// 第一人称武器：1 步枪连发，2 手枪单点，3 匕首刺击。
// 命中结算只走一条路：传了 onShot 就由它结算（战斗模块），没传就直接查地图。
// 两种模式都从相机位置发射，枪口只做视觉。

// 这些几何来自 resources.js 的模块级缓存，多个实例共用，退出时不释放。
const SHARED_GEOS = new Set([chipGeo, holeGeo, slashGeo, flameGeo, tracerGeo]);

export function createCarbine({
  scene,
  camera,
  domElement,
  isFirstPerson,
  traceWorld,
  hudRoot = document.body,
  getSound = () => true,
  onShot = null,
}) {
  const ammo = { rifle: WEAPONS.rifle.mag, pistol: WEAPONS.pistol.mag };
  const reserve = { rifle: WEAPONS.rifle.reserve, pistol: WEAPONS.pistol.reserve };
  let weapon = 'rifle';
  let gap = 0;
  let reloading = false;
  let reloadLeft = 0;
  let reloadDuration = 1;
  let recoil = 0;
  let burstFrames = 0;
  let holding = false;
  let dryPlayed = false;
  let swing = 0;
  let knifeAttack = 'slash';
  let knifeStruck = false;
  let knifePose = KNIFE_IDLE;
  let viewKick = 0;
  let triggerPull = 0;
  let shotSpread = 0;
  let equip = 1;
  let bob = 0;
  let motion = { moving: false, running: false, airborne: false };
  let vitals = { hp: 100, armor: 100, kills: 0 };
  let tankFlash = 0;
  let disposed = false;
  const effects = [];
  const missEnd = new THREE.Vector3();

  const viewScene = new THREE.Scene();
  viewScene.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7560, 1.05));
  const viewKey = new THREE.DirectionalLight(0xfff3e2, 1.45);
  viewKey.position.set(0.35, 1.2, 2.4);
  viewScene.add(viewKey);
  const viewFill = new THREE.DirectionalLight(0xd5e2ff, 0.38);
  viewFill.position.set(-1.4, 0.3, 0.4);
  viewScene.add(viewFill);
  const viewCamera = new THREE.PerspectiveCamera(VIEWMODEL_FOV, 1, 0.02, 6);

  const viewmodel = new THREE.Group();
  const {
    rifleView, pistolView, knifeView, rifleBolt, rifleTrigger, rifleMag, rifleMuzzle,
    rifleRight, rifleLeft, pistolSlide, pistolTrigger, pistolMag, pistolMuzzle,
    pistolHand, pistolSupport, knifeHand, knifeArm, knifeOff, flashLight,
  } = createWeaponViews({ scene });
  viewmodel.add(rifleView, pistolView, knifeView);
  viewScene.add(viewmodel);
  viewScene.add(knifeOff);

  const {
    hud, icon, bar, fill, readout, magEl, sepEl, reserveEl, killLine, vitalsEl, hpRow, armorRow,
  } = createHudDom(hudRoot);

  let drawn = '';

  function paintVitals() {
    hpRow.num.textContent = String(Math.round(vitals.hp));
    hpRow.meter.style.width = `${Math.max(0, Math.min(100, vitals.hp))}%`;
    hpRow.meter.style.background = vitals.hp <= 30 ? '#ff6b5a' : '#7CFF6B';
    armorRow.num.textContent = String(Math.round(vitals.armor));
    armorRow.meter.style.width = `${Math.max(0, Math.min(100, vitals.armor))}%`;
    armorRow.meter.style.opacity = vitals.armor > 0 ? '1' : '0.35';
    if (killLine) killLine.textContent = vitals.kills > 0 ? `击杀 ${vitals.kills}` : '';
  }

  function setVitals(next) {
    if (!next) return;
    const hp = Number(next.hp);
    const armor = Number(next.armor);
    const kills = Number(next.kills);
    if (Number.isFinite(hp)) {
      if (hp < vitals.hp) tankFlash = 1;
      vitals.hp = hp;
    }
    if (Number.isFinite(armor)) vitals.armor = armor;
    if (Number.isFinite(kills)) vitals.kills = kills;
    paintVitals();
  }

  function refillAmmo() {
    for (const key of Object.keys(WEAPONS)) {
      if (key === 'knife') continue;
      ammo[key] = WEAPONS[key].mag;
      reserve[key] = WEAPONS[key].reserve;
    }
    reloading = false;
    gap = 0;
    paint();
  }

  const tone = createTone(getSound);

  function spec() {
    return WEAPONS[weapon];
  }

  function paint() {
    const active = isFirstPerson();
    hud.style.display = active ? 'flex' : 'none';
    vitalsEl.style.display = active ? 'flex' : 'none';
    if (!active) return;
    if (drawn !== weapon) {
      drawWeaponIcon(icon, weapon);
      drawn = weapon;
    }
    if (weapon === 'knife') {
      readout.style.display = 'none';
      bar.style.display = 'none';
      return;
    }
    readout.style.display = 'flex';
    magEl.textContent = String(ammo[weapon]);
    reserveEl.textContent = String(reserve[weapon]);
    magEl.style.color = ammo[weapon] === 0 && !reloading ? '#ffb4a8' : '#fff';
    if (reloading && reloadDuration > 0) {
      bar.style.display = 'block';
      const progress = 1 - reloadLeft / reloadDuration;
      fill.style.width = `${Math.min(100, Math.max(0, progress * 100))}%`;
    } else {
      bar.style.display = 'none';
    }
  }

  const {
    spawnViewFlame, spawnTracer, spawnHole, spawnSlash, spawnHitSpark,
  } = createGunEffects({ scene, camera, effects });

  function spawnShot(mark, scale, end, impacted, normal) {
    const item = spec();
    spawnViewFlame(mark, scale);
    flashLight.position.copy(gunMuzzle);
    flashLight.intensity = 24;
    burstFrames = 2;
    spawnTracer(gunMuzzle, flightDir, end);
    if (impacted) spawnHole(end, normal);
    recoil = item.recoil;
    viewKick = weapon === 'pistol' ? 0.045 : 0.06;
    triggerPull = 1;
    shotSpread = weapon === 'pistol' ? 11 : 15;
    tone(weapon === 'pistol' ? 210 : 140, 0.09, weapon === 'pistol' ? 0.14 : 0.22, 'square');
  }

  // 只有没传 onShot 时才自己查地图：自由试枪、以及任何不接战斗的页面。
  function worldShot(origin, direction, reach) {
    return traceWorldShot(traceWorld, origin, direction, reach, WALL_OPTIONS);
  }

  function aimShot(reach) {
    camera.updateMatrixWorld();
    camera.getWorldDirection(aim);
    placeViewmodel();
    const mark = weapon === 'pistol' ? pistolMuzzle : rifleMuzzle;
    mark.getWorldPosition(_muzzleLocal);
    gunMuzzle.copy(_muzzleLocal).applyMatrix4(camera.matrixWorld);

    // 命中射线从相机发出，枪口只做视觉：枪口在相机前 0.35 米，贴墙时会落进墙体，
    // 而且距枪口 0.3 米内的近身命中会被战斗模块的过滤丢掉。
    const origin = camera.position.clone();
    const direction = aim.clone();
    if (onShot) return onShot({ weapon, origin, direction, reach });
    return worldShot(origin, direction, reach);
  }

  // 结果点：miss 用射线末端，wall / enemy 用命中点。
  function endOf(result, reach) {
    if (result.kind === 'miss') return missEnd.copy(camera.position).addScaledVector(aim, reach);
    return result.point;
  }

  function reloadMotion() {
    if (!reloading || reloadDuration <= 0) return { drop: 0, mag: 0, bolt: 0, support: 0 };
    const p = 1 - reloadLeft / reloadDuration;
    let drop = 0;
    if (p < 0.18) drop = p / 0.18;
    else if (p < 0.82) drop = 1;
    else drop = 1 - (p - 0.82) / 0.18;
    let mag = 0;
    if (p > 0.16 && p < 0.62) mag = Math.sin(((p - 0.16) / 0.46) * Math.PI);
    let bolt = 0;
    if (p > 0.64 && p < 0.96) bolt = Math.sin(((p - 0.64) / 0.32) * Math.PI);
    let support = 0;
    if (p < 0.18) support = p / 0.18;
    else if (p < 0.78) support = 1;
    else support = Math.max(0, 1 - (p - 0.78) / 0.18);
    return { drop, mag, bolt, support };
  }

  function applyBob(origin, knife = false) {
    const amp = motion.moving ? (motion.running ? 0.016 : 0.01) : 0.003;
    const scale = knife ? 0.62 : 1;
    const side = knife ? 0.45 : 1;
    origin.x += Math.sin(bob) * amp * scale * side;
    origin.y += Math.abs(Math.cos(bob)) * amp * 0.65 * scale;
    if (knife && motion.moving) origin.z -= Math.sin(bob * 2) * amp * 0.35;
  }

  function poseFingers() {
    const ready = equip * equip * (3 - 2 * equip);
    const grip = 0.38 + ready * 0.4;
    const motionNow = reloadMotion();
    if (weapon === 'rifle') {
      rifleRight.pose({
        curl: 0.58 + ready * 0.22,
        trigger: triggerPull,
        thumbCurl: 0.48,
        index: 0.08,
      });
      rifleLeft.pose({ curl: 0.42, thumbCurl: 0.34 + motionNow.bolt * 0.2 });
      rifleTrigger.rotation.x = triggerPull * 0.7;
      rifleMag.position.copy(rifleMag.userData.rest);
      rifleMag.position.y -= motionNow.mag * 0.18;
      rifleRight.group.position.copy(rifleRight.group.userData.rest);
      rifleRight.group.position.y -= motionNow.mag * 0.1;
      rifleBolt.position.copy(rifleBolt.userData.rest);
      rifleBolt.position.z -= motionNow.bolt * 0.06;
      rifleLeft.group.position.copy(rifleLeft.group.userData.rest);
      rifleLeft.group.position.z -= motionNow.bolt * 0.06;
      rifleLeft.group.position.y += motionNow.bolt * 0.02;
    } else if (weapon === 'pistol') {
      pistolHand.pose({
        curl: grip + 0.06,
        trigger: triggerPull,
        thumbCurl: 0.58,
        index: 0.14,
      });
      pistolTrigger.rotation.x = triggerPull * 0.8;
      pistolSlide.position.copy(pistolSlide.userData.rest);
      pistolSlide.position.z -= motionNow.bolt * 0.045;
      pistolHand.group.position.copy(pistolHand.group.userData.rest);
      pistolHand.group.position.z -= motionNow.bolt * 0.02;
      pistolMag.position.copy(pistolMag.userData.rest);
      pistolMag.position.y -= motionNow.mag * 0.12;
      pistolSupport.pose({
        curl: 0.58 + motionNow.support * 0.12 - motionNow.mag * 0.2,
        thumbCurl: 0.42 + motionNow.mag * 0.4,
      });
      pistolSupport.group.position.copy(pistolSupport.group.userData.rest);
      pistolSupport.group.position.y -= motionNow.mag * 0.1;
    } else {
      knifeHand.pose({ curl: knifePose.curl, trigger: 0, thumbCurl: 0.46 + knifePose.curl * 0.12 });
      knifeHand.group.position.copy(knifeHand.group.userData.rest);
      knifeHand.group.position.z += knifePose.wrist;
    }
  }

  // 刀的前臂固定朝画面右下后方，不跟着刀身一起转：方向在视空间里给定，再换算到手的局部空间。
  const armAway = new THREE.Vector3(0.6, -0.7, 0.4).normalize();
  const armZ = new THREE.Vector3();
  const armY = new THREE.Vector3();
  const armX = new THREE.Vector3();
  const armBasis = new THREE.Matrix4();
  const armQuat = new THREE.Quaternion();
  const viewInverse = new THREE.Quaternion();

  function placeKnifeArm() {
    armZ.copy(armAway).negate().applyQuaternion(viewInverse.copy(viewmodel.quaternion).invert()).normalize();
    armY.set(0, 1, 0).addScaledVector(armZ, -armZ.y).normalize();
    armX.crossVectors(armY, armZ).normalize();
    armQuat.setFromRotationMatrix(armBasis.makeBasis(armX, armY, armZ));
    knifeArm.quaternion.copy(knifeHand.group.quaternion).invert().multiply(armQuat);
  }

  // 左手单独挂在近景场景里，按视空间摆位：只跟着切枪下沉和走动晃动走，不跟刀身的位置和朝向。
  const offBase = new THREE.Vector3(-0.114, -0.138, -0.37);

  function placeKnifeOffhand() {
    knifeOff.position.set(
      offBase.x + (viewmodel.position.x - knifePose.x),
      offBase.y + (viewmodel.position.y - knifePose.y),
      offBase.z + (viewmodel.position.z - knifePose.z),
    );
  }

  function placeViewmodel() {
    const fp = isFirstPerson();
    viewmodel.visible = fp;
    knifeOff.visible = fp && weapon === 'knife';
    if (!fp) return;
    rifleView.visible = weapon === 'rifle';
    pistolView.visible = weapon === 'pistol';
    knifeView.visible = weapon === 'knife';
    const ready = equip * equip * (3 - 2 * equip);
    const dip = 1 - ready;
    const reload = reloadMotion();
    if (weapon === 'knife') {
      const attack = KNIFE_ATTACKS[knifeAttack];
      knifePose = swing > 0
        ? sampleKnife(attack.time - swing, knifeAttack === 'stab' ? KNIFE_STAB : KNIFE_SLASH)
        : KNIFE_IDLE;
    }
    poseFingers();

    if (weapon === 'knife') {
      _origin.set(knifePose.x, knifePose.y, knifePose.z);
      _dir.set(knifePose.dx, knifePose.dy, knifePose.dz);
    } else if (weapon === 'pistol') {
      _origin.set(PISTOL_VIEW.x, PISTOL_VIEW.y, PISTOL_VIEW.z);
      _dir.set(PISTOL_VIEW.dx, PISTOL_VIEW.dy, PISTOL_VIEW.dz);
      _aim.copy(_origin).addScaledVector(_dir, PISTOL_MUZZLE_Z);
    } else {
      _origin.set(RIFLE_VIEW.x, RIFLE_VIEW.y, RIFLE_VIEW.z);
      _dir.set(RIFLE_VIEW.dx, RIFLE_VIEW.dy, RIFLE_VIEW.dz);
      _aim.copy(_origin).addScaledVector(_dir, RIFLE_MUZZLE_Z);
    }
    if (weapon === 'knife') {
      _origin.y -= dip * 0.2;
      _origin.x += dip * 0.06;
    } else {
      _origin.y -= dip * 0.26;
      _origin.z += dip * 0.08;
      _aim.y -= dip * 0.1;
      _origin.y -= reload.drop * 0.1;
      _origin.z += reload.drop * 0.05;
      _aim.y -= reload.drop * 0.16;
    }
    if (viewKick > 0) {
      _origin.z += viewKick;
      _origin.y += viewKick * 0.2;
      _aim.y += viewKick * 0.35;
    }
    applyBob(_origin, weapon === 'knife');
    if (weapon === 'knife') {
      if (_dir.lengthSq() < 1e-8) _dir.set(0, 0.4, -1);
      _dir.normalize();
      _aim.copy(_origin).add(_dir);
    }
    viewmodel.position.copy(_origin);
    const roll = weapon === 'knife' ? knifePose.roll : weapon === 'rifle' ? RIFLE_ROLL : 0;
    aimQuat(_origin, _aim, roll, viewmodel.quaternion);
    if (weapon === 'knife') {
      placeKnifeArm();
      placeKnifeOffhand();
    }
  }

  function tryFire(button = 0) {
    if (disposed || !isFirstPerson() || gap > 0) return;
    if (weapon === 'knife') {
      knifeAttack = button === 2 ? 'stab' : 'slash';
      const attack = KNIFE_ATTACKS[knifeAttack];
      gap = attack.gap;
      swing = attack.time;
      knifeStruck = false;
      tone(knifeAttack === 'stab' ? 360 : 460, 0.08, 0.07, 'sawtooth');
      return;
    }
    if (button !== 0) return;
    if (reloading) return;
    const item = spec();
    if (ammo[weapon] <= 0) {
      tryReload();
      return;
    }
    ammo[weapon] -= 1;
    gap = item.gap;
    const result = aimShot(RANGE);
    const end = endOf(result, RANGE);
    flightDir.copy(end).sub(gunMuzzle);
    if (flightDir.lengthSq() < 1e-6) flightDir.copy(aim);
    flightDir.normalize();
    const mark = weapon === 'pistol' ? pistolMuzzle : rifleMuzzle;
    // 命中敌人时不画墙上的弹孔，敌人的受击反馈由战斗模块负责；空击也不留痕。
    spawnShot(mark, item.flame, end, result.kind === 'wall', result.normal || aim);
    if (ammo[weapon] === 0) tryReload();
    paint();
  }

  function tryReload() {
    if (!isFirstPerson() || weapon === 'knife' || reloading) return;
    const item = spec();
    if (ammo[weapon] >= item.mag || reserve[weapon] <= 0) return;
    reloading = true;
    reloadDuration = item.reload;
    reloadLeft = item.reload;
    tone(220, 0.06, 0.1, 'triangle');
    paint();
  }

  function selectWeapon(next) {
    if (weapon === next) return;
    weapon = next;
    reloading = false;
    gap = 0;
    swing = 0;
    knifeStruck = false;
    equip = 0;
    dryPlayed = false;
    if (next !== 'knife' && ammo[next] === 0 && reserve[next] > 0) tryReload();
    paint();
  }

  function onMouseDown(event) {
    if (event.button !== 0 && event.button !== 2) return;
    if (event.button === 0) {
      holding = true;
      dryPlayed = false;
    }
    tryFire(event.button);
  }
  function onMouseUp(event) {
    if (event.button !== 0) return;
    holding = false;
    dryPlayed = false;
  }
  // 右键是刀的重击，拦掉浏览器默认菜单。
  function onContextMenu(event) {
    event.preventDefault();
  }
  function onBlur() {
    holding = false;
  }
  function onKeyDown(event) {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'Digit1') selectWeapon('rifle');
    else if (event.code === 'Digit2') selectWeapon('pistol');
    else if (event.code === 'Digit3') selectWeapon('knife');
    else if (event.code === 'KeyR') tryReload();
  }

  domElement.addEventListener('mousedown', onMouseDown);
  domElement.addEventListener('contextmenu', onContextMenu);
  addEventListener('mouseup', onMouseUp);
  addEventListener('blur', onBlur);
  addEventListener('keydown', onKeyDown);

  function update(dt, nextMotion = {}) {
    if (disposed) return;
    motion = {
      moving: Boolean(nextMotion.moving),
      running: Boolean(nextMotion.running),
      airborne: Boolean(nextMotion.airborne),
    };
    bob += dt * (motion.moving ? 8.5 : 1.6);
    gap = Math.max(0, gap - dt);
    equip = Math.min(1, equip + dt / 0.32);
    triggerPull = Math.max(0, triggerPull - dt * 7);
    shotSpread = Math.max(0, shotSpread - dt * 36);
    if (!isFirstPerson()) {
      holding = false;
      swing = 0;
      knifeStruck = false;
    } else if (holding && spec().auto) {
      tryFire(0);
    }
    if (swing > 0) {
      const attack = KNIFE_ATTACKS[knifeAttack];
      const prevSwing = swing;
      swing = Math.max(0, swing - dt);
      if (weapon === 'knife' && !knifeStruck) {
        const elapsed = attack.time - swing;
        const prevElapsed = attack.time - prevSwing;
        if (prevElapsed < attack.hit && elapsed >= attack.hit) {
          knifeStruck = true;
          const result = aimShot(KNIFE_REACH);
          if (result.kind === 'enemy') spawnHitSpark(result.point);
          else if (result.kind === 'wall') spawnSlash(result.point, result.normal);
        }
      }
    }
    if (viewKick > 0) viewKick = Math.max(0, viewKick - dt * 0.45);
    if (reloading) {
      reloadLeft -= dt;
      if (reloadLeft <= 0) {
        reloading = false;
        const item = spec();
        const take = Math.min(item.mag - ammo[weapon], reserve[weapon]);
        ammo[weapon] += take;
        reserve[weapon] -= take;
        tone(320, 0.05, 0.08, 'triangle');
      }
    }
    if (burstFrames > 0) {
      flashLight.intensity = burstFrames > 1 ? 24 : 6;
      burstFrames -= 1;
    } else {
      flashLight.intensity = 0;
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const effect = effects[i];
      if (effect.burst) {
        effect.frames += 1;
        effect.mesh.material.opacity = effect.frames === 1 ? 1 : 0.4;
        if (effect.frames > 2) effect.life = 0;
      } else {
        effect.life -= dt;
        if (effect.tick) effect.tick(effect, dt);
        const fade = effect.hold ? 0.35 : effect.max;
        const left = effect.hold ? Math.min(effect.life, fade) : effect.life;
        effect.mesh.material.opacity = Math.max(0, left / fade);
      }
      if (effect.life <= 0) {
        effect.mesh.removeFromParent();
        effect.mesh.material.dispose();
        effects.splice(i, 1);
      }
    }
    if (recoil > 0) recoil = Math.max(0, recoil - dt * 0.55);
    placeViewmodel();
    paint();
  }

  function render(renderer) {
    if (disposed || !isFirstPerson()) return;
    viewCamera.fov = VIEWMODEL_FOV;
    viewCamera.aspect = camera.aspect;
    viewCamera.updateProjectionMatrix();
    const prev = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(viewScene, viewCamera);
    renderer.autoClear = prev;
  }

  // 在第一人称相机摆好之后调用，只抖一下，不改准星朝向
  function kick() {
    if (disposed) return;
    if (recoil > 0 && isFirstPerson()) camera.rotateX(recoil);
  }

  // 可重复调用：撤掉监听、HUD、进行中的特效、世界场景里的枪口灯和实例独占的近景资源。
  function dispose() {
    if (disposed) return;
    disposed = true;
    domElement.removeEventListener('mousedown', onMouseDown);
    domElement.removeEventListener('contextmenu', onContextMenu);
    removeEventListener('mouseup', onMouseUp);
    removeEventListener('blur', onBlur);
    removeEventListener('keydown', onKeyDown);
    for (const effect of effects) {
      effect.mesh.removeFromParent();
      effect.mesh.material?.dispose();
    }
    effects.length = 0;
    flashLight.intensity = 0;
    flashLight.removeFromParent();
    hud.remove();
    vitalsEl.remove();
    for (const view of [rifleView, pistolView, knifeView, knifeOff]) {
      view.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj.geometry && !SHARED_GEOS.has(obj.geometry)) obj.geometry.dispose();
        obj.material?.dispose();
      });
    }
    tone.dispose();
  }

  paint();
  return {
    update,
    kick,
    render,
    setVitals,
    refillAmmo,
    crosshairGap() { return shotSpread; },
    dispose,
  };
}
