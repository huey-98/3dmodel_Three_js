import * as THREE from 'three';
import { canvasTex } from './canvasTex.js';
import { mergeStaticMeshes } from './mergeStaticMeshes.js';
import { bakeRiggedCharacter } from './atlasMerge.js';

// CS 双方共用的角色模块：`side: 'attack'` 为匪方（格纹衬衫、迷彩裤、橄榄绿头套、手枪），
// `side: 'defense'` 为警方（深蓝制服、战术背心、防弹头盔与护目镜、护膝、卡宾枪）。
// 面朝局部 +Z，原点在脚底，单位为米。
// 该模块只负责角色外观和基础待机/走路动画，不依赖具体地图。
// createCsT() 默认无武器；需要战斗姿态的场景传入 { armed: true }。

export const CHAR_SCALE = 1;

const UPPER_ARM = 0.28;
const FOREARM = 0.25;
const THIGH = 0.43;
const SHIN = 0.39;

const OLIVE = 0x4b542d;
const OLIVE_DARK = 0x30391f;
const VEST = 0x3c4529;
const VEST_DARK = 0x252d1a;
const RED_SHIRT = 0x6b4a46;
const SKIN = 0x9d6848;
const GLOVE = 0x171a18;
const BOOT = 0x241f18;
const BOOT_SOLE = 0x111310;
const METAL = 0x656b68;

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.03,
    ...extra,
  });
}

function mesh(geometry, material, shadow = true) {
  const result = new THREE.Mesh(geometry, material);
  result.castShadow = shadow;
  result.receiveShadow = false;
  return result;
}

function put(parent, geometry, material, x, y, z, rx = 0, ry = 0, rz = 0, shadow = true) {
  const result = mesh(geometry, material, shadow);
  result.position.set(x, y, z);
  result.rotation.set(rx, ry, rz);
  parent.add(result);
  return result;
}

function plaidTexture() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#76534f';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#3d302f';
    for (let x = 8; x < w; x += 22) ctx.fillRect(x, 0, 7, h);
    for (let y = 10; y < h; y += 22) ctx.fillRect(0, y, w, 7);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#bc8880';
    for (let x = 17; x < w; x += 22) ctx.fillRect(x, 0, 3, h);
    for (let y = 19; y < h; y += 22) ctx.fillRect(0, y, w, 3);
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#f0c4b7';
    for (let x = 0; x < w; x += 11) ctx.fillRect(x, 0, 2, h);
    ctx.globalAlpha = 1;
  });
}

function camoTexture() {
  return canvasTex(160, 160, (ctx, w, h) => {
    ctx.fillStyle = '#555b32';
    ctx.fillRect(0, 0, w, h);
    const shapes = [
      ['#303820', 0, 5, 48, 28],
      ['#777344', 36, 0, 38, 31],
      ['#454b29', 92, 10, 56, 30],
      ['#2b351e', 6, 57, 54, 36],
      ['#817447', 63, 47, 34, 35],
      ['#343e23', 111, 60, 43, 45],
      ['#777045', 17, 113, 46, 37],
      ['#2b351f', 76, 101, 46, 50],
      ['#68633a', 125, 120, 35, 40],
    ];
    for (const [color, x, y, sw, sh] of shapes) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y + sh * 0.25);
      ctx.lineTo(x + sw * 0.25, y);
      ctx.lineTo(x + sw, y + sh * 0.18);
      ctx.lineTo(x + sw * 0.75, y + sh);
      ctx.lineTo(x + sw * 0.12, y + sh * 0.82);
      ctx.closePath();
      ctx.fill();
    }
  });
}

function balaclavaTexture() {
  return canvasTex(96, 128, (ctx, w, h) => {
    ctx.fillStyle = '#394126';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#626b3d';
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    for (let x = -h; x < w + h; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h * 0.32, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

// CT 制服 / 长裤贴图保持浅灰底，让材质 color 决定深蓝色相，避免二次乘色发黑。
function ctUniformTexture() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d7dbe0';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#8f98a4';
    for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 3);
    for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 2, h);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#f5f7fa';
    for (let y = 8; y < h; y += 16) ctx.fillRect(0, y, w, 1);
    ctx.globalAlpha = 1;
  });
}

function ctPantsTexture() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c9ced6';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#7f8996';
    for (let y = 6; y < h; y += 12) ctx.fillRect(0, y, w, 2);
    for (let x = 6; x < w; x += 12) ctx.fillRect(x, 0, 1, h);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#eef1f5';
    for (let x = 0; x < w; x += 24) ctx.fillRect(x, 0, 4, h);
    ctx.globalAlpha = 1;
  });
}

function ctPlateTexture() {
  return canvasTex(160, 64, (ctx, w, h) => {
    ctx.fillStyle = '#16233a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7fa9dc';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#f2f6fb';
    ctx.font = 'bold 28px Arial, "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLICE', w / 2, h / 2 + 1);
  });
}

