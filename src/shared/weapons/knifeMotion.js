import * as THREE from 'three';
import { samplePose } from './poseTrack.js';

// 爪子刀（Karambit）：弧形刀身、弧形握柄、柄尾安全指环，反握。
// 局部 +Z 从握柄指向刀身根部；刀身与握柄都朝 -Y 弯成钩，内弧（朝圆心）是刃口、外弧是刀背。
// 反握时指环靠近食指，刀身从小指一侧伸出，因此手的小指方向对齐局部 +Z。

const BLADE_RADIUS = 0.09;
const BLADE_SWEEP = 1.35;
const HANDLE_RADIUS = 0.16;
const HANDLE_SWEEP = 0.62;
const RING_OFFSET = 0.017;

// 圆心在 (y=-radius, z=0)：theta=0 位于原点、朝 +Z；theta 增大朝 -Y 弯。
function arcPoint(radius, theta) {
  return {
    y: -radius + radius * Math.cos(theta),
    z: radius * Math.sin(theta),
    ry: Math.cos(theta),
    rz: Math.sin(theta),
  };
}

function ringAt(point, section) {
  return {
    center: { x: 0, y: point.y, z: point.z },
    points: section.map(({ x, r }) => ({ x, y: point.y + point.ry * r, z: point.z + point.rz * r })),
  };
}

// 沿截面环逐段连成硬边几何：每个三角形都按"法线背离截面中心"定绕序，端盖按背离相邻截面定。
function sweepGeometry(rings) {
  const positions = [];
  const tri = (a, b, c, ref) => {
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (a.x + b.x + c.x) / 3 - ref.x;
    const my = (a.y + b.y + c.y) / 3 - ref.y;
    const mz = (a.z + b.z + c.z) / 3 - ref.z;
    if (nx * mx + ny * my + nz * mz < 0) positions.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
    else positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let i = 0; i < rings.length - 1; i += 1) {
    const from = rings[i];
    const to = rings[i + 1];
    const ref = {
      x: (from.center.x + to.center.x) / 2,
      y: (from.center.y + to.center.y) / 2,
      z: (from.center.z + to.center.z) / 2,
    };
    const count = from.points.length;
    for (let k = 0; k < count; k += 1) {
      const next = (k + 1) % count;
      tri(from.points[k], from.points[next], to.points[next], ref);
      tri(from.points[k], to.points[next], to.points[k], ref);
    }
  }
  const cap = (ring, ref) => {
    for (let k = 1; k < ring.points.length - 1; k += 1) {
      tri(ring.points[0], ring.points[k], ring.points[k + 1], ref);
    }
  };
  cap(rings[0], rings[1].center);
  cap(rings[rings.length - 1], rings[rings.length - 2].center);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

// 刀身截面：外弧是刀背（厚），内弧是刃口（收成一条线），从根部向刀尖逐渐收窄。
function bladeRings(pick) {
  const rings = [];
  const steps = 32;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const spine = 0.015 * (1 - u ** 1.6) + 0.0004;
    const edge = 0.02 * (1 - u ** 1.25) + 0.0004;
    const thick = 0.0026 * (1 - 0.65 * u) + 0.0002;
    rings.push(ringAt(arcPoint(BLADE_RADIUS, u * BLADE_SWEEP), pick(spine, edge, thick)));
  }
  return rings;
}

// 刀脊与主磨面共用接缝。切出和检视时，两组不同斜率的面分别受光。
export function karambitSpineGeo() {
  return sweepGeometry(bladeRings((spine, edge, thick) => [
    { x: 0, r: spine },
    { x: thick * 0.86, r: spine * 0.75 },
    { x: thick, r: spine * 0.3 },
    { x: -thick, r: spine * 0.3 },
    { x: -thick * 0.86, r: spine * 0.75 },
  ]));
}

export function karambitBladeGeo() {
  return sweepGeometry(bladeRings((spine, edge, thick) => [
    { x: thick, r: spine * 0.3 },
    { x: thick * 0.5, r: -edge * 0.5 },
    { x: -thick * 0.5, r: -edge * 0.5 },
    { x: -thick, r: spine * 0.3 },
  ]));
}

