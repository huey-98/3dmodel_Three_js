// 道具层：CS2 点位掩体。箱堆/车/沙袋/脚手架/灯火/包点喷图。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A_PLAT_Y, ADOOR_N_Z, ADOOR_S_Z, B_Y, CT_Y, PIT_Y, B2_Y, B1_Y, B2_CEIL_Y, MID_Y, T_Y, LONG_Y, NS_INSERT } from '../layout.js';

const PALMS = [
  [22.4, 12.9, A_PLAT_Y],
  [32.15, ADOOR_S_Z + 2.4, LONG_Y],   // A 门南脸外，对照空地外立面右侧棕榈
];
const BARRELS = [
  [35, 14, LONG_Y + (A_PLAT_Y - LONG_Y) / 8], [35, 13, LONG_Y + (A_PLAT_Y - LONG_Y) * 3 / 16], [12, 10, CT_Y],
  [-31, 44, B2_Y], [-19, 30.6, B1_Y], [-20.2, 31.2, B1_Y],
  [33.15, ADOOR_N_Z - 1.65, LONG_Y],  // A 门北脸外，对照北门外左侧油桶
];
const LAMPS = [
  { x: -30, y: B2_CEIL_Y - 0.5, z: 38 }, // 吊杆上端接抬高后的 B2 顶板
  { x: -16, y: 2.55, z: 33 },          // B1 顶板下吊灯（顶板底 2.8）
  { x: -20.5, y: 2.55, z: 37.5 },
  { x: -4, y: 3.9, z: 28, g: MID_Y },
  // 警家南出口外原灯柱 (18,2.4,18) 已按要求清走
  // A 包点字母旁原灯柱 (40, A_PLAT_Y+2.4, 10) 已按要求清走
  { x: 43, y: 4.4, z: 40, g: LONG_Y },
  { x: -23, y: T_Y + 3.4, z: 62 + NS_INSERT, g: T_Y },
];

const BARREL_GEO = new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12);
const LAMP_GEO = new THREE.BoxGeometry(0.5, 0.34, 0.5);
const CAR_BODY_GEO = new THREE.BoxGeometry(1.9, 0.7, 4.4);
const CAR_CABIN_GEO = new THREE.BoxGeometry(1.7, 0.62, 2.2);
const CAR_WHEEL_GEO = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10);
// 从冠心沿局部 +Z 展开，叶尖下垂，两端收窄。
const FROND_GEO = new THREE.PlaneGeometry(1, 1, 2, 10);
const blade = FROND_GEO.attributes.position;
for (let i = 0; i < blade.count; i++) {
  const t = 0.5 - blade.getY(i);
  const x = blade.getX(i);
  blade.setXYZ(i, x * (0.04 + Math.sin(Math.PI * t) * 0.86),
    Math.sin(t * Math.PI * 0.93) * 0.95 - 0.22 * t - Math.abs(x) * 0.19, t * 2.85);
}
FROND_GEO.computeVertexNormals();
const NUT_GEO = new THREE.SphereGeometry(0.22, 8, 6);
const B_CAR_GLASS = new THREE.MeshStandardMaterial({ color: 0x38545a, roughness: 0.38, metalness: 0.18 });
const B_CAR_LAMP = new THREE.MeshStandardMaterial({ color: 0xd6c99c, roughness: 0.55, metalness: 0.08 });