function alignBone(pivot, direction, hint) {
  const y = direction.clone().normalize().negate();
  const x = new THREE.Vector3().crossVectors(y, hint);
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0);
  x.normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  pivot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function poseArm(shoulder, elbow, target, pole) {
  const origin = shoulder.position.clone();
  const toTarget = target.clone().sub(origin);
  const reach = UPPER_ARM + FOREARM - 0.001;
  const distance = THREE.MathUtils.clamp(
    toTarget.length(),
    Math.abs(UPPER_ARM - FOREARM) + 0.001,
    reach,
  );
  const direction = toTarget.normalize();
  const cosAngle = THREE.MathUtils.clamp(
    (UPPER_ARM * UPPER_ARM + distance * distance - FOREARM * FOREARM) /
      (2 * UPPER_ARM * distance),
    -1,
    1,
  );
  const bendAngle = Math.acos(cosAngle);
  const poleDirection = pole.clone().sub(origin);
  const side = new THREE.Vector3().crossVectors(direction, poleDirection);
  if (side.lengthSq() < 1e-8) side.set(0, 0, 1);
  side.normalize();
  const bend = new THREE.Vector3().crossVectors(side, direction).normalize();
  if (bend.dot(poleDirection) < 0) bend.negate();
  const upperDirection = direction
    .clone()
    .multiplyScalar(Math.cos(bendAngle))
    .addScaledVector(bend, Math.sin(bendAngle));
  const elbowPosition = origin.clone().addScaledVector(upperDirection, UPPER_ARM);
  const foreDirection = target.clone().sub(elbowPosition).normalize();
  alignBone(shoulder, upperDirection, poleDirection);
  const inverse = shoulder.quaternion.clone().invert();
  alignBone(
    elbow,
    foreDirection.clone().applyQuaternion(inverse),
    poleDirection.clone().normalize().applyQuaternion(inverse),
  );
}

function buildLeg(rig, materials, side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.115, 0.89, 0);
  rig.add(hip);
  put(hip, new THREE.BoxGeometry(0.18, THIGH, 0.18), materials.pants, 0, -THIGH / 2, 0);
  put(hip, new THREE.BoxGeometry(0.2, 0.04, 0.2), materials.belt, 0, -0.06, 0.02);

  const cargo = put(
    hip,
    new THREE.BoxGeometry(0.11, 0.16, 0.08),
    materials.pantsDark,
    side * 0.09,
    -0.2,
    0.035,
  );
  cargo.rotation.z = side * -0.08;
  put(hip, new THREE.BoxGeometry(0.07, 0.025, 0.012), materials.vestDark, side * 0.09, -0.14, 0.08);

  const knee = new THREE.Group();
  knee.position.set(0, -THIGH + 0.01, 0);
  hip.add(knee);
  put(knee, new THREE.BoxGeometry(0.17, SHIN, 0.17), materials.pants, 0, -SHIN / 2, 0);
  put(knee, new THREE.BoxGeometry(0.18, 0.11, 0.035), materials.pantsDark, 0, -0.03, 0.09);

  const ankle = new THREE.Group();
  ankle.position.set(0, -SHIN + 0.015, 0);
  knee.add(ankle);
  put(ankle, new THREE.BoxGeometry(0.14, 0.17, 0.15), materials.boot, 0, -0.015, 0.01);
  put(ankle, new THREE.BoxGeometry(0.145, 0.08, 0.28), materials.boot, 0, -0.075, 0.08);
  put(ankle, new THREE.BoxGeometry(0.15, 0.025, 0.3), materials.bootSole, 0, -0.12, 0.08);
  put(ankle, new THREE.BoxGeometry(0.06, 0.012, 0.13), materials.metal, 0, 0.02, 0.17);
  mergeStaticMeshes(hip, { direct: true });
  mergeStaticMeshes(knee, { direct: true });
  mergeStaticMeshes(ankle, { direct: true });

  return { hip, knee, ankle };
}