// 刃口：开刃线到内弧刃尖的一条窄带。和刀体共用边界顶点但材质更亮，
// 这样无论背景是亮是暗，弯钩内侧都有一道能看清的刃线。
export function karambitEdgeGeo() {
  return sweepGeometry(bladeRings((spine, edge, thick) => [
    { x: thick * 0.5, r: -edge * 0.5 },
    { x: 0, r: -edge },
    { x: -thick * 0.5, r: -edge * 0.5 },
  ]));
}

// 握柄：与刀身同侧弯曲的椭圆截面，中段略鼓，握持处贴着掌心。
export function karambitHandleGeo() {
  const rings = [];
  const steps = 40;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const swell = 1 + 0.12 * Math.sin(u * Math.PI);
    const scallop = 0.003 * Math.sin(u * 4 * Math.PI) ** 2;
    const tx = 0.0095 * swell;
    const tr = 0.0135 * swell;
    const section = [];
    for (let k = 0; k < 16; k += 1) {
      const angle = (k / 16) * Math.PI * 2;
      const radius = Math.sin(angle) < 0 ? tr - scallop : tr;
      section.push({ x: tx * Math.cos(angle), r: radius * Math.sin(angle) });
    }
    rings.push(ringAt(arcPoint(HANDLE_RADIUS, -u * HANDLE_SWEEP), section));
  }
  return sweepGeometry(rings);
}

// 指环圆心：握柄末端沿切线再往外一点。环所在平面就是刀身平面（局部 YZ）。
export function karambitRingCenter() {
  const theta = -HANDLE_SWEEP;
  const end = arcPoint(HANDLE_RADIUS, theta);
  return {
    y: end.y + RING_OFFSET * Math.sin(theta),
    z: end.z - RING_OFFSET * Math.cos(theta),
  };
}

// 相机空间 +X 向右、+Y 向上。elbowX 控制前臂来向，withdraw 控制副手退让。
export const KNIFE_IDLE = {
  x: 0.218, y: -0.174, z: -0.46, dx: 0.98, dy: -0.15, dz: 0.06,
  roll: 2.37, curl: 0.94, elbowX: 0.36, withdraw: 0,
};

// 从右边缘提腕。刀先垂在食指下方，再沿屏幕顺时针从左上翻过，接柄后落回反握。
// spin 是绕指环的连续角度，单独驱动刀体，手腕只负责送出和回收。
const drawKey = (t, spin, changes) => ({ t, ...KNIFE_IDLE, spin, ...changes });
export const KNIFE_DRAW = [
  drawKey(0, 5.18, { x: 0.68, y: -0.31, z: -0.48, roll: 2.86, curl: 0.4, elbowX: 0.57, withdraw: 1 }),
  drawKey(0.09, 5.03, { x: 0.54, y: -0.12, z: -0.52, roll: 2.74, curl: 0.25, elbowX: 0.55, withdraw: 1 }),
  drawKey(0.15, 4.48, { x: 0.412, y: -0.044, z: -0.54, roll: 2.63, curl: 0.13, elbowX: 0.49, withdraw: 1 }),
  drawKey(0.20, 3.37, { x: 0.378, y: -0.052, z: -0.56, roll: 2.57, curl: 0.1, elbowX: 0.46, withdraw: 1 }),
  drawKey(0.26, 2.12, { x: 0.373, y: -0.079, z: -0.565, roll: 2.55, curl: 0.16, elbowX: 0.44, withdraw: 1 }),
  drawKey(0.32, 0.69, { x: 0.399, y: -0.092, z: -0.55, roll: 2.39, curl: 0.45, elbowX: 0.44, withdraw: 0.94 }),
  drawKey(0.39, 0, { x: 0.357, y: -0.114, z: -0.526, roll: 2.19, curl: 0.97, elbowX: 0.46, withdraw: 0.8 }),
  drawKey(0.49, 0, { x: 0.26, y: -0.158, z: -0.48, roll: 2.32, curl: 1, elbowX: 0.4, withdraw: 0.19 }),
  drawKey(0.57, 0, { x: 0.207, y: -0.182, roll: 2.42, curl: 0.97 }),
  drawKey(0.66, 0),
];

