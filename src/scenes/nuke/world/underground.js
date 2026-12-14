// 地下检修通道。墙体和楼梯来自 layout，以下面层只跟随对应的边界。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import { B_Y, B_SOUTH, LOWER_H, DUCT_TOP, SERVICE_HEIGHT as HEIGHT, SERVICE_WALLS, STAIRS, GLASS_RAMP, SINGLE_DOOR } from '../layout.js';

const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.74 });
const plaster = paint(0xb5b5a7);
const skirt = paint(0x383937);
const steel = paint(0x626866);
const bright = paint(0xa3aba7);
const ceiling = paint(0x858880);
const blue = paint(0x416f80);
const light = new THREE.MeshStandardMaterial({ color: 0xfff7db, emissive: 0xfff6ce, emissiveIntensity: 0.65 });

// 沿墙线或楼梯中心线铺设，坡度由端点计算。宽度垂直于行进方向。
function strip(ctx, axis, at, start, end, y0, y1, width, h, mat) {
  const len = Math.hypot(end - start, y1 - y0);
  const mid = (start + end) / 2;
  const y = (y0 + y1) / 2;
  const angle = Math.atan2(y1 - y0, end - start);
  if (axis === 'x') ctx.box(len, h, width, mat, mid, y, at).rotation.z = angle;
  else ctx.box(width, h, len, mat, at, y, mid).rotation.x = -angle;
}

// 在一段墙的上部留下灯下亮带。纵向只采一次贴图，横向随墙长重复。
function wallPaint(stops) {
  const map = canvasTex(256, 128, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    stops.forEach(([t, color]) => grad.addColorStop(t, color));
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    const pool = c.createRadialGradient(128, 33, 6, 128, 33, 125);
    pool.addColorStop(0, 'rgba(255,255,216,0.13)');
    pool.addColorStop(1, 'rgba(255,255,216,0)');
    c.fillStyle = pool;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(20,29,17,0.07)';
    for (let i = 0; i < 650; i++) c.fillRect(Math.random() * w, Math.random() * h, 1, 1);
  });
  map.wrapS = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map });
}

function wallFinish(ctx, run, green, upper, low = -0.3, high = HEIGHT + 0.08) {
  const { axis, at, start, end, side, from, to } = run;
  const slope = (to - from) / (end - start);
  const scale = Math.hypot(1, slope);
  // 斜段用平行四边形而非旋转的长方体，保证两端与平台垂直接合。
  function band(bottom, top, depth, material) {
    bottom = Math.max(low, bottom);
    top = Math.min(high, top);
    if (bottom >= top) return;
    if (from === to && !material.map) {
      strip(ctx, axis, at + side * depth / 2, start, end, from + (bottom + top) / 2,
        to + (bottom + top) / 2, depth, top - bottom, material);
      return;
    }
    const span = end - start;
    const geometry = new THREE.BoxGeometry(axis === 'x' ? span : depth, top - bottom, axis === 'x' ? depth : span);
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, pos.getY(i) + slope * (axis === 'x' ? pos.getX(i) : pos.getZ(i)));
      uv.setXY(i, uv.getX(i) * Math.ceil(span / 4.8), 0.01 + uv.getY(i) * 0.98);
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    const edge = at + side * depth / 2;
    mesh.position.set(axis === 'x' ? start + span / 2 : edge,
      (from + to + bottom + top) / 2, axis === 'x' ? edge : start + span / 2);
    ctx.group.add(mesh);
  }
  band(-0.3, 2.17, 0.028, green);
  band(2.17, HEIGHT + 0.08, 0.028, upper);
  band(-0.27, 0.14, 0.043, skirt);
  if (slope) {
    strip(ctx, axis, at + side * 0.095, start, end, from + 1.02, to + 1.02, 0.075, 0.065, steel);
    for (let t = 0.1; t < 1; t += 0.2) {
      const p = start + (end - start) * t;
      strip(ctx, axis, at + side * 0.062, p - 0.025, p + 0.025,
        from + (to - from) * t + 0.94, from + (to - from) * t + 0.94, 0.09, 0.16 * scale, steel);
    }
  }
}