function buildTorso(chest, materials) {
  put(chest, new THREE.BoxGeometry(0.38, 0.18, 0.24), materials.shirt, 0, 0.91, 0);
  put(chest, new THREE.BoxGeometry(0.43, 0.32, 0.26), materials.shirt, 0, 1.14, 0);
  put(chest, new THREE.BoxGeometry(0.38, 0.07, 0.25), materials.shirt, 0, 1.34, 0);

  // 头套和躯干之间的衬衫领口/脖子，避免头部像悬空一样直接接在背心上。
  put(chest, new THREE.CylinderGeometry(0.08, 0.095, 0.09, 14), materials.shirt, 0, 1.42, 0);

  // 背心前后片和肩带。
  put(chest, new THREE.BoxGeometry(0.42, 0.37, 0.075), materials.vest, 0, 1.2, 0.15);
  put(chest, new THREE.BoxGeometry(0.4, 0.35, 0.055), materials.vestDark, 0, 1.2, -0.15);
  for (const side of [-1, 1]) {
    const strap = put(chest, new THREE.BoxGeometry(0.055, 0.36, 0.05), materials.vest, side * 0.15, 1.27, 0.03);
    strap.rotation.z = side * -0.08;
  }

  // 衣领、腰带和胸前四个弹匣袋。
  put(chest, new THREE.BoxGeometry(0.12, 0.06, 0.03), materials.shirt, -0.085, 1.4, 0.11, 0.2, 0, -0.2);
  put(chest, new THREE.BoxGeometry(0.12, 0.06, 0.03), materials.shirt, 0.085, 1.4, 0.11, -0.2, 0, 0.2);
  put(chest, new THREE.BoxGeometry(0.41, 0.055, 0.27), materials.belt, 0, 0.94, 0.01);
  put(chest, new THREE.BoxGeometry(0.07, 0.07, 0.03), materials.buckle, 0, 0.94, 0.15);
  for (const x of [-0.16, -0.055, 0.055, 0.16]) {
    put(chest, new THREE.BoxGeometry(0.085, 0.11, 0.07), materials.pouch, x, 1.12, 0.205);
    put(chest, new THREE.BoxGeometry(0.06, 0.018, 0.012), materials.buckle, x, 1.16, 0.243);
  }
  for (const side of [-1, 1]) {
    put(chest, new THREE.BoxGeometry(0.1, 0.16, 0.09), materials.pouch, side * 0.235, 0.99, 0.03);
    put(chest, new THREE.BoxGeometry(0.07, 0.018, 0.012), materials.buckle, side * 0.235, 1.035, 0.08);
  }
  mergeStaticMeshes(chest);
}

function buildHead(chest, materials) {
  const head = new THREE.Group();
  chest.add(head);
  const face = put(head, new THREE.SphereGeometry(0.16, 24, 18), materials.balaclava, 0, 1.7, 0.01);
  face.scale.set(0.95, 1.12, 0.94);

  // 面罩开口：深色底、裸露的眼睛和嘴，保持参考图的轮廓识别度。
  put(head, new THREE.BoxGeometry(0.235, 0.105, 0.018), materials.faceOpening, 0, 1.71, 0.145);
  for (const side of [-1, 1]) {
    put(head, new THREE.BoxGeometry(0.075, 0.035, 0.012), materials.skin, side * 0.062, 1.725, 0.158);
    put(head, new THREE.SphereGeometry(0.012, 10, 8), materials.eye, side * 0.062, 1.725, 0.169);
  }
  put(head, new THREE.BoxGeometry(0.07, 0.028, 0.014), materials.skin, 0, 1.635, 0.158);
  put(head, new THREE.BoxGeometry(0.09, 0.022, 0.012), materials.balaclavaDark, 0, 1.61, 0.157);
  put(head, new THREE.BoxGeometry(0.16, 0.025, 0.02), materials.balaclava, 0, 1.855, 0.02);
  mergeStaticMeshes(head);
}

function buildPistol(parent, materials) {
  const weapon = new THREE.Group();
  weapon.position.set(-0.12, 1.04, 0.28);
  weapon.rotation.x = 0.28;
  parent.add(weapon);
  put(weapon, new THREE.BoxGeometry(0.085, 0.09, 0.27), materials.pistol, 0, 0.04, 0.12);
  put(weapon, new THREE.BoxGeometry(0.07, 0.025, 0.25), materials.metal, 0, 0.095, 0.12);
  put(weapon, new THREE.BoxGeometry(0.062, 0.19, 0.07), materials.pistol, 0, -0.095, 0.02, -0.22);
  put(weapon, new THREE.BoxGeometry(0.07, 0.025, 0.07), materials.pistolDark, 0, -0.19, -0.005);
  put(weapon, new THREE.BoxGeometry(0.02, 0.055, 0.08), materials.metal, 0, 0.065, 0.045);

  const grip = new THREE.Object3D();
  grip.position.set(0, -0.12, 0.04);
  weapon.add(grip);
  const support = new THREE.Object3D();
  // 支撑手落在枪身后段，保证从左肩到枪身的距离自然可达。
  support.position.set(0.14, 0.015, 0.05);
  weapon.add(support);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.04, 0.3);
  weapon.add(muzzle);
  mergeStaticMeshes(weapon, { direct: true });
  return { weapon, grip, support, muzzle };
}

