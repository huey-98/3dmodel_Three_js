import * as THREE from 'three';
import {
  WEAPONS, RANGE, KNIFE_REACH, KNIFE_ATTACKS, VIEWMODEL_FOV, frameViewmodel, knifeLift,
} from './constants.js';
import {
  aim, gunMuzzle, flightDir,
  chipGeo, holeGeo, slashGeo, flameGeo, tracerGeo,
  _origin, _aim, _dir, _muzzleLocal, aimQuat,
} from './resources.js';
import { KNIFE_IDLE, KNIFE_DRAW, KNIFE_SLASH, KNIFE_STAB, sampleKnife } from './knifeMotion.js';
import { createFirearm } from './firearmVariants.js';
import { createButterfly } from './butterfly.js';
import { butterflyTracks } from './butterflyTracks.js';
import { createWeaponPicker, PICKER_ORDER } from './picker.js';
import { idlePose, inspectDuration, sampleInspect } from './inspectMotion.js';
import { createHudDom, drawWeaponIcon } from './hud.js';
import { createTone } from './audio.js';
import { createGunEffects } from './effects.js';
import { createWeaponViews } from './viewmodels.js';
import { createMetalReflection } from './finish.js';
import { sharedHandGeometries } from './hands.js';
import { compileRootsAsync, scheduleIdlePrewarm } from '../shaderPrewarm.js';
import { traceWorldShot, WALL_OPTIONS } from '../shotResult.js';

// 第一人称武器：1 步枪连发，2 手枪单点，3 刀具轻击 / 重击。B 选择各槽位的装备。
// 命中结算只走一条路：传了 onShot 就由它结算（战斗模块），没传就直接查地图。
// 两种模式都从相机位置发射，枪口只做视觉。

// 这些几何来自 resources.js 的模块级缓存，多个实例共用，退出时不释放。
const SHARED_GEOS = new Set([chipGeo, holeGeo, slashGeo, flameGeo, tracerGeo]);
const knifeDraws = { knife: KNIFE_DRAW, butterfly: butterflyTracks.draw };