export function buildProps(ctx) {
  const { kit, box, solid, crate, whiteBlueCrate, group } = ctx;

  const letterGeo = new THREE.PlaneGeometry(7, 7);
  const decalA = new THREE.Mesh(letterGeo, kit.letter);
  decalA.rotation.x = -Math.PI / 2; decalA.position.set(28, A_PLAT_Y + 0.03, 8); group.add(decalA);
  const groundLetterB = kit.letterB.clone();
  groundLetterB.color.set(0xb87959);
  const decalB = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 4.1), groundLetterB);
  decalB.rotation.x = -Math.PI / 2; decalB.position.set(-19, B_Y + 0.035, 14); group.add(decalB);

  // A 包点三个白箱蓝顶。A 字 7×7 在 (28,8)：左缘 x=24.5，右下角 (31.5,11.5)
  whiteBlueCrate(1.55, 24.5, 6.5, A_PLAT_Y);   // 左边，盖住方框左缘北段
  whiteBlueCrate(1.55, 24.5, 8.15, A_PLAT_Y);  // 左边，盖住方框左缘南段
  whiteBlueCrate(1.55, 30.95, 10.95, A_PLAT_Y); // 右下角

  // 白车靠 B 洞东侧的南墙停放，车头朝向洞口。
  addCar(ctx, -28.65, 20.72, B_Y, -Math.PI / 2, true);
  woodFence(ctx, -13, 18, B_Y, 6);

  // B1 底层掩体：从中门沿通道望进去有东西读深度，靠旋转楼梯一侧留出通路
  crate(1.4, -14.4, 38.6, B1_Y);
  crate(1.1, -15.9, 38.9, B1_Y);
  box(0.3, 2.2, 0.3, kit.beam, -21.6, B1_Y + 1.1, 29.2);

  addCar(ctx, 43.5, 34, LONG_Y, 0.15);
  addCar(ctx, 23.5, 71 + NS_INSERT, LONG_Y, 0.35);
  crate(1.5, 37.2, 66 + NS_INSERT, PIT_Y);
  // 匪家：蓝集装箱、旗子、棕榈与箱堆已按要求清走

  const crownGeos = [];
  for (const [x, z, y] of PALMS) addPalm(ctx, x, z, y, crownGeos);
  finishPalmCrowns(ctx, crownGeos);

  for (const [x, z, y] of BARRELS) {
    const barrel = new THREE.Mesh(BARREL_GEO, kit.blue);
    barrel.position.set(x, y + 0.52, z);
    barrel.castShadow = true; barrel.receiveShadow = true; group.add(barrel);
    solid(x - 0.42, x + 0.42, z - 0.42, z + 0.42);
  }
  for (const lp of LAMPS) {
    const lamp = new THREE.Mesh(LAMP_GEO, kit.lampGlow);
    lamp.position.set(lp.x, lp.y, lp.z); group.add(lamp);
    // 吊灯仍挂 PointLight，世界组装后打进图集自发光再移除。灯柱只留自发光灯头。
    if (lp.g === undefined) {
      const light = new THREE.PointLight(0xffb060, 20, 13, 1.8);
      light.position.set(lp.x, lp.y - 0.4, lp.z); group.add(light);
      box(0.16, 0.5, 0.16, kit.mass, lp.x, lp.y + 0.42, lp.z);
    } else {
      box(0.14, lp.y - lp.g, 0.14, kit.mass, lp.x, (lp.y + lp.g) / 2, lp.z);
    }
  }
  // 中路电线杆：街宽收到 10 m 后东缘在 x=5（猫道西沿），杆子挪到街内免得顶穿猫道
  box(0.18, 6.4, 0.18, kit.mass, 2.4, MID_Y + 3.2, 48);
  box(0.5, 0.12, 1.6, kit.mass, 2.4, MID_Y + 6.5, 48);
}

function sandbagStack(ctx, x, z, y) {
  const { kit, box, platform } = ctx;
  box(2.4, 0.6, 0.9, kit.sandbag, x, y + 0.3, z);
  platform(x - 1.2, x + 1.2, z - 0.45, z + 0.45, y + 0.6, y);
}

function woodFence(ctx, x, z, y, len) {
  const { kit, box, solid } = ctx;
  // 上下木梁配竖板与间隔柱，碰撞仍沿用原外廓。
  box(len, 0.16, 0.2, kit.beam, x, y + 0.18, z);
  box(len, 0.16, 0.2, kit.beam, x, y + 1.02, z);
  for (let i = 1; i < 12; i++) {
    const px = x - len / 2 + i * len / 12;
    box(0.12, 0.72, 0.16, i % 3 === 0 ? kit.ochre : kit.wood, px, y + 0.59, z);
  }
  for (const px of [x - len / 2 + 0.1, x, x + len / 2 - 0.1]) box(0.2, 1.1, 0.2, kit.beam, px, y + 0.55, z);
  solid(x - len / 2, x + len / 2, z - 0.2, z + 0.2);
}

function addCar(ctx, x, z, y, yaw, bSite = false) {
  const { kit, group, solid } = ctx;
  const car = new THREE.Group();
  const body = new THREE.Mesh(CAR_BODY_GEO, kit.carBody);
  body.position.y = 0.62;
  const cabin = new THREE.Mesh(CAR_CABIN_GEO, kit.carBody);
  cabin.position.set(0, 1.2, -0.3);
  car.add(body, cabin);
  if (bSite) {
    const windshieldGeo = new THREE.PlaneGeometry(1.38, 0.3);
    const windshield = new THREE.Mesh(windshieldGeo, B_CAR_GLASS);
    windshield.position.set(0, 1.2, 0.806);
    const rearWindow = new THREE.Mesh(windshieldGeo, B_CAR_GLASS);
    rearWindow.position.set(0, 1.2, -1.406);
    rearWindow.rotation.y = Math.PI;
    car.add(windshield, rearWindow);
    const paneGeo = new THREE.PlaneGeometry(0.72, 0.28);
    const lampGeo = new THREE.PlaneGeometry(0.3, 0.13);
    for (const side of [-1, 1]) {
      const pane = new THREE.Mesh(paneGeo, B_CAR_GLASS);
      pane.rotation.y = side * Math.PI / 2;
      pane.position.set(side * 0.856, 1.2, -0.3);
      car.add(pane);
      const lamp = new THREE.Mesh(lampGeo, B_CAR_LAMP);
      lamp.position.set(side * 0.55, 0.76, 2.204);
      car.add(lamp);
    }
  }
  for (const [wx, wz] of [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]]) {
    const wheel = new THREE.Mesh(CAR_WHEEL_GEO, kit.carWheel);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(wx, 0.4, wz); car.add(wheel);
  }
  car.position.set(x, y, z); car.rotation.y = yaw; group.add(car);
  car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  const hx = 0.95 * c + 2.2 * s;
  const hz = 0.95 * s + 2.2 * c;
  solid(x - hx, x + hx, z - hz, z + hz);
}