function buildArms(chest, materials, pistol = null) {
  const armed = Boolean(pistol);
  let gripTarget;
  let supportTarget;
  if (armed) {
    chest.updateMatrixWorld(true);
    gripTarget = chest.worldToLocal(pistol.grip.getWorldPosition(new THREE.Vector3()));
    supportTarget = chest.worldToLocal(pistol.support.getWorldPosition(new THREE.Vector3()));
  }

  function arm(side, target, pole) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.28, 1.34, -0.005);
    chest.add(shoulder);
    put(shoulder, new THREE.BoxGeometry(0.14, UPPER_ARM + 0.035, 0.14), materials.shirt, 0, -UPPER_ARM / 2, 0);

    const elbow = new THREE.Group();
    elbow.position.set(0, -UPPER_ARM, 0);
    shoulder.add(elbow);
    put(elbow, new THREE.BoxGeometry(0.12, 0.05, 0.13), materials.glove, 0, 0.015, 0);
    put(elbow, new THREE.BoxGeometry(0.115, FOREARM, 0.115), materials.skin, 0, -FOREARM / 2, 0);
    if (armed) poseArm(shoulder, elbow, target, pole);
    put(elbow, new THREE.BoxGeometry(0.12, 0.08, 0.12), materials.glove, 0, -FOREARM + 0.02, 0);
    mergeStaticMeshes(shoulder, { direct: true });
    mergeStaticMeshes(elbow, { direct: true });
    return { shoulder, elbow };
  }

  const right = armed
    ? arm(-1, gripTarget, new THREE.Vector3(-0.9, 1.02, -0.16))
    : arm(-1);
  const left = armed
    ? arm(1, supportTarget, new THREE.Vector3(0.9, 1.1, -0.18))
    : arm(1);
  return { right, left };
}

// ---------- CT 警方造型 ----------
// 与匪方共用同一套骨骼尺寸和动画接口，但轮廓和配色完全不同：
// 深蓝制服 + 黑色战术背心、带护目镜和耳罩的防弹头盔、护膝、胸前 POLICE 识别牌、双手持卡宾枪。

function buildCtLeg(rig, materials, side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.115, 0.89, 0);
  rig.add(hip);
  put(hip, new THREE.BoxGeometry(0.185, THIGH, 0.185), materials.pants, 0, -THIGH / 2, 0);
  put(hip, new THREE.BoxGeometry(0.2, 0.04, 0.2), materials.belt, 0, -0.06, 0.02);
  // 大腿侧袋 / 枪套
  put(hip, new THREE.BoxGeometry(0.085, 0.15, 0.075), materials.pantsDark, side * 0.1, -0.2, 0.03);
  put(hip, new THREE.BoxGeometry(0.06, 0.02, 0.012), materials.buckle, side * 0.1, -0.135, 0.075);

  const knee = new THREE.Group();
  knee.position.set(0, -THIGH + 0.01, 0);
  hip.add(knee);
  put(knee, new THREE.BoxGeometry(0.17, SHIN, 0.17), materials.pants, 0, -SHIN / 2, 0);
  // 黑色护膝：正面鼓起的护垫 + 上下绑带
  const pad = put(knee, new THREE.SphereGeometry(0.065, 14, 12), materials.pad, 0, 0.0, 0.08);
  pad.scale.set(1.15, 1.3, 0.62);
  put(knee, new THREE.BoxGeometry(0.16, 0.1, 0.03), materials.pad, 0, 0, 0.092);
  put(knee, new THREE.BoxGeometry(0.175, 0.022, 0.02), materials.belt, 0, 0.065, 0.075);
  put(knee, new THREE.BoxGeometry(0.175, 0.022, 0.02), materials.belt, 0, -0.065, 0.075);

  const ankle = new THREE.Group();
  ankle.position.set(0, -SHIN + 0.015, 0);
  knee.add(ankle);
  put(ankle, new THREE.BoxGeometry(0.145, 0.17, 0.155), materials.boot, 0, -0.015, 0.01);
  put(ankle, new THREE.BoxGeometry(0.15, 0.08, 0.29), materials.boot, 0, -0.075, 0.085);
  put(ankle, new THREE.BoxGeometry(0.155, 0.025, 0.31), materials.bootSole, 0, -0.12, 0.085);
  put(ankle, new THREE.BoxGeometry(0.16, 0.05, 0.17), materials.pantsDark, 0, 0.045, 0.005);
  mergeStaticMeshes(hip, { direct: true });
  mergeStaticMeshes(knee, { direct: true });
  mergeStaticMeshes(ankle, { direct: true });

  return { hip, knee, ankle };
}