function overhead(ctx, { x0, x1, z0, z1, dir, from, to = from }, lines = true) {
  const alongX = dir === 'x';
  const [start, end, left, right] = alongX ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  const mid = (left + right) / 2;
  const span = end - start;
  const run = (at, offset, width, h, mat) =>
    strip(ctx, dir, at, start, end, from + offset, to + offset, width, h, mat);
  run(mid, HEIGHT + 0.06, right - left, 0.14, ceiling);
  run(left + 0.54, HEIGHT - 0.2, 0.46, 0.3, ctx.kit.duct);
  for (const d of [0.38, 0.68]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, Math.hypot(span, to - from), 10), steel);
    const delta = new THREE.Vector3(alongX ? span : 0, to - from, alongX ? 0 : span);
    pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    pipe.position.set(alongX ? (x0 + x1) / 2 : right - d, (from + to) / 2 + HEIGHT - 0.23,
      alongX ? right - d : (z0 + z1) / 2);
    ctx.group.add(pipe);
  }
  if (lines && from === to) {
    for (const at of [left + 0.34, right - 0.34]) run(at, 0.006, 0.075, 0.01, ctx.kit.linePaint);
  }
  const count = Math.ceil(span / 4.8);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const p = start + span * t;
    const y = from + (to - from) * t;
    const lamp = (offset, dy, length, w, h, mat) =>
      strip(ctx, dir, mid + offset, p - length / 2, p + length / 2, y + dy, y + dy, w, h, mat);
    lamp(0, HEIGHT - 0.38, 1.36, 0.35, 0.12, steel);
    for (const k of [-1, 1]) {
      lamp(k * 0.09, HEIGHT - 0.46, 1.26, 0.086, 0.07, light);
      lamp(k * 0.13, HEIGHT - 0.17, 0.05, 0.045, 0.43, bright);
    }
    for (const at of [left + 0.54, right - 0.53]) {
      strip(ctx, dir, at, p - 0.035, p + 0.035, y + HEIGHT - 0.39, y + HEIGHT - 0.39, 0.61, 0.06, skirt);
    }
  }
}

function buildPassages(ctx) {
  const green = wallPaint([[0, '#87985b'], [0.6, '#748548'], [1, '#434c2a']]);
  const upper = wallPaint([[0, '#686958'], [0.68, '#aeae9f'], [1, '#b9b9a9']]);
  for (const wall of SERVICE_WALLS) wallFinish(ctx, wall, green, upper);
  // 共墙两面各自饰面。西侧楼梯与消毒前室共用墙体，内侧一直贴到南端。
  const finish = (axis, at, start, end, side, from = LOWER_H, to = from, low, high) =>
    wallFinish(ctx, { axis, at, start, end, side, from, to }, green, upper, low, high);
  for (const [a, b] of [[11.6, 14.1], [16.6, B_SOUTH]]) finish('z', 6.2, a, b, 1, B_Y);
  finish('z', 8, 11.6, SINGLE_DOOR[0], -1, B_Y);
  finish('z', 8, SINGLE_DOOR[1], B_SOUTH, -1, B_Y);
  finish('z', 8, ...SINGLE_DOOR, -1, B_Y, B_Y, 2.8);
  finish('x', 8, 22.6, 30, 1);
  finish('x', 14.6, 22.6, 25.8, -1);
  finish('z', 25.8, 12, 14.6, -1);
  finish('z', 30, 8, 12, -1);
  for (const [a, b] of [[8, 8.7], [11.3, 11.8], [14.2, 14.6]]) finish('z', 22.6, a, b, 1);
  finish('z', 22.6, 8.7, 11.3, 1, LOWER_H, LOWER_H, 0, 1.05);
  finish('z', 22.6, 8.7, 11.3, 1, LOWER_H, LOWER_H, 2.5);
  finish('z', 22.6, 11.8, 14.2, 1, LOWER_H, LOWER_H, 2.8);
  const r = GLASS_RAMP;
  for (const x of [r.x0, r.x1]) {
    finish('z', x, r.z0, r.z1, x === r.x0 ? 1 : -1, r.from, r.to);
    strip(ctx, 'z', x + (x === r.x0 ? 0.34 : -0.34), r.z0, r.z1,
      r.from + 0.009, r.to + 0.009, 0.075, 0.012, ctx.kit.linePaint);
  }
  overhead(ctx, r);
  for (const stair of STAIRS) overhead(ctx, stair);
  // 横廊与东廊在交叉口断开地面边线。
  function hall(dir, x0, x1, z0, z1, from = LOWER_H, lines = true) {
    overhead(ctx, { dir, x0, x1, z0, z1, from }, lines);
  }
  hall('z', 38.6, 42.2, 20.3, 32.2);
  hall('z', 38.6, 42.2, 32.2, 36, LOWER_H, false);
  hall('z', 38.6, 42.2, 36, 57.2);
  hall('x', 38, 42.2, 57.2, 61.8, LOWER_H, false);
  hall('x', 36.2, 42.2, 17.1, 20.3);
  hall('x', 22.6, 30, 17.1, 20.3, B_Y);
  // 玻璃房沿用 K1 的墙裙、管线、灯具与黄边，但保留整间净空。
  hall('z', 22.6, 26, 8, 14.6, LOWER_H, false);
  hall('z', 26, 30, 8, 12, LOWER_H, false);
  hall('z', 2.6, 6, 11.6, 16.9, B_Y);
  hall('z', 6, 8, 11.6, B_SOUTH, B_Y, false);
  hall('x', 6, 38.6, 32.2, 36);
  hall('z', 2.6, 6, 24.5, 36);
  // 楼梯口地漏，墙上配电箱和竖向检修缝。
  for (const [x, z, y] of [[4.25, 15.2, B_Y], [28.75, 18.7, B_Y], [40.25, 55, LOWER_H], [8, 34, LOWER_H]]) {
    ctx.box(0.46, 0.014, 0.34, skirt, x, y + 0.008, z);
    for (let i = -3; i <= 3; i++) ctx.box(0.026, 0.016, 0.32, steel, x + i * 0.058, y + 0.012, z);
  }
  for (const z of [25.6, 38, 47, 54]) {
    ctx.box(0.12, 1.08, 0.86, steel, 42.12, LOWER_H + 1.45, z);
    ctx.box(0.14, 0.97, 0.76, bright, 42.1, LOWER_H + 1.45, z);
    for (const dz of [-0.18, 0.18]) ctx.box(0.08, 1.45, 0.07, steel, 42.11, LOWER_H + 2.62, z + dz);
  }
}