function stampCrownPart(mesh, x, yCrown, z, seed, color, out) {
  mesh.updateWorldMatrix(true, false);
  const src = mesh.geometry;
  const geo = src.index ? src.toNonIndexed() : src.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  const n = geo.getAttribute('position').count;
  const seeds = new Float32Array(n);
  const pivots = new Float32Array(n * 3);
  const colors = new Float32Array(n * 3);
  seeds.fill(seed);
  for (let i = 0; i < n; i += 1) {
    pivots[i * 3] = x;
    pivots[i * 3 + 1] = yCrown;
    pivots[i * 3 + 2] = z;
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('aPalmSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aPalmPivot', new THREE.BufferAttribute(pivots, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.push(geo);
}

function addPalm(ctx, x, z, y, crownGeos) {
  const { kit, group, solid } = ctx;
  const palm = new THREE.Group();
  palm.position.set(x, y, z);
  const trunkH = 4.6 + Math.random() * 1.6;
  let ty = 0;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.26 - i * 0.03, 0.3 - i * 0.03, trunkH / 5, 8), kit.trunk);
    seg.position.set(Math.sin(i * 0.7) * 0.1, ty + trunkH / 10, 0);
    seg.rotation.z = Math.sin(i * 0.9) * 0.05; seg.castShadow = true; palm.add(seg);
    ty += trunkH / 5;
  }
  group.add(palm);
  solid(x - 0.4, x + 0.4, z - 0.4, z + 0.4);

  const yCrown = y + ty + 0.1;
  const seed = Math.random() * Math.PI * 2;
  for (let i = 0; i < 14; i++) {
    const frond = new THREE.Mesh(FROND_GEO);
    const pivot = new THREE.Group();
    pivot.position.set(x, yCrown, z);
    pivot.rotation.y = (i / 14) * Math.PI * 2;
    frond.scale.setScalar(i % 2 ? 0.85 : 1);
    frond.rotation.x = (i % 2 ? -0.58 : 0.07) + Math.random() * 0.16;
    // 门外树冠朝院墙的一侧收短，避免叶尖穿到坑内。
    if (x > 30 && Math.sin(pivot.rotation.y) > 0) {
      frond.scale.z = Math.min(frond.scale.z, 0.36 / Math.sin(pivot.rotation.y));
    }
    pivot.add(frond);
    stampCrownPart(frond, x, yCrown, z, seed, kit.leaf.color, crownGeos);
  }
  const nut = new THREE.Mesh(NUT_GEO);
  nut.position.set(x, yCrown - 0.1, z);
  stampCrownPart(nut, x, yCrown, z, seed, kit.trunk.color, crownGeos);
}

export function patchPalmWind(material, uTime) {
  material.customProgramCacheKey = () => 'dust2-palm-wind';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPalmTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aPalmSeed;
attribute vec3 aPalmPivot;
uniform float uPalmTime;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
{
  float ax = cos(uPalmTime * 0.7 + aPalmSeed) * 0.05;
  float az = sin(uPalmTime * 0.9 + aPalmSeed) * 0.06;
  float cx = cos(ax); float sx = sin(ax);
  float cz = cos(az); float sz = sin(az);
  vec3 n = objectNormal;
  n = vec3(n.x, n.y * cx - n.z * sx, n.y * sx + n.z * cx);
  objectNormal = vec3(n.x * cz - n.y * sz, n.x * sz + n.y * cz, n.z);
}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float ax = cos(uPalmTime * 0.7 + aPalmSeed) * 0.05;
  float az = sin(uPalmTime * 0.9 + aPalmSeed) * 0.06;
  float cx = cos(ax); float sx = sin(ax);
  float cz = cos(az); float sz = sin(az);
  vec3 p = transformed - aPalmPivot;
  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  transformed = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z) + aPalmPivot;
}`,
      );
  };
}

function finishPalmCrowns(ctx, crownGeos) {
  if (!crownGeos.length) return;
  const { group, animated } = ctx;
  const merged = mergeGeometries(crownGeos, false);
  for (const geo of crownGeos) geo.dispose();
  if (!merged) return;
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  if (merged.boundingSphere) merged.boundingSphere.radius += 0.25;

  const uTime = { value: 0 };
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
    vertexColors: true,
    side: THREE.DoubleSide,
    fog: true,
  });
  patchPalmWind(material, uTime);

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'dust2PalmCrowns';
  mesh.userData.noMerge = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.identity();
  group.add(mesh);
  animated.push({ kind: 'palm', uTime });
}

export function updateProps(animated, t) {
  for (const item of animated) {
    if (item.kind === 'palm' && item.uTime) item.uTime.value = t;
  }
}
