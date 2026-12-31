// 地下检修通道。墙体和楼梯来自 layout，以下面层只跟随对应的边界。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import {
  B_Y, LOWER_H, DUCT_TOP, SERVICE_HEIGHT as HEIGHT, SERVICE_WALLS, STAIRS,
  DOUBLE_DOOR, DOUBLE_STAIR, DOUBLE_HALL_END, DUCT_EAST, EAST_OPENING, CROSS_HALL, SOUTH_DUCT,
  SINGLE_ROOM, SINGLE_DOOR, B_DOOR_H, GLASS_HEAD, serviceRoof,
} from '../layout.js';

const [north, south] = DOUBLE_DOOR;
const { z0: hallN, z1: hallS } = CROSS_HALL;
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
      const offset = axis === 'x' ? pos.getX(i) : pos.getZ(i);
      // 墙裙跟随踏步，白墙上沿跟随门厅抬高后的吊顶。
      const floor = offset < 0 ? from : to;
      const extra = material === upper && pos.getY(i) > 0 ? serviceRoof(floor) - floor - HEIGHT : 0;
      pos.setY(i, pos.getY(i) + slope * offset + extra);
      uv.setXY(i, uv.getX(i) * Math.ceil(span / 4.8), 0.01 + uv.getY(i) * 0.98);
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    const edge = at + side * depth / 2;
    mesh.position.set(axis === 'x' ? start + span / 2 : edge,
      (from + to + bottom + top) / 2, axis === 'x' ? edge : start + span / 2);
    ctx.group.add(mesh);
  }
  band(-0.3, 1.62, 0.028, green);
  band(1.62, HEIGHT + 0.08, 0.028, upper);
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
  const doubleHall = alongX && left === north;
  const mid = (left + right) / 2;
  const lampAxis = mid + (doubleHall ? 0.84 : 0);
  const roof = serviceRoof(from);
  const rise = serviceRoof(to) - roof;
  const duct = doubleHall ? left + 1.54 : left + 0.54;
  const span = end - start;
  const run = (at, offset, width, h, mat) =>
    strip(ctx, dir, at, start, end, roof + offset, roof + rise + offset, width, h, mat);
  run(mid, 0.06, right - left, 0.14, ceiling);
  run(duct, -0.13, doubleHall ? 0.68 : 0.46, 0.22, ctx.kit.duct);
  if (doubleHall) {
    for (const side of [-1, 1]) run(duct + side * 0.32, -0.25, 0.032, 0.035, steel);
    for (let p = start + 0.25; p < end; p += 1.4) {
      const y = roof + rise * (p - start) / span - 0.14;
      strip(ctx, dir, duct, p - 0.024, p + 0.024, y, y, 0.73, 0.27, steel);
    }
  }
  for (const d of [0.38, 0.68]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, Math.hypot(span, rise), 10), steel);
    const delta = new THREE.Vector3(alongX ? span : 0, rise, alongX ? 0 : span);
    pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    pipe.position.set(alongX ? (x0 + x1) / 2 : right - d, roof + rise / 2 - 0.14,
      alongX ? (doubleHall ? left + d : right - d) : (z0 + z1) / 2);
    ctx.group.add(pipe);
  }
  if (lines && from === to && !doubleHall) {
    for (const at of [left + 0.34, right - 0.34]) {
      strip(ctx, dir, at, start, end, from + 0.006, to + 0.006, 0.075, 0.01, ctx.kit.linePaint);
    }
  }
  const count = Math.ceil(span / 4.8);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const p = start + span * t;
    const y = roof + rise * t;
    const lamp = (offset, dy, length, w, h, mat) => {
      const tilt = rise * length / (2 * span);
      strip(ctx, dir, lampAxis + offset, p - length / 2, p + length / 2, y + dy - tilt, y + dy + tilt, w, h, mat);
    };
    lamp(0, -0.15, 1.36, 0.35, 0.08, steel);
    for (const k of [-1, 1]) {
      lamp(k * 0.09, -0.225, 1.26, 0.086, 0.07, light);
      lamp(k * 0.13, -0.07, 0.05, 0.045, 0.14, bright);
    }
    const pipes = doubleHall ? left + 0.53 : right - 0.53;
    for (const at of [duct, pipes]) {
      strip(ctx, dir, at, p - 0.035, p + 0.035, y - 0.25, y - 0.25, 0.76, 0.04, skirt);
    }
  }
}