export function createCarbine({
  scene,
  camera,
  renderer = null,
  domElement,
  isFirstPerson,
  canSelect = isFirstPerson,
  traceWorld,
  hudRoot = document.body,
  getSound = () => true,
  onShot = null,
}) {
  // slot 用于动作和场景伤害分类，id 用于模型、弹药和装备选择。
  const loadout = { rifle: 'rifle', pistol: 'pistol', knife: 'knife' };
  const ammo = {};
  const reserve = {};
  let id = loadout.rifle;
  let slot = WEAPONS[id].slot;
  let picking = false;
  let restoreLock = false;
  let gap = 0;
  let reloading = false;
  let reloadLeft = 0;
  let reloadDuration = 1;
  let recoil = 0;
  let burstFrames = 0;
  let holding = false;
  let swing = 0;
  let knifeAttack = 'slash';
  let knifeTrack = KNIFE_SLASH;
  let followUpLeft = 0;
  let knifeStruck = false;
  const animatedKnifePose = { ...KNIFE_IDLE };
  let interruptedFlip = null;
  let knifePose = KNIFE_IDLE;
  let inspectTime = null;
  const inspectPose = {};
  let viewKick = 0;
  let triggerPull = 0;
  let shotSpread = 0;
  let equip = 1;
  let bob = 0;
  let motion = { moving: false, running: false, airborne: false };
  let vitals = { hp: 100, armor: 100, kills: 0 };
  let tankFlash = 0;
  let disposed = false;
  let wasFirstPerson = false;
  let prewarmBusy = false;
  let pendingWorldPrewarm = false;
  const effects = [];
  const missEnd = new THREE.Vector3();

  const viewScene = new THREE.Scene();
  const reflection = createMetalReflection();
  viewScene.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7560, 1.05));
  const viewKey = new THREE.DirectionalLight(0xfff3e2, 1.45);
  viewKey.position.set(0.35, 1.2, 2.4);
  viewScene.add(viewKey);
  const viewFill = new THREE.DirectionalLight(0xd5e2ff, 1.35);
  viewFill.position.set(-1.4, 0.6, -0.8);
  viewScene.add(viewFill);
  const viewCamera = new THREE.PerspectiveCamera(VIEWMODEL_FOV, 1, 0.02, 6);

  const viewmodel = new THREE.Group();
  const defaults = createWeaponViews({ scene });
  const { flashLight } = defaults;
  const views = new Map();
  viewScene.add(viewmodel);

  // 新型号首次装备时创建，之后只把当前武器及副手挂在近景层。
  function getView(key) {
    if (views.has(key)) return views.get(key);
    const kind = WEAPONS[key].slot;
    const parts = key === kind ? defaults : key === 'butterfly' ? createButterfly() : createFirearm(key);
    parts[kind + 'View'].traverse(obj => {
      if (!obj.isMesh || !(obj.material.metalness >= 0.2)) return;
      obj.material.envMap = reflection;
      obj.material.envMapIntensity = 0.82;
    });
    const arm = parts[kind + 'Arm'];
    const view = {
      parts, root: parts[kind + 'View'], muzzle: parts[kind + 'Muzzle'],
      arm, armRest: arm.quaternion.clone(), off: kind === 'knife' ? parts.knifeOff : null,
    };
    view.root.name = key;
    views.set(key, view);
    return view;
  }
  let view = getView(id);
  viewmodel.add(view.root);

  const {
    hud, icon, labelEl, bar, fill, readout, magEl, reserveEl, killLine, vitalsEl, hpRow, armorRow,
  } = createHudDom(hudRoot);

  const picker = createWeaponPicker({ root: hudRoot, onSelect: choose, onClose: closePicker });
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
    followUpLeft = 0;
    inspectTime = null;
    for (const key of Object.keys(WEAPONS)) {
      if (WEAPONS[key].slot === 'knife') continue;
      ammo[key] = WEAPONS[key].mag;
      reserve[key] = WEAPONS[key].reserve;
    }
    reloading = false;
    gap = 0;
    paint();
  }

  const tone = createTone(getSound);

  function spec() {
    return WEAPONS[id];
  }

  function paint() {
    const active = isFirstPerson();
    hud.style.display = active ? 'flex' : 'none';
    vitalsEl.style.display = active ? 'flex' : 'none';
    if (!active) return;
    if (drawn !== id) {
      drawWeaponIcon(icon, id);
      labelEl.textContent = spec().label;
      drawn = id;
    }
    if (slot === 'knife') {
      readout.style.display = 'none';
      bar.style.display = 'none';
      return;
    }
    readout.style.display = 'flex';
    magEl.textContent = String(ammo[id]);
    reserveEl.textContent = String(reserve[id]);
    magEl.style.color = ammo[id] === 0 && !reloading ? '#ffb4a8' : '#fff';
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
    releaseEffect: releaseGunEffect, dispose: disposeGunEffects, collectPrewarmSamples,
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
    viewKick = id === 'deagle' ? 0.079 : slot === 'pistol' ? 0.045 : 0.06;
    triggerPull = 1;
    shotSpread = slot === 'pistol' ? 11 : 15;
    tone(slot === 'pistol' ? 210 : 140, 0.09, slot === 'pistol' ? 0.14 : 0.22, 'square');
  }

  // 只有没传 onShot 时才自己查地图：自由试枪、以及任何不接战斗的页面。
  function worldShot(origin, direction, reach) {
    return traceWorldShot(traceWorld, origin, direction, reach, WALL_OPTIONS);
  }

  function aimShot(reach) {
    camera.updateMatrixWorld();
    camera.getWorldDirection(aim);
    placeViewmodel();
    if (view.muzzle) {
      view.muzzle.getWorldPosition(_muzzleLocal);
      gunMuzzle.copy(_muzzleLocal).applyMatrix4(camera.matrixWorld);
    }

    // 命中射线从相机发出，枪口只做视觉：枪口在相机前 0.35 米，贴墙时会落进墙体，
    // 而且距枪口 0.3 米内的近身命中会被战斗模块的过滤丢掉。
    const origin = camera.position.clone();
    const direction = aim.clone();
    if (onShot) return onShot({ weapon: slot, weaponId: id, origin, direction, reach });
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
    const amp = (motion.moving ? (motion.running ? 0.016 : 0.01) : 0.003)
      * (id === 'butterfly' && swing > 0 && knifeAttack === 'slash' ? 1 - knifePose.withdraw : 1);
    const scale = knife ? 0.62 : 1;
    const side = knife ? 0.45 : 1;
    origin.x += Math.sin(bob) * amp * scale * side;
    origin.y += Math.abs(Math.cos(bob)) * amp * 0.65 * scale;
    if (knife && motion.moving) origin.z -= Math.sin(bob * 2) * amp * 0.35;
  }

  function poseFingers(ready, motionNow, ringGrip) {
    if (slot === 'rifle') {
      const { rifleLeft, rifleTrigger, rifleMag, rifleBolt, poseRifleHands } = view.parts;
      poseRifleHands(triggerPull, motionNow.bolt);
      rifleTrigger.rotation.x = triggerPull * 0.7;
      rifleMag.position.copy(rifleMag.userData.rest);
      rifleMag.position.y -= motionNow.mag * 0.18;
      rifleBolt.position.copy(rifleBolt.userData.rest);
      rifleBolt.position.z -= motionNow.bolt * 0.06;
      rifleLeft.group.position.copy(rifleLeft.group.userData.rest);
      rifleLeft.group.position.z -= motionNow.bolt * 0.06;
      rifleLeft.group.position.y += motionNow.bolt * 0.02;
    } else if (slot === 'pistol') {
      const { pistolHand, pistolTrigger, pistolSlide, pistolMag, pistolSupport } = view.parts;
      pistolHand.pose({
        curl: 0.44 + ready * 0.4,
        trigger: triggerPull,
        thumbCurl: 0.58,
        index: 0.14,
        tuck: 0.78,
      });
      pistolTrigger.rotation.x = triggerPull * 0.8;
      pistolSlide.position.copy(pistolSlide.userData.rest);
      pistolSlide.position.z -= motionNow.bolt * 0.045;
      pistolHand.group.position.copy(pistolHand.group.userData.rest);
      pistolHand.group.position.z -= motionNow.bolt * 0.02;
      pistolMag.position.copy(pistolMag.userData.rest);
      pistolMag.translateY(-motionNow.mag * 0.12);
      pistolSupport.pose({
        curl: 0.58 + motionNow.support * 0.12 - motionNow.mag * 0.2,
        thumbCurl: 0.42 + motionNow.mag * 0.4,
      });
      pistolSupport.group.position.copy(pistolSupport.group.userData.rest);
      pistolSupport.group.position.y -= motionNow.mag * 0.1;
    } else if (id === 'butterfly') {
      view.parts.animate(knifePose);
    } else {
      const open = (1 - knifePose.curl) * ringGrip;
      view.parts.knifeHand.pose({
        curl: knifePose.curl, thumbCurl: 0.58 - 0.45 * open, tuck: 0.92 - open,
        index: THREE.MathUtils.lerp(knifePose.curl, 0.85, ringGrip),
      });
    }
  }

  // 袖口是手腕的子节点。把画面右下方的袖外锚点换算到手局部，
  // 肘部自然滞后、右手和道具不相互滑动。复用向量和矩阵。
  const elbow = new THREE.Vector3(0, -0.32, -0.18);
  const armEnd = new THREE.Vector3();
  const armUp = new THREE.Vector3(0, 1, 0);
  const armBasis = new THREE.Matrix4();
  const armRotation = new THREE.Quaternion();
  const ringDelta = new THREE.Vector3();
  const offBase = new THREE.Vector3(-0.18, -0.159, -0.425);

  function placeGunArms(inspect) {
    const rifle = slot === 'rifle';
    const { arm, armRest, parts } = view;
    const support = rifle ? parts.rifleLeft.group : parts.pistolSupport.group;
    arm.quaternion.copy(armRest);
    support.visible = true;
    if (!inspect) return;
    // 副手先撤出取景区，枪身转动期间不把它从另一侧带回来。
    support.position.y -= 0.54 * inspect.withdraw;
    support.visible = inspect.withdraw < 0.99;
    armEnd.set(0.36, -0.4, -0.08);
    arm.parent.worldToLocal(armEnd);
    armBasis.lookAt(arm.position, armEnd, armUp);
    arm.quaternion.slerp(armRotation.setFromRotationMatrix(armBasis), inspect.show);
  }

  function placeKnifeArms(lift, inspecting, ringGrip) {
    const { knifeHand, knifeArm, knifeParts, knifeOff, knifeView } = view.parts;
    const hand = knifeHand.group;
    hand.position.copy(hand.userData.rest);
    if (knifeParts && ringGrip > 0) {
      // 用实际食指关节对齐指环。先还原手的位置，避免每帧叠加位移。
      knifeHand.indexJoint.getWorldPosition(ringDelta);
      knifeView.worldToLocal(ringDelta);
      ringDelta.sub(knifeParts.pivot);
      hand.position.addScaledVector(ringDelta, -THREE.MathUtils.smoothstep(ringGrip, 0, 0.8));
    }
    elbow.x = knifePose.elbowX;
    if (knifeHand.aimSleeve) {
      knifeHand.aimSleeve(elbow);
    } else {
      armEnd.copy(elbow);
      hand.worldToLocal(armEnd);
      armBasis.lookAt(knifeArm.position, armEnd, armUp);
      knifeArm.quaternion.setFromRotationMatrix(armBasis);
    }
    // 左手先让出刀路，再略早于主手回位。
    const sweep = knifePose.withdraw;
    knifeOff.visible = !inspecting || sweep < 1;
    knifeOff.position.copy(offBase);
    knifeOff.position.x += viewmodel.position.x - knifePose.x - 0.075 * sweep;
    knifeOff.position.y += viewmodel.position.y - lift - knifePose.y - 0.24 * sweep;
    if (inspecting || id === 'butterfly') knifeOff.position.y -= 0.24 * sweep;
    knifeOff.position.z += viewmodel.position.z - knifePose.z + 0.065 * sweep;
    knifeOff.rotation.z = -0.25 * sweep;
  }

  function placeViewmodel() {
    const fp = isFirstPerson();
    viewmodel.visible = fp;
    if (view.off) view.off.visible = fp;
    if (!fp) return;
    const ready = equip * equip * (3 - 2 * equip);
    const dip = 1 - ready;
    const reload = reloadMotion();
    const inspect = inspectTime === null || equip < 1 ? null : sampleInspect(id, inspectTime, inspectPose);
    let ringGrip = 0;
    if (slot === 'knife') {
      const attack = KNIFE_ATTACKS[knifeAttack];
      if (equip < 1) {
        const draw = knifeDraws[id];
        knifePose = sampleKnife(equip * draw.at(-1).t, draw, animatedKnifePose);
      } else if (swing > 0) {
        const elapsed = attack.time - swing;
        // 爪子刀攻击轨道没有 spin 通道，清掉上次切出留下的角度。
        animatedKnifePose.spin = 0;
        knifePose = sampleKnife(elapsed, knifeTrack, animatedKnifePose);
        // 抢攻时在命中前完成接柄，保持原有判定时间。
        const catchTime = knifeAttack === 'stab' ? 0.12 : id === 'butterfly' ? 0.10 : KNIFE_SLASH[1].t;
        if (interruptedFlip && elapsed < catchTime) {
          const blend = THREE.MathUtils.smoothstep(elapsed, 0, catchTime);
          ringGrip = interruptedFlip.withdraw * (1 - blend);
          for (const channel in interruptedFlip) {
            knifePose[channel] = THREE.MathUtils.lerp(interruptedFlip[channel], knifePose[channel], blend);
          }
        }
      } else knifePose = inspect ?? idlePose(id);
      if (id === 'knife') {
        if (equip < 1 || inspect) ringGrip = knifePose.withdraw;
        view.parts.knifeParts.rotation.x = knifePose.spin ?? 0;
      }
    }
    poseFingers(ready, reload, ringGrip);

    const pose = slot === 'knife' ? knifePose : inspect ?? idlePose(id);
    _origin.set(pose.x, pose.y, pose.z);
    _dir.set(pose.dx, pose.dy, pose.dz);
    if (slot !== 'knife') {
      _aim.copy(_origin).addScaledVector(_dir, view.muzzle.position.z);
      _origin.y -= dip * 0.26;
      _origin.z += dip * 0.08;
      _aim.y -= dip * 0.1;
      // 短枪没有消音器，换弹时稍抬枪口并向内翻腕，保留弹匣的可见空间。
      if (id !== slot) {
        _origin.x -= reload.drop * 0.055;
        _origin.y += reload.drop * 0.064;
        _aim.x -= reload.drop * 0.13;
        _aim.y += reload.drop * 0.078;
      } else {
        _origin.y -= reload.drop * 0.1;
        _origin.z += reload.drop * 0.05;
        _aim.y -= reload.drop * 0.16;
      }
    }
    if (viewKick > 0) {
      _origin.z += viewKick;
      _origin.y += viewKick * 0.2;
      _aim.y += viewKick * 0.35;
    }
    applyBob(_origin, slot === 'knife');
    if (slot === 'knife') {
      if (_dir.lengthSq() < 1e-8) _dir.set(0, 0.4, -1);
      _dir.normalize();
      _aim.copy(_origin).add(_dir);
    }
    viewmodel.position.copy(_origin);
    aimQuat(_origin, _aim, pose.roll - (id !== slot ? reload.drop * 0.45 : 0), viewmodel.quaternion);
    if (slot === 'knife') {
      // 蝴蝶刀的窄屏补偿由近景相机完成，双手一起抬高，避免撞到下方 HUD。
      const lift = inspect || id === 'butterfly' ? 0 : knifeLift(knifePose, camera.aspect);
      viewmodel.position.y += lift;
      placeKnifeArms(lift, Boolean(inspect), ringGrip);
    } else {
      placeGunArms(inspect);
    }
  }

  function tryFire(button = 0) {
    if (disposed || !isFirstPerson() || gap > 0) return;
    if (slot === 'knife') {
      interruptedFlip = null;
      if (equip < 1 || inspectTime !== null) {
        interruptedFlip = {};
        for (const channel in knifeDraws[id][0]) {
          if (channel !== 't') interruptedFlip[channel] = knifePose[channel];
        }
        // 整圈后的夹持角取最近的等价角，避免在收回时倒转一整圈。
        const spin = knifePose.spin ?? 0;
        interruptedFlip.spin = Math.atan2(Math.sin(spin), Math.cos(spin));
      }
      inspectTime = null;
      equip = 1;
      knifeAttack = button === 2 ? 'stab' : 'slash';
      const attack = KNIFE_ATTACKS[knifeAttack];
      // 只在有效出刀时切换轨道。首刀冷却结束后留 0.32 秒接反向挥刀。
      if (id === 'butterfly') {
        knifeTrack = button === 0 && followUpLeft > 0 ? butterflyTracks.backslash : butterflyTracks[knifeAttack];
        followUpLeft = knifeTrack === butterflyTracks.slash ? attack.gap + 0.32 : 0;
      } else {
        knifeTrack = button === 2 ? KNIFE_STAB : KNIFE_SLASH;
      }
      gap = attack.gap;
      swing = attack.time;
      knifeStruck = false;
      tone(knifeAttack === 'stab' ? 360 : 460, 0.08, 0.07, 'sawtooth');
      return;
    }
    if (button !== 0) return;
    if (reloading) return;
    const item = spec();
    if (ammo[id] <= 0) {
      tryReload();
      return;
    }
    inspectTime = null;
    ammo[id] -= 1;
    gap = item.gap;
    const result = aimShot(RANGE);
    const end = endOf(result, RANGE);
    flightDir.copy(end).sub(gunMuzzle);
    if (flightDir.lengthSq() < 1e-6) flightDir.copy(aim);
    flightDir.normalize();
    // 命中敌人时不画墙上的弹孔，敌人的受击反馈由战斗模块负责；空击也不留痕。
    spawnShot(view.muzzle, item.flame, end, result.kind === 'wall', result.normal || aim);
    if (ammo[id] === 0) tryReload();
    paint();
  }

  function tryReload() {
    if (!isFirstPerson() || slot === 'knife' || reloading) return;
    const item = spec();
    if (ammo[id] >= item.mag || reserve[id] <= 0) return;
    inspectTime = null;
    reloading = true;
    reloadDuration = item.reload;
    reloadLeft = item.reload;
    tone(220, 0.06, 0.1, 'triangle');
    paint();
  }

  function selectWeapon(next) {
    if (id === next) return;
    view.root.removeFromParent();
    view.off?.removeFromParent();
    id = next;
    slot = spec().slot;
    loadout[slot] = id;
    view = getView(id);
    if (slot === 'knife') knifePose = knifeDraws[id][0];
    interruptedFlip = null;
    followUpLeft = 0;
    viewmodel.add(view.root);
    if (view.off) viewScene.add(view.off);
    inspectTime = null;
    triggerPull = viewKick = recoil = shotSpread = 0;
    reloading = false;
    gap = 0;
    swing = 0;
    knifeStruck = false;
    equip = 0;
    if (slot !== 'knife' && ammo[next] === 0 && reserve[next] > 0) tryReload();
    paint();
  }

  function openPicker() {
    if (!isFirstPerson() || !canSelect() || vitals.hp <= 0) return;
    holding = false;
    inspectTime = null;
    swing = 0;
    picking = true;
    followUpLeft = 0;
    restoreLock = document.pointerLockElement === domElement;
    if (restoreLock) document.exitPointerLock();
    picker.open(id, loadout);
  }

  function closePicker(resume = true) {
    if (!picking) return;
    picking = false;
    picker.close();
    if (resume && restoreLock && canSelect() && document.pointerLockElement !== domElement) {
      try {
        domElement.requestPointerLock()?.catch(() => {});
      } catch {
        // 浏览器拒绝锁定时，仍可通过场景原有的「继续」按钮恢复。
      }
    }
  }

  function choose(next) {
    if (!picking) return;
    if (canSelect()) selectWeapon(next);
    closePicker();
  }

  function onMouseDown(event) {
    if (picking) return;
    if (event.button !== 0 && event.button !== 2) return;
    if (event.button === 0) holding = true;
    tryFire(event.button);
  }
  function onMouseUp(event) {
    if (event.button !== 0) return;
    holding = false;
  }
  // 右键是刀的重击，拦掉浏览器默认菜单。
  function onContextMenu(event) {
    event.preventDefault();
  }
  function onBlur() {
    followUpLeft = 0;
    closePicker(false);
    holding = false;
    inspectTime = null;
  }
  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (picking) {
      // 面板中的数字对应卡片，关闭后才对应槽位。
      if (event.code === 'Tab' || event.code === 'Enter') return;
      event.stopImmediatePropagation();
      if (event.code === 'Space') return;
      event.preventDefault();
      if (event.repeat) return;
      if (event.code === 'KeyB' || event.code === 'Escape') closePicker();
      else if (/^Digit[1-7]$/.test(event.code)) choose(PICKER_ORDER[Number(event.code.at(-1)) - 1]);
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyB') openPicker();
    else if (event.code === 'Digit1') selectWeapon(loadout.rifle);
    else if (event.code === 'Digit2') selectWeapon(loadout.pistol);
    else if (event.code === 'Digit3') selectWeapon(loadout.knife);
    else if (event.code === 'KeyR') tryReload();
    else if (event.code === 'KeyF' && isFirstPerson() && inspectTime === null
      && !reloading && !holding && gap <= 0 && swing <= 0) {
      inspectTime = 0;
      followUpLeft = 0;
    }
  }

  domElement.addEventListener('mousedown', onMouseDown);
  domElement.addEventListener('contextmenu', onContextMenu);
  addEventListener('mouseup', onMouseUp);
  addEventListener('blur', onBlur);
  addEventListener('keydown', onKeyDown, true);

  function update(dt, nextMotion = {}) {
    if (disposed) return;
    const fpNow = isFirstPerson();
    if (fpNow && !wasFirstPerson) prewarmWorldEffects();
    wasFirstPerson = fpNow;
    motion = {
      moving: Boolean(nextMotion.moving),
      running: Boolean(nextMotion.running),
      airborne: Boolean(nextMotion.airborne),
    };
    // 蝴蝶刀轻击后恢复出刀时的起伏相位，跑动中也能平滑回到待机。
    if (swing <= 0 || id !== 'butterfly' || knifeAttack !== 'slash') bob += dt * (motion.moving ? 8.5 : 1.6);
    gap = Math.max(0, gap - dt);
    followUpLeft = Math.max(0, followUpLeft - dt);
    const drawDuration = slot === 'knife' ? knifeDraws[id].at(-1).t : 0.32;
    equip = Math.min(1, equip + dt / drawDuration);
    triggerPull = Math.max(0, triggerPull - dt * 7);
    shotSpread = Math.max(0, shotSpread - dt * 36);
    if (picking && (!canSelect() || vitals.hp <= 0)) closePicker(false);
    if (!isFirstPerson() || picking) {
      followUpLeft = 0;
      inspectTime = null;
      holding = false;
      swing = 0;
      knifeStruck = false;
    } else if (holding && spec().auto) {
      tryFire(0);
    }
    if (inspectTime !== null && equip === 1) {
      inspectTime += dt;
      if (inspectTime >= inspectDuration(id)) inspectTime = null;
    }
    if (swing > 0) {
      const attack = KNIFE_ATTACKS[knifeAttack];
      const prevSwing = swing;
      swing = Math.max(0, swing - dt);
      if (slot === 'knife' && !knifeStruck) {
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
        const take = Math.min(item.mag - ammo[id], reserve[id]);
        ammo[id] += take;
        reserve[id] -= take;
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
        releaseGunEffect(effect);
        effects.splice(i, 1);
      }
    }
    if (recoil > 0) recoil = Math.max(0, recoil - dt * 0.55);
    placeViewmodel();
    paint();
  }

  function render(renderer) {
    if (disposed || !isFirstPerson()) return;
    const show = inspectTime === null || equip < 1 ? 0 : inspectPose.show;
    // 窄屏待机时把四分之一的额外空间留在下方，挥刀途中随手腕升高逐渐居中。
    let anchor = 1;
    if (id === 'butterfly') {
      const lift = THREE.MathUtils.smoothstep(knifePose.y, -0.31, -0.15);
      const contact = swing > 0 ? knifePose.withdraw * lift : 0;
      anchor = THREE.MathUtils.lerp(0.75, 0.5, contact);
    }
    frameViewmodel(viewCamera, camera.aspect, slot === 'knife', show, anchor);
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
    removeEventListener('keydown', onKeyDown, true);
    for (const effect of effects) releaseGunEffect(effect);
    effects.length = 0;
    disposeGunEffects();
    flashLight.intensity = 0;
    flashLight.removeFromParent();
    hud.remove();
    vitalsEl.remove();
    picker.dispose();
    const roots = new Set([defaults.rifleView, defaults.pistolView, defaults.knifeView, defaults.knifeOff]);
    reflection.dispose();
    for (const texture of defaults.textures) texture.dispose();
    for (const cached of views.values()) {
      roots.add(cached.root);
      if (cached.off) roots.add(cached.off);
      if (cached.parts !== defaults) for (const texture of cached.parts.textures ?? []) texture.dispose();
    }
    for (const root of roots) {
      root.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj.geometry && !SHARED_GEOS.has(obj.geometry) && !sharedHandGeometries.has(obj.geometry)) obj.geometry.dispose();
        obj.material?.dispose();
      });
    }
    tone.dispose();
  }

  // 空闲时预编译当前近景、未装备的近景和特效材质，避免首次开火/切枪时现场编译着色器。
  function prewarmShaders() {
    if (disposed || !renderer || typeof renderer.compileAsync !== 'function') return;
    prewarmBusy = true;
    const pistol = getView('pistol');
    const knife = getView('knife');
    const samples = collectPrewarmSamples();
    const worldSamples = new THREE.Group();
    const viewSamples = new THREE.Group();
    for (const mesh of samples.world) worldSamples.add(mesh);
    for (const mesh of samples.view) viewSamples.add(mesh);
    const jobs = [
      compileRootsAsync(renderer, viewScene, viewCamera, viewScene),
      compileRootsAsync(renderer, [pistol.root, knife.root, knife.off], viewCamera, viewScene),
      compileRootsAsync(renderer, worldSamples, camera, scene),
      compileRootsAsync(renderer, viewSamples, viewCamera, viewScene),
    ];
    const cleanup = () => {
      samples.release();
      worldSamples.clear();
      viewSamples.clear();
      prewarmBusy = false;
      if (pendingWorldPrewarm) {
        pendingWorldPrewarm = false;
        prewarmWorldEffects();
      }
    };
    Promise.all(jobs).then(cleanup, cleanup);
  }

  // 进入第一人称时再补一次世界特效预热：此时异步创建的战斗枪口灯通常已就位，
  // 已缓存的 program 直接命中缓存不会重编译。
  function prewarmWorldEffects() {
    if (disposed || !renderer || typeof renderer.compileAsync !== 'function') return;
    if (prewarmBusy) {
      pendingWorldPrewarm = true;
      return;
    }
    prewarmBusy = true;
    const samples = collectPrewarmSamples(false);
    const done = () => {
      samples.release();
      prewarmBusy = false;
    };
    compileRootsAsync(renderer, samples.world, camera, scene).then(done, done);
  }

  refillAmmo();
  scheduleIdlePrewarm(prewarmShaders);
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