// 轻击先沉腕换向，握拳从左下带刃向右扫，出画后在低位解腕。
// 主挥段刀尖朝左，手肘晚于拳头经过中线。
export const KNIFE_SLASH = [
  { t: 0, ...KNIFE_IDLE },
  { t: 0.055, x: 0.25, y: -0.32, z: -0.42, dx: 0.64, dy: -0.41, dz: -0.66, roll: 2.73, curl: 1, elbowX: 0.19, withdraw: 0.65 },
  { t: 0.115, x: -0.33, y: -0.34, z: -0.40, dx: -0.88, dy: -0.04, dz: -0.47, roll: 3.24, curl: 1, elbowX: -0.26, withdraw: 1 },
  { t: 0.155, x: -0.275, y: -0.156, z: -0.42, dx: -0.98, dy: 0.12, dz: -0.14, roll: 3.45, curl: 1, elbowX: -0.23, withdraw: 1 },
  { t: 0.20, x: 0.066, y: -0.084, z: -0.49, dx: -0.87, dy: 0.32, dz: -0.37, roll: 3.72, curl: 1, elbowX: -0.12, withdraw: 1 },
  { t: 0.25, x: 0.52, y: -0.13, z: -0.40, dx: -0.61, dy: 0.36, dz: -0.70, roll: 3.86, curl: 1, elbowX: 0.25, withdraw: 1 },
  { t: 0.32, x: 0.47, y: -0.36, z: -0.37, dx: 0.05, dy: -0.45, dz: -0.89, roll: 3.28, curl: 0.97, elbowX: 0.44, withdraw: 0.94 },
  { t: 0.405, x: 0.273, y: -0.26, z: -0.44, dx: 0.93, dy: -0.32, dz: -0.23, roll: 2.69, curl: 0.96, elbowX: 0.38, withdraw: 0.12 },
  { t: 0.48, ...KNIFE_IDLE },
];

// 重击沉腕蓄力，翻掌使钩尖内扣，沿中线偏右上挑，然后从外侧回落。
export const KNIFE_STAB = [
  { t: 0, ...KNIFE_IDLE },
  { t: 0.12, x: 0.285, y: -0.248, z: -0.44, dx: 0.82, dy: -0.54, dz: -0.25, roll: 2.94, curl: 0.99, elbowX: 0.39, withdraw: 0.22 },
  { t: 0.225, x: 0.148, y: -0.33, z: -0.47, dx: -0.28, dy: -0.69, dz: -0.67, roll: 3.34, curl: 1, elbowX: 0.28, withdraw: 0.91 },
  { t: 0.30, x: 0.102, y: 0.041, z: -0.51, dx: -0.56, dy: -0.76, dz: -0.34, roll: 3.41, curl: 1, elbowX: 0.31, withdraw: 1 },
  { t: 0.385, x: 0.194, y: 0.19, z: -0.39, dx: -0.52, dy: -0.8, dz: -0.21, roll: 3.69, curl: 1, elbowX: 0.35, withdraw: 1 },
  { t: 0.468, x: 0.221, y: 0.11, z: -0.37, dx: -0.34, dy: -0.71, dz: -0.61, roll: 3.43, curl: 0.99, elbowX: 0.37, withdraw: 0.42 },
  { t: 0.56, x: 0.208, y: -0.176, z: -0.46, dx: 0.55, dy: -0.37, dz: -0.76, roll: 2.79, curl: 0.96, elbowX: 0.32, withdraw: 0.05 },
  { t: 0.62, ...KNIFE_IDLE },
];

export function sampleKnife(elapsed, keys = KNIFE_SLASH, out = {}) {
  return samplePose(elapsed, keys, out);
}