function buildPassages(ctx) {
  const green = wallPaint([[0, '#b1bc79'], [0.6, '#9ea966'], [1, '#6b7849']]);
  const upper = wallPaint([[0, '#969580'], [0.68, '#aeae9f'], [1, '#b9b9a9']]);
  for (const wall of SERVICE_WALLS) wallFinish(ctx, wall, green, upper);
  const finish = (axis, at, start, end, side, low, high) =>
    wallFinish(ctx, { axis, at, start, end, side, from: LOWER_H, to: LOWER_H }, green, upper, low, high);
  finish('x', 8, 22.6, 30, 1);
  finish('x', 14.6, 22.6, 26, -1);
  finish('z', 30, 8, 14.6, -1);
  for (const [a, b] of [[8, 8.7], [11.3, 11.8], [14.2, 14.6]]) finish('z', 22.6, a, b, 1);
  finish('z', 22.6, 8.7, 11.3, 1, 0, 1.05);
  finish('z', 22.6, 8.7, 11.3, 1, GLASS_HEAD);
  finish('z', 22.6, 11.8, 14.2, 1, B_DOOR_H);
  for (const stair of STAIRS) overhead(ctx, stair);
  // 横廊与东廊在交叉口断开地面边线。
  function hall(dir, x0, x1, z0, z1, from = LOWER_H, lines = true) {
    overhead(ctx, { dir, x0, x1, z0, z1, from }, lines);
  }
  hall('z', 38.6, 42.2, hallN, hallS, LOWER_H, false);
  hall('z', 38.6, 42.2, hallS, 57.2);
  hall('x', 38, 42.2, 57.2, 61.8, LOWER_H, false);
  hall('z', DOUBLE_STAIR.x0, DOUBLE_STAIR.x1, DOUBLE_STAIR.z1, hallN, LOWER_H, false);
  hall('x', 22.6, DOUBLE_HALL_END, north, south, B_Y);
  // 玻璃房沿用 K1 的墙裙、管线、灯具与黄边，但保留整间净空。
  hall('z', 22.6, 26, 8, 14.6, LOWER_H, false);
  hall('z', 26, 30, 8, 14.6, LOWER_H, false);
  hall('x', 13.5, 38.6, hallN, hallS, LOWER_H, false);
  hall('z', 2.6, 7.5, SINGLE_ROOM.z1, hallS, B_Y, false);
  // 上下两端按楼梯的实际开口折入黄线，横廊北侧同时让开风管南口。
  const edge = (axis, at, start, end, y = B_Y) =>
    strip(ctx, axis, at, start, end, y + 0.008, y + 0.008, 0.075, 0.012, ctx.kit.linePaint);
  const left = DOUBLE_STAIR.x0 + 0.34;
  const right = DOUBLE_STAIR.x1 - 0.34;
  edge('x', south - 0.34, 22.6, left);
  edge('x', south - 0.34, right, DOUBLE_HALL_END - 0.34);
  edge('z', DOUBLE_HALL_END - 0.34, north + 0.34, south - 0.34);
  edge('x', north + 0.34, 22.6, 26.34);
  edge('x', north + 0.34, 29.66, DOUBLE_HALL_END - 0.34);
  for (const x of [26.34, 29.66]) edge('z', x, north, north + 0.34);
  for (const x of [left, right]) edge('z', x, south - 0.34, south);
  const nLine = hallN + 0.34;
  const sLine = hallS - 0.34;
  edge('x', sLine, 13.5, 38.6, LOWER_H);
  edge('x', nLine, SOUTH_DUCT.x1, left, LOWER_H);
  edge('x', nLine, right, 38.6, LOWER_H);
  edge('z', right, DOUBLE_STAIR.z1, nLine, LOWER_H);
  edge('z', left, EAST_OPENING[1], nLine, LOWER_H);
  edge('x', nLine, 7.16, 7.5);
  edge('z', 7.16, SINGLE_ROOM.z1 + 0.34, nLine);
  edge('x', SINGLE_ROOM.z1 + 0.34, 6.95, 7.16);
  edge('x', sLine, 2.94, 7.5);
  edge('z', 2.94, SINGLE_ROOM.z1 + 0.34, sLine);
  // 楼梯口地漏，墙上配电箱和竖向检修缝。
  for (const [x, z, y] of [[28.75, north + 1.6, B_Y], [40.25, 55, LOWER_H], [16, hallN + 1.8, LOWER_H]]) {
    ctx.box(0.46, 0.014, 0.34, skirt, x, y + 0.008, z);
    for (let i = -3; i <= 3; i++) ctx.box(0.026, 0.016, 0.32, steel, x + i * 0.058, y + 0.012, z);
  }
  for (const z of [hallN + 1.8, 47, 54]) {
    ctx.box(0.12, 1.08, 0.86, steel, 42.12, LOWER_H + 1.45, z);
    ctx.box(0.14, 0.97, 0.76, bright, 42.1, LOWER_H + 1.45, z);
    for (const dz of [-0.18, 0.18]) ctx.box(0.08, HEIGHT - 1.95, 0.07, steel, 42.11, LOWER_H + (HEIGHT + 1.95) / 2, z + dz);
  }
}