function buildDuct(ctx) {
  const { box, kit } = ctx;
  // 双门楼梯顶朝西时，南墙上的矩形风口在左手边。
  for (const [x, z, face] of [[37.5, 20.3, -1], [14.5, 32.2, 1]]) {
    box(1.8, HEIGHT - 2.25, 0.05, plaster, x, DUCT_TOP + (HEIGHT - 2.25) / 2, z + face * 0.005);
    for (const side of [-1, 1]) {
      box(0.08, 2.33, 0.12, bright, x + side * 0.93, LOWER_H + 1.12, z + face * 0.02);
    }
    box(1.94, 0.08, 0.12, bright, x, DUCT_TOP + 0.025, z + face * 0.02);
    box(1.85, 0.04, 0.22, steel, x, LOWER_H + 0.02, z);
  }
  // 井口压边。梯子贴西壁，跨出方向保持开放。
  for (const z of [30.17, 32.03]) box(1.92, 0.055, 0.08, kit.metal, 8.8, 0.027, z);
  box(0.1, 0.055, 1.9, kit.hazard, 9.74, 0.027, 31.1);
  for (const x of [10.3, 13.54, 15.46, 19.5, 23.5, 27.5, 31.5, 35.5]) {
    box(0.04, 0.04, 1.8, steel, x, DUCT_TOP - 0.02, 31.1);
    for (const z of [30.22, 31.98]) box(0.04, 2.25, 0.04, steel, x, LOWER_H + 1.125, z);
  }
}

function buildGlassRoomTrim(ctx) {
  const { box, kit } = ctx;
  // 窗洞与门洞的内衬跨过 0.6 米墙厚，接到 B 厅侧金属外框。
  for (const z of [8.7, 11.3]) box(0.6, 1.5, 0.08, steel, 22.36, LOWER_H + 1.78, z);
  for (const y of [1.05, 2.5]) box(0.63, 0.085, 2.71, bright, 22.37, LOWER_H + y, 10);
  for (const z of [11.8, 14.2]) box(0.58, 2.8, 0.1, blue, 22.38, LOWER_H + 1.4, z);
  box(0.58, 0.1, 2.5, blue, 22.38, LOWER_H + 2.8, 13);
  box(0.63, 0.02, 2.3, steel, 22.36, LOWER_H + 0.012, 13);
  // 黄线只沿房间边界和下坡两侧延伸，门槛与转弯处不横穿通路。
  const edge = (axis, at, from, to) =>
    strip(ctx, axis, at, from, to, LOWER_H + 0.007, LOWER_H + 0.007, 0.075, 0.01, kit.linePaint);
  edge('x', 8.34, 22.94, 29.66);
  edge('z', 22.94, 8.34, 11.74);
  edge('x', 14.26, 22.94, 25.46);
  edge('z', 25.46, 11.66, 14.26);
  edge('x', 11.66, 25.46, 26.34);
  edge('z', 26.34, 11.66, 12);
  edge('z', 29.66, 8.34, 12);
  edge('z', 6.5, 16.7, B_SOUTH - 0.33);
  edge('z', 7.7, 12.3, SINGLE_DOOR[0] - 0.14);
  edge('x', B_SOUTH - 0.33, 6.5, 7.99);
  edge('x', SINGLE_DOOR[0] - 0.14, 7.7, 7.99);
  box(0.22, HEIGHT, 0.055, steel, 25.9, LOWER_H + HEIGHT / 2, 11.99);
  ctx.volume(26, 30, B_Y + 3, B_Y + HEIGHT, 16.85, 16.91, plaster);
  // 房间北墙布置检修箱和电缆，压在墙边，不占行走空间。
  for (const x of [24, 24.9]) {
    box(0.84, 1.16, 0.14, steel, x, LOWER_H + 1.46, 8.1);
    box(0.76, 1.08, 0.05, bright, x, LOWER_H + 1.46, 8.18);
    box(0.06, 0.2, 0.055, skirt, x - 0.26, LOWER_H + 1.4, 8.23);
    for (let i = 0; i < 4; i++) box(0.47, 0.025, 0.035, steel, x, LOWER_H + 1.68 + i * 0.055, 8.21);
    for (const dx of [-0.22, 0.22]) box(0.06, 1.31, 0.07, steel, x + dx, LOWER_H + 2.69, 8.08);
  }
}