function buildCtTorso(body, materials) {
  // 深蓝制服躯干
  put(body, new THREE.BoxGeometry(0.38, 0.18, 0.24), materials.uniform, 0, 0.91, 0);
  put(body, new THREE.BoxGeometry(0.44, 0.32, 0.27), materials.uniform, 0, 1.14, 0);
  put(body, new THREE.BoxGeometry(0.4, 0.07, 0.25), materials.uniform, 0, 1.34, 0);
  put(body, new THREE.CylinderGeometry(0.08, 0.095, 0.09, 14), materials.uniformDark, 0, 1.42, 0);

  // 黑色战术背心：前后防弹板、肩带和侧腰束带
  put(body, new THREE.BoxGeometry(0.43, 0.36, 0.085), materials.vest, 0, 1.2, 0.155);
  put(body, new THREE.BoxGeometry(0.41, 0.34, 0.055), materials.vestDark, 0, 1.2, -0.15);
  for (const side of [-1, 1]) {
    const strap = put(body, new THREE.BoxGeometry(0.06, 0.34, 0.045), materials.vest, side * 0.15, 1.27, 0.04);
    strap.rotation.z = side * -0.08;
    put(body, new THREE.BoxGeometry(0.03, 0.26, 0.24), materials.vestDark, side * 0.22, 1.14, 0);
    // 加宽的护肩，和匪方窄肩轮廓拉开差距
    const shoulderPad = put(body, new THREE.SphereGeometry(0.085, 12, 10), materials.vest, side * 0.285, 1.37, 0);
    shoulderPad.scale.set(1, 0.9, 1.05);
  }

  // 胸前挂载：MOLLE 横条、三只弹匣包、胸前识别牌
  for (let i = 0; i < 3; i++) {
    put(body, new THREE.BoxGeometry(0.36, 0.018, 0.014), materials.vestDark, 0, 1.03 + i * 0.04, 0.2);
  }
  for (const x of [-0.13, 0, 0.13]) {
    put(body, new THREE.BoxGeometry(0.105, 0.12, 0.06), materials.pouch, x, 1.1, 0.215);
    put(body, new THREE.BoxGeometry(0.08, 0.02, 0.012), materials.buckle, x, 1.145, 0.25);
  }
  put(body, new THREE.PlaneGeometry(0.16, 0.064), materials.plate, 0, 1.32, 0.199);
  // 左肩电台与天线
  put(body, new THREE.BoxGeometry(0.06, 0.11, 0.045), materials.vestDark, 0.18, 1.37, 0.16);
  put(body, new THREE.CylinderGeometry(0.008, 0.008, 0.13, 8), materials.vestDark, 0.18, 1.49, 0.16);
  // 腰包与腰带
  put(body, new THREE.BoxGeometry(0.08, 0.13, 0.08), materials.pouch, -0.235, 1.0, 0.02);
  put(body, new THREE.BoxGeometry(0.42, 0.055, 0.27), materials.belt, 0, 0.955, 0.01);
  put(body, new THREE.BoxGeometry(0.07, 0.07, 0.03), materials.buckle, 0, 0.955, 0.15);
  mergeStaticMeshes(body);
}