function buildDuct(ctx) {
  const { box, kit } = ctx;
  // 风管东端直通双门楼梯平台，南侧开口直通横廊。门套沿各自墙面排布。
  function frame(x, z, east) {
    const trim = (width, h, depth, mat, offset, y) => {
      if (east) box(depth, h, width, mat, x, y, z + offset);
      else box(width, h, depth, mat, x + offset, y, z);
    };
    trim(1.8, HEIGHT - 2.25, 0.05, plaster, 0, DUCT_TOP + (HEIGHT - 2.25) / 2);
    for (const side of [-1, 1]) trim(0.08, 2.33, 0.12, bright, side * 0.93, LOWER_H + 1.12);
    trim(1.94, 0.08, 0.12, bright, 0, DUCT_TOP + 0.025);
    trim(1.85, 0.04, 0.22, steel, 0, LOWER_H + 0.02);
  }
  frame(DUCT_EAST, EAST_OPENING[0] + 0.9, true);
  const { x0, x1, z0, z1 } = SOUTH_DUCT;
  const mid = (x0 + x1) / 2;
  frame(mid, z1, false);
  for (let z = z0 + 1.8; z < z1 - 0.2; z += 1.8) {
    box(x1 - x0, 0.04, 0.04, steel, mid, DUCT_TOP - 0.02, z);
    for (const x of [x0 + 0.02, x1 - 0.02]) box(0.04, 2.25, 0.04, steel, x, LOWER_H + 1.125, z);
  }
  // 井口压边。梯子贴西壁，跨出方向保持开放。
  for (const z of [30.17, 32.03]) box(1.92, 0.055, 0.08, kit.metal, 8.8, 0.027, z);
  box(0.1, 0.055, 1.9, kit.hazard, 9.74, 0.027, 31.1);
  for (const x of [10.3, 13.54, 15.46, 19.5, 21.04]) {
    box(0.04, 0.04, 1.8, steel, x, DUCT_TOP - 0.02, 31.1);
    for (const z of [30.22, 31.98]) box(0.04, 2.25, 0.04, steel, x, LOWER_H + 1.125, z);
  }
}

function buildGlassRoomTrim(ctx) {
  const { box, kit } = ctx;
  // 窗洞与门洞的内衬跨过 0.6 米墙厚，接到 B 厅侧金属外框。
  for (const z of [8.7, 11.3]) box(0.6, GLASS_HEAD - 1.05, 0.08, steel, 22.36, LOWER_H + (GLASS_HEAD + 1.05) / 2, z);
  for (const y of [1.05, GLASS_HEAD]) box(0.63, 0.085, 2.71, bright, 22.37, LOWER_H + y, 10);
  for (const z of [11.8, 14.2]) box(0.58, B_DOOR_H, 0.1, blue, 22.38, LOWER_H + B_DOOR_H / 2, z);
  box(0.58, 0.1, 2.5, blue, 22.38, LOWER_H + B_DOOR_H, 13);
  box(0.63, 0.02, 2.3, steel, 22.36, LOWER_H + 0.012, 13);
  // 黄线只沿房间边界和楼梯两侧延伸，门槛与转弯处不横穿通路。
  const edge = (axis, at, from, to) =>
    strip(ctx, axis, at, from, to, LOWER_H + 0.007, LOWER_H + 0.007, 0.075, 0.01, kit.linePaint);
  edge('x', 8.34, 22.94, 29.66);
  edge('z', 22.94, 8.34, 11.74);
  edge('x', 14.26, 22.94, 26.34);
  edge('z', 26.34, 14.26, 14.6);
  edge('z', 29.66, 8.34, 14.6);
  // 房间北墙布置检修箱和电缆，压在墙边，不占行走空间。
  for (const x of [24, 24.9]) {
    box(0.84, 1.16, 0.14, steel, x, LOWER_H + 1.46, 8.1);
    box(0.76, 1.08, 0.05, bright, x, LOWER_H + 1.46, 8.18);
    box(0.06, 0.2, 0.055, skirt, x - 0.26, LOWER_H + 1.4, 8.23);
    for (let i = 0; i < 4; i++) box(0.47, 0.025, 0.035, steel, x, LOWER_H + 1.68 + i * 0.055, 8.21);
    for (const dx of [-0.22, 0.22]) box(0.06, HEIGHT - 2, 0.07, steel, x + dx, LOWER_H + (HEIGHT + 2) / 2, 8.08);
  }
}