function buildSingleDoor(ctx) {
  const { box, kit } = ctx;
  for (const [jamb, center] of [[14.1, 13.51], [16.6, 17.19]]) {
    box(0.26, 2.8, 0.1, blue, 6.07, B_Y + 1.4, jamb);
    // 两扇门向两侧敞开，蓝色门板配窄窗、拉手和下护板。
    box(0.09, 2.69, 1.16, blue, 5.925, B_Y + 1.36, center);
    box(0.06, 0.36, 1.06, steel, 5.86, B_Y + 0.22, center);
    box(0.065, 1.28, 0.43, bright, 5.86, B_Y + 1.82, center);
    box(0.07, 1.15, 0.32, paint(0x84968d), 5.85, B_Y + 1.82, center);
    box(0.095, 0.19, 0.07, steel, 5.82, B_Y + 1.04, center - 0.4);
    box(0.085, 0.045, 0.24, bright, 5.75, B_Y + 1.07, center - 0.33);
  }
  box(0.26, 0.13, 2.7, blue, 6.07, B_Y + 2.8, 15.35);
  ctx.volume(5.98, 6.12, B_Y + 2.85, B_Y + HEIGHT, 14.1, 16.6, plaster);
  box(0.35, 0.03, 2.48, bright, 6.07, B_Y + 0.018, 15.35);
  // 延长前室北端沿墙收纳，保持楼梯入口和门前通道净空。
  box(1.12, 0.58, 0.42, kit.redBox, 7.1, B_Y + 0.29, 11.89);
  ctx.platform(6.54, 7.66, 11.68, 12.1, B_Y + 0.58, B_Y);
  box(1.28, 0.055, 0.055, steel, 7.1, B_Y + 2.12, 11.75);
  for (const x of [6.76, 7.44]) {
    box(0.42, 0.82, 0.07, kit.linePaint, x, B_Y + 1.58, 11.75);
    box(0.64, 0.24, 0.075, kit.linePaint, x, B_Y + 1.85, 11.75);
  }
}

function signs(ctx) {
  function plaque(text, color) {
    const map = canvasTex(256, 112, (c) => {
      c.fillStyle = color;
      c.fillRect(0, 0, 256, 112);
      c.strokeStyle = c.fillStyle = '#f7f5eb';
      c.lineWidth = 5;
      c.strokeRect(4, 4, 248, 104);
      c.font = 'bold 78px "Microsoft YaHei", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, 128, 58, 218);
    });
    return new THREE.MeshStandardMaterial({ map });
  }
  const down = plaque('B ↘', '#a52521');
  const exit = plaque('出口 →', '#176d47');
  const sign = (x, y, z, yaw, material) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.5), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    ctx.group.add(mesh);
  };
  sign(25.74, LOWER_H + 1.72, 13.28, -Math.PI / 2, down);
  sign(7.95, B_Y + 1.72, 15.4, -Math.PI / 2, exit);
  sign(34.8, LOWER_H + 0.88, 20.25, Math.PI, down);
  sign(37.65, LOWER_H + 1.75, 17.15, 0, exit);
  sign(5.94, LOWER_H + 1.1, 24.1, -Math.PI / 2, down);
  sign(32.6, 0.36, 57.25, 0, down);
  sign(40.35, LOWER_H + 1.72, 61.74, Math.PI, exit);
  sign(12.5, LOWER_H + 1.72, 32.25, 0, exit);
}

export function buildUnderground(ctx) {
  buildPassages(ctx);
  buildDuct(ctx);
  buildGlassRoomTrim(ctx);
  buildSingleDoor(ctx);
  signs(ctx);
}