function buildCtHead(chest, materials) {
  const head = new THREE.Group();
  chest.add(head);
  const mask = put(head, new THREE.SphereGeometry(0.155, 24, 18), materials.mask, 0, 1.7, 0.01);
  mask.scale.set(0.95, 1.1, 0.94);

  // 防弹头盔：半球盔壳 + 前檐 + 两侧导轨
  const shell = put(
    head,
    new THREE.SphereGeometry(0.168, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    materials.helmet,
    0,
    1.725,
    -0.005,
  );
  shell.scale.set(1.04, 0.98, 1.06);
  put(head, new THREE.BoxGeometry(0.24, 0.028, 0.09), materials.helmet, 0, 1.752, 0.135, 0.18, 0, 0);
  for (const side of [-1, 1]) {
    put(head, new THREE.BoxGeometry(0.02, 0.05, 0.16), materials.vestDark, side * 0.17, 1.735, 0.0);
    // 耳罩
    const ear = put(head, new THREE.SphereGeometry(0.05, 14, 12), materials.helmet, side * 0.148, 1.68, 0.015);
    ear.scale.set(0.65, 1.05, 0.95);
  }

  // 黑色护目镜（蓝色反光镜片）与下半脸面罩
  put(head, new THREE.BoxGeometry(0.22, 0.09, 0.04), materials.visorFrame, 0, 1.69, 0.135);
  put(head, new THREE.BoxGeometry(0.19, 0.06, 0.025), materials.visor, 0, 1.69, 0.158);
  put(head, new THREE.BoxGeometry(0.14, 0.012, 0.012), materials.shine, 0, 1.705, 0.172);
  put(head, new THREE.BoxGeometry(0.14, 0.08, 0.05), materials.mask, 0, 1.6, 0.13);
  put(head, new THREE.BoxGeometry(0.09, 0.03, 0.02), materials.vestDark, 0, 1.6, 0.158);
  // 通话耳麦
  put(head, new THREE.BoxGeometry(0.016, 0.016, 0.1), materials.visorFrame, 0.12, 1.615, 0.12, 0.2, 0.5, 0);
  put(head, new THREE.SphereGeometry(0.018, 8, 6), materials.visorFrame, 0.08, 1.6, 0.168);
  mergeStaticMeshes(head);
}

function buildCtRifle(parent, materials) {
  const weapon = new THREE.Group();
  weapon.position.set(0.06, 1.12, 0.14);
  parent.add(weapon);

  // 枪管沿局部 +Z：机匣、导轨、护木、枪管、制退器
  put(weapon, new THREE.BoxGeometry(0.07, 0.1, 0.34), materials.rifle, 0, 0.03, 0.1);
  put(weapon, new THREE.BoxGeometry(0.06, 0.028, 0.3), materials.metal, 0, 0.088, 0.11);
  put(weapon, new THREE.BoxGeometry(0.062, 0.07, 0.26), materials.rifleDark, 0, 0.035, 0.34);
  for (let i = 0; i < 4; i++) {
    put(weapon, new THREE.BoxGeometry(0.066, 0.008, 0.022), materials.rifle, 0, 0.035, 0.25 + i * 0.055);
  }
  put(weapon, new THREE.BoxGeometry(0.07, 0.018, 0.05), materials.accent, 0, 0.035, 0.225);
  const barrel = put(weapon, new THREE.CylinderGeometry(0.013, 0.013, 0.2, 8), materials.metal, 0, 0.04, 0.56);
  barrel.rotation.x = Math.PI / 2;
  put(weapon, new THREE.BoxGeometry(0.036, 0.036, 0.075), materials.rifleDark, 0, 0.04, 0.69);
  // 枪托与托底
  put(weapon, new THREE.BoxGeometry(0.055, 0.085, 0.22), materials.rifleDark, 0, 0.02, -0.14);
  put(weapon, new THREE.BoxGeometry(0.065, 0.12, 0.035), materials.rifle, 0, 0.005, -0.25);
  // 握把、弹匣、扳机护圈
  put(weapon, new THREE.BoxGeometry(0.05, 0.12, 0.06), materials.rifleDark, 0, -0.065, 0.015, 0.3, 0, 0);
  put(weapon, new THREE.BoxGeometry(0.048, 0.2, 0.075), materials.rifleDark, 0, -0.095, 0.16, -0.18, 0, 0);
  put(weapon, new THREE.BoxGeometry(0.05, 0.04, 0.08), materials.rifle, 0, -0.19, 0.175, -0.18, 0, 0);
  put(weapon, new THREE.BoxGeometry(0.052, 0.012, 0.06), materials.metal, 0, -0.02, 0.085);
  // 顶部瞄具：外壳 + 蓝色镜片
  put(weapon, new THREE.BoxGeometry(0.055, 0.055, 0.11), materials.rifleDark, 0, 0.125, 0.15);
  put(weapon, new THREE.BoxGeometry(0.045, 0.03, 0.012), materials.visor, 0, 0.13, 0.207);

  const grip = new THREE.Object3D();
  grip.position.set(0, -0.075, 0.02);
  weapon.add(grip);
  const support = new THREE.Object3D();
  support.position.set(0, -0.03, 0.24);
  weapon.add(support);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.04, 0.74);
  weapon.add(muzzle);
  mergeStaticMeshes(weapon, { direct: true });
  return { weapon, grip, support, muzzle };
}

function buildCtArms(chest, materials, weapon = null) {
  const armed = Boolean(weapon);
  let gripTarget;
  let supportTarget;
  if (armed) {
    chest.updateMatrixWorld(true);
    gripTarget = chest.worldToLocal(weapon.grip.getWorldPosition(new THREE.Vector3()));
    supportTarget = chest.worldToLocal(weapon.support.getWorldPosition(new THREE.Vector3()));
  }

  function arm(side, target, pole) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.29, 1.34, -0.005);
    chest.add(shoulder);
    put(shoulder, new THREE.BoxGeometry(0.145, UPPER_ARM + 0.04, 0.145), materials.uniform, 0, -UPPER_ARM / 2, 0);
    put(shoulder, new THREE.BoxGeometry(0.016, 0.055, 0.075), materials.accent, side * 0.075, -0.1, 0);

    const elbow = new THREE.Group();
    elbow.position.set(0, -UPPER_ARM, 0);
    shoulder.add(elbow);
    put(elbow, new THREE.BoxGeometry(0.13, 0.05, 0.135), materials.pad, 0, 0.015, 0);
    put(elbow, new THREE.BoxGeometry(0.12, FOREARM, 0.12), materials.uniformDark, 0, -FOREARM / 2, 0);
    if (armed) poseArm(shoulder, elbow, target, pole);
    put(elbow, new THREE.BoxGeometry(0.125, 0.085, 0.125), materials.glove, 0, -FOREARM + 0.02, 0);
    mergeStaticMeshes(shoulder, { direct: true });
    mergeStaticMeshes(elbow, { direct: true });
    return { shoulder, elbow };
  }

  const right = armed
    ? arm(-1, gripTarget, new THREE.Vector3(-0.9, 1.02, -0.16))
    : arm(-1);
  const left = armed
    ? arm(1, supportTarget, new THREE.Vector3(0.9, 1.1, -0.18))
    : arm(1);
  return { right, left };
}