function buildDoorways(ctx) {
  const { box, kit } = ctx;
  const amber = paint(0xda8a23);
  const dark = paint(0x343c3e);
  const red = paint(0x99392f);
  const { x0, x1, z0, z1, opening: [left, right] } = SINGLE_ROOM;
  const y = B_Y;
  // B 侧门洞敞开，橙色门扇贴在单门南侧，不侵入通道。
  for (const [x, opening] of [[7.96, SINGLE_DOOR], [22.64, DOUBLE_DOOR]]) {
    for (const z of opening) box(0.14, B_DOOR_H, 0.12, amber, x, y + B_DOOR_H / 2, z);
    box(0.14, 0.12, opening[1] - opening[0] + 0.12, amber, x, y + B_DOOR_H, (opening[0] + opening[1]) / 2);
  }
  // 双门上方的检修灯。
  box(0.12, 0.26, 0.54, steel, 22.7, y + 2.72, north + 1.6);
  for (const z of [north + 1.43, north + 1.77]) box(0.1, 0.13, 0.13, light, 22.8, y + 2.72, z);
  box(0.08, 2.28, 1.35, amber, 7.92, y + 1.16, SINGLE_DOOR[1] + 0.75);
  box(0.06, 2.12, 1.21, paint(0xad511c), 7.87, y + 1.16, SINGLE_DOOR[1] + 0.75);
  box(0.1, 0.24, 0.04, steel, 7.8, y + 1.08, SINGLE_DOOR[1] + 1.26);
  // 面北的宽门、格栅地漏和消毒间内的条形吊顶。
  const mid = (left + right) / 2;
  box(0.42, 0.24, 0.18, steel, mid, y + 2.66, z1 + 0.1);
  box(0.32, 0.08, 0.05, light, mid, y + 2.62, z1 + 0.2);
  for (const x of [left, right]) box(0.13, B_DOOR_H, 0.28, blue, x, y + B_DOOR_H / 2, z1 - 0.09);
  box(right - left + 0.13, 0.13, 0.28, blue, mid, y + B_DOOR_H, z1 - 0.09);
  box(right - left, 0.012, 0.28, dark, mid, y + 0.008, z1 - 0.1);
  for (let x = left + 0.08; x < right; x += 0.073) box(0.025, 0.016, 0.26, bright, x, y + 0.014, z1 - 0.1);
  for (const z of [z1 - 0.24, z1 + 0.04]) box(right - left, 0.028, 0.04, bright, mid, y + 0.014, z);
  const depth = z1 - z0 - 0.2;
  box(x1 - x0, 0.1, depth, ceiling, (x0 + x1) / 2, y + HEIGHT + 0.05, z0 + depth / 2);
  for (let x = x0 + 0.1; x < x1; x += 0.18) box(0.022, 0.028, depth, bright, x, y + HEIGHT - 0.012, z0 + depth / 2);
  for (const x of [4, 6.55]) {
    box(0.24, 0.05, 3.6, dark, x, y + HEIGHT - 0.05, z0 + depth / 2);
    box(0.14, 0.018, 3.42, light, x, y + HEIGHT - 0.08, z0 + depth / 2);
  }
  // 消毒前室沿用混凝土分缝，墙面比外廊暗一档。
  const concrete = kit.concrete.clone();
  concrete.color.setHex(0x89949c);
  box(x1 - x0, HEIGHT, 0.04, concrete, (x0 + x1) / 2, y + HEIGHT / 2, z0);
  box(0.04, HEIGHT, depth, concrete, x0, y + HEIGHT / 2, z0 + depth / 2);
  for (const [a, b] of [[z0, SINGLE_DOOR[0]], [SINGLE_DOOR[1], z1 - 0.2]]) {
    box(0.04, HEIGHT, b - a, concrete, x1, y + HEIGHT / 2, (a + b) / 2);
  }
  // 左侧黄色地坪、右侧器材箱与北墙检修牌。
  box(2.17, 0.012, depth - 0.05, paint(0xac8a37), 3.69, y + 0.007, z0 + depth / 2 - 0.02);
  box(0.08, 0.015, depth - 0.05, kit.linePaint, 4.79, y + 0.01, z0 + depth / 2 - 0.02);
  for (const x of [3.75, 5.28]) {
    box(1.26, 0.67, 0.05, red, x, y + 1.32, z0 + 0.045);
    for (let i = 0; i < 3; i++) box(0.81 - i * 0.14, 0.03, 0.025, bright, x, y + 1.44 - i * 0.12, z0 + 0.08);
  }
  for (const z of [z1 - 1.64, z1 - 0.82]) {
    box(0.88, 0.59, 0.79, kit.redBox, 7.47, y + 0.295, z);
    box(0.92, 0.07, 0.8, red, 7.47, y + 0.62, z);
    for (const dz of [-0.29, 0.29]) box(0.05, 0.14, 0.06, dark, 7, y + 0.53, z + dz);
    ctx.platform(7.01, 7.93, z - 0.4, z + 0.4, y + 0.655, y);
  }
}