const textureSet = {
  shirt: plaidTexture(),
  pants: camoTexture(),
  balaclava: balaclavaTexture(),
};

const materialSets = new Map();
function createMaterials() {
  if (materialSets.has('default')) return materialSets.get('default');
  const materials = {
    shirt: mat(RED_SHIRT, { map: textureSet.shirt, roughness: 0.95 }),
    pants: mat(0x59603a, { map: textureSet.pants, roughness: 0.95 }),
    pantsDark: mat(0x3c4327, { map: textureSet.pants, roughness: 0.96 }),
    balaclava: mat(OLIVE, { map: textureSet.balaclava, roughness: 1 }),
    balaclavaDark: mat(OLIVE_DARK, { roughness: 1 }),
    faceOpening: mat(0x17130f, { roughness: 1 }),
    eye: mat(0x14110c, { roughness: 0.35 }),
    skin: mat(SKIN, { roughness: 0.85 }),
    vest: mat(VEST, { roughness: 0.9 }),
    vestDark: mat(VEST_DARK, { roughness: 0.92 }),
    pouch: mat(0x4a522e, { roughness: 0.93 }),
    belt: mat(0x242b1b, { roughness: 0.9 }),
    buckle: mat(0x71745e, { roughness: 0.48, metalness: 0.45 }),
    glove: mat(GLOVE, { roughness: 0.72 }),
    boot: mat(BOOT, { roughness: 0.78 }),
    bootSole: mat(BOOT_SOLE, { roughness: 0.9 }),
    metal: mat(METAL, { roughness: 0.35, metalness: 0.7 }),
    pistol: mat(0x242825, { roughness: 0.4, metalness: 0.5 }),
    pistolDark: mat(0x111412, { roughness: 0.5, metalness: 0.3 }),
  };
  materialSets.set('default', materials);
  return materials;
}

let ctTextureSet = null;
function ctTextures() {
  if (!ctTextureSet) {
    ctTextureSet = {
      uniform: ctUniformTexture(),
      pants: ctPantsTexture(),
      plate: ctPlateTexture(),
    };
  }
  return ctTextureSet;
}

function createCtMaterials() {
  if (materialSets.has('ct')) return materialSets.get('ct');
  const textures = ctTextures();
  const materials = {
    uniform: mat(0x3d66ad, { map: textures.uniform, roughness: 0.92 }),
    uniformDark: mat(0x2b4b80, { map: textures.uniform, roughness: 0.94 }),
    pants: mat(0x31558e, { map: textures.pants, roughness: 0.94 }),
    pantsDark: mat(0x1e3354, { roughness: 0.94 }),
    vest: mat(0x262c34, { roughness: 0.86 }),
    vestDark: mat(0x171b21, { roughness: 0.9 }),
    pouch: mat(0x2e353e, { roughness: 0.9 }),
    belt: mat(0x14171c, { roughness: 0.88 }),
    buckle: mat(0x7d8794, { roughness: 0.42, metalness: 0.55 }),
    glove: mat(0x14171a, { roughness: 0.72 }),
    boot: mat(0x111418, { roughness: 0.7 }),
    bootSole: mat(0x07080a, { roughness: 0.92 }),
    pad: mat(0x1e232a, { roughness: 0.68 }),
    helmet: mat(0x222831, { roughness: 0.45, metalness: 0.32 }),
    mask: mat(0x171b20, { roughness: 0.95 }),
    visorFrame: mat(0x0b0d10, { roughness: 0.5 }),
    visor: mat(0x3c86b4, { roughness: 0.12, metalness: 0.65, emissive: 0x1a5f88, emissiveIntensity: 0.55 }),
    shine: mat(0xa9d6ee, { roughness: 0.1, metalness: 0.3, emissive: 0x5f9fc4, emissiveIntensity: 0.5 }),
    skin: mat(SKIN, { roughness: 0.85 }),
    metal: mat(METAL, { roughness: 0.35, metalness: 0.7 }),
    rifle: mat(0x3d454f, { roughness: 0.42, metalness: 0.55 }),
    rifleDark: mat(0x20252b, { roughness: 0.48, metalness: 0.45 }),
    accent: mat(0x2f7cc4, { roughness: 0.4, metalness: 0.4 }),
    plate: mat(0xffffff, { map: textures.plate, roughness: 0.6 }),
  };
  materialSets.set('ct', materials);
  return materials;
}