function signs(ctx) {
  // 标牌贴在岔口侧墙，避开门洞中央及角色的视线遮挡。
  const wallSign = (x, y, z, yaw, material, height = 0.55, width = 1.65) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    ctx.group.add(mesh);
  };
  wallSign(16.23, LOWER_H + 1.65, hallN + 0.045, 0, ctx.kit.signVent, 0.55, 1.24);
  wallSign(18.1, LOWER_H + 1.65, hallS - 0.055, Math.PI, ctx.kit.signSingle);
  wallSign(29.2, LOWER_H + 1.65, hallS - 0.055, Math.PI, ctx.kit.signDoubleRight);
  wallSign(DOUBLE_STAIR.x1 - 0.045, LOWER_H + 1.65, 37, -Math.PI / 2, ctx.kit.signDouble);
  wallSign(DOUBLE_STAIR.x0 + 0.045, LOWER_H + 1.65, 38.1, Math.PI / 2, ctx.kit.signVent);
  wallSign(42.14, LOWER_H + 1.65, 49, -Math.PI / 2, ctx.kit.signB);
  wallSign(42.14, LOWER_H + 1.65, 44.5, -Math.PI / 2, ctx.kit.signK1);
  wallSign(24.5, LOWER_H + 1.72, 14.55, Math.PI, ctx.kit.signB);
  wallSign(5.4, B_Y + 1.65, SINGLE_ROOM.z0 + 0.05, 0, ctx.kit.signB);
  wallSign(32, B_Y + 1.65, north + 0.045, 0, ctx.kit.signB);
}

function routeArrows(ctx) {
  // 单个箭头面片沿地坪摆放，箭尖指向下一段通道。
  const shape = new THREE.Shape();
  shape.moveTo(-0.09, -0.48);
  shape.lineTo(0.09, -0.48);
  shape.lineTo(0.09, 0.05);
  shape.lineTo(0.3, 0.05);
  shape.lineTo(0, 0.48);
  shape.lineTo(-0.3, 0.05);
  shape.lineTo(-0.09, 0.05);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape);
  function arrow(x, y, z, heading) {
    const mesh = new THREE.Mesh(geometry, ctx.kit.linePaint);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = heading;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y + 0.022, z);
    ctx.group.add(mesh);
  }
  arrow(14.5, LOWER_H, 41.2, 0);
  arrow(17.7, LOWER_H, 41.2, Math.PI / 2);
  arrow(22.1, LOWER_H, 41.2, -Math.PI / 2);
  arrow(24.7, LOWER_H, 37.3, 0);
  arrow(24.7, B_Y, 26.1, Math.PI / 2);
  arrow(9.6, B_Y, 27.6, -Math.PI / 2);
}

export function buildUnderground(ctx) {
  buildPassages(ctx);
  buildDuct(ctx);
  buildGlassRoomTrim(ctx);
  buildDoorways(ctx);
  signs(ctx);
  routeArrows(ctx);
}