export function createCsT({ armed = false, side = 'attack', atlasCache = null } = {}) {
  const ct = side === 'defense' || side === 'ct';
  const group = new THREE.Group();
  group.scale.setScalar(CHAR_SCALE);
  const rig = new THREE.Group();
  const chest = new THREE.Group();
  const body = new THREE.Group();
  group.add(rig);
  rig.add(chest);
  // 躯干略微上提，让衣领贴近头部，同时保持脚底和头部高度不变。
  body.position.y = 0.055;
  chest.add(body);

  const materials = ct ? createCtMaterials() : createMaterials();
  const legL = ct ? buildCtLeg(rig, materials, -1) : buildLeg(rig, materials, -1);
  const legR = ct ? buildCtLeg(rig, materials, 1) : buildLeg(rig, materials, 1);
  if (ct) {
    buildCtTorso(body, materials);
    buildCtHead(chest, materials);
  } else {
    buildTorso(body, materials);
    buildHead(chest, materials);
  }
  const weapon = armed ? (ct ? buildCtRifle(body, materials) : buildPistol(body, materials)) : null;
  const arms = ct ? buildCtArms(body, materials, weapon) : buildArms(body, materials, weapon);
  // CT 卡宾枪的静止位置与匪方手枪不同，动画按阵营还原。
  const restWeaponX = ct ? 0.02 : 0.28;
  const restWeaponZ = ct ? 0.14 : 0.28;
  const kickDistance = ct ? 0.03 : 0.018;

  let phase = 0;
  let swing = 0;
  let time = 0;
  let aimPitch = 0;
  let kick = 0;

  const skin = bakeRiggedCharacter(group, { atlasCache });

  function update(dt, moving = false) {
    time += dt;
    const targetSwing = moving ? 0.58 : 0;
    swing += (targetSwing - swing) * Math.min(dt * 10, 1);
    if (moving) phase += dt * 9;
    const stride = Math.sin(phase) * swing;
    const bend = (value) => Math.max(0, value) * 0.75;
    const kneeL = bend(stride);
    const kneeR = bend(-stride);
    legL.hip.rotation.x = stride;
    legR.hip.rotation.x = -stride;
    legL.knee.rotation.x = kneeL;
    legR.knee.rotation.x = kneeR;
    legL.ankle.rotation.x = -(stride + kneeL);
    legR.ankle.rotation.x = -(-stride + kneeR);

    const bob = moving
      ? Math.abs(Math.cos(phase)) * 0.028 * (swing / 0.58)
      : (Math.sin(time * 1.6) * 0.5 + 0.5) * 0.006;
    chest.position.y = bob;
    chest.rotation.y = stride * 0.08;
    if (weapon) {
      weapon.weapon.rotation.x = restWeaponX + aimPitch;
      weapon.weapon.position.z = restWeaponZ - kick * kickDistance;
      kick = Math.max(0, kick - dt * 7);
    }
    if (skin) skin.update();
  }

  function setAimPitch(value) {
    aimPitch = THREE.MathUtils.clamp(value, -0.45, 0.5);
  }

  function resetAnimation() {
    phase = 0;
    swing = 0;
    time = 0;
    aimPitch = 0;
    kick = 0;
    legL.hip.rotation.set(0, 0, 0);
    legR.hip.rotation.set(0, 0, 0);
    legL.knee.rotation.set(0, 0, 0);
    legR.knee.rotation.set(0, 0, 0);
    legL.ankle.rotation.set(0, 0, 0);
    legR.ankle.rotation.set(0, 0, 0);
    chest.position.y = 0;
    chest.rotation.y = 0;
    if (weapon) {
      weapon.weapon.rotation.x = restWeaponX;
      weapon.weapon.position.z = restWeaponZ;
    }
    if (skin) skin.update();
  }

  function recoil() {
    kick = 1;
  }

  function muzzleWorld(out) {
    if (weapon) {
      weapon.muzzle.getWorldPosition(out);
      return out;
    }
    group.updateMatrixWorld(true);
    group.localToWorld(out.set(0, 1.3, 0.28));
    return out;
  }

  return {
    group,
    update,
    resetAnimation,
    setAimPitch,
    recoil,
    muzzleWorld,
    armed,
    side: ct ? 'defense' : 'attack',
    rig,
    chest,
    body,
    legL,
    legR,
    arms,
    weapon,
    // 旧字段名沿用：armed 时为当前阵营的武器锚点组。
    pistol: weapon,
    skin,
  };
}

// 语义化别名，方便其他地图按“恐怖分子”角色来引用。
export const createTerrorist = createCsT;
// 语义化别名，按“反恐精英”角色引用。
export const createCounterTerrorist = (options = {}) => createCsT({ ...options, side: 'defense' });
