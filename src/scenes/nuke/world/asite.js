// A 厅中央双罐、吊车、天桥、Mini 与两侧入口。
import * as THREE from 'three';
import { MARKS, FLOOR_Y, MEZZ_Y, SLAB, A_ROOF, BRIDGE_Y, HEAVEN_HEAD, HEAVEN_WIN, A_WEST, VENT_X0, VENT_X1, WEST_SHIFT } from '../layout.js';
import { buildEastWing } from './eastWing.js';
import { buildLobby } from './lobby.js';

function cyl(group, rTop, rBot, h, mat, x, y, z, seg = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// Mini 正门另一侧的管道封顶，不能进入。
function buildVentCap(ctx) {
  const { volume, solid, kit } = ctx;
  volume(17.9, 19.4, 0, 2.2, 30.5, 32, kit.metal);
  solid(17.9, 19.4, 30.5, 32, 0, 2.2);
  // 西井背板和百叶贴南墙，井口正上方留给爬梯。
  volume(VENT_X0 - 0.04, VENT_X1 + 0.04, 0, 2.65, 31.91, 32, kit.stepFace);
  for (let y = 0.23; y < 2.6; y += 0.19) {
    volume(VENT_X0 + 0.08, VENT_X1 - 0.08, y, y + 0.095, 31.84, 31.91, kit.beam);
  }
  volume(VENT_X0 - 0.04, VENT_X1 + 0.04, 2.6, 2.74, 31.71, 32, kit.hazard);
  ctx.crate(1.16, 7.37 - WEST_SHIFT, 26.96);
  volume(6.78 - WEST_SHIFT, 7.96 - WEST_SHIFT, 0.08, 1.09, 26.37, 27.55, kit.lobbyBlue);
  for (const y of [0.13, 1.03]) {
    volume(6.74 - WEST_SHIFT, 8 - WEST_SHIFT, y, y + 0.08, 26.33, 27.59, kit.beam);
  }
}

function buildCanisters({ kit, group, platform, solid, box, volume }) {
  const { x: cx, z, offset, r, height } = MARKS.aCanisters;
  for (const x of [cx - offset, cx + offset]) {
    cyl(group, r, r, height, kit.tankWhite, x, height / 2, z, 32);
    for (const [y, h] of [[0.56, 0.105], [1.7, 0.14], [3.92, 0.27]]) {
      cyl(group, r + 0.023, r + 0.023, h, kit.tankBand, x, y, z, 32);
    }
    for (const y of [0.18, 0.71, 1.55, 1.84, 3.04, 3.39, 3.7, 4.17, 4.45]) {
      cyl(group, r + 0.043, r + 0.043, 0.063, kit.trim, x, y, z, 32);
    }
    for (const [radius, y, mat] of [[r + 0.09, 0, kit.beam], [r, 0.055, kit.trim],
      [0.79, 0.09, kit.beam], [0.71, 0.105, kit.trim]]) {
      cyl(group, radius, radius, 0.065, mat, x, height + y, z, 32);
    }
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      cyl(group, 0.046, 0.06, 0.14, kit.beam, x + Math.sin(a) * 1.18, height + 0.15, z + Math.cos(a) * 1.18, 6);
    }
    // 分条逼近圆形，绕罐和从天桥落到罐顶都按实际轮廓计算。
    for (let i = 0; i < 12; i++) {
      const dz = r * (i - 5.5) / 6;
      const dx = Math.sqrt(r * r - dz * dz);
      const a = z + dz - r / 12, b = z + dz + r / 12;
      solid(x - dx, x + dx, a, b, 0, height + 0.14);
      platform(x - dx, x + dx, a, b, height + 0.14, height);
    }
  }

  // 地面保持齐平，红线圈出包点。两侧黄线直通 Mini。
  for (const x of [10.12, 17.08]) box(0.12, 0.012, 6.2, kit.aPaint, x, 0.006, z);
  for (const pz of [18.3, 24.5]) box(7.08, 0.012, 0.12, kit.aPaint, cx, 0.006, pz);
  for (const x of [9.83, 17.58]) volume(x, x + 0.072, 0.001, 0.009, 15.3, 30, kit.linePaint);
  for (const x of [10.98, 15.58]) {
    volume(x, x + 0.08, 0.001, 0.01, 24.6, 32, kit.linePaint);
    for (let i = 0; i < 3; i++) {
      box(1.54, 0.02, 2.18, kit.stepFace, x + 0.91, 0.001, 25.85 + i * 2.23);
      box(1.47, 0.02, 2.1, kit.metal, x + 0.91, 0.009, 25.85 + i * 2.23);
    }
  }
  for (const x of [VENT_X0 - 0.05, VENT_X1 + 0.05]) box(0.09, 0.04, 1.8, kit.hazard, x, 0.02, 31.1);
  box(1.98, 0.04, 0.09, kit.hazard, (VENT_X0 + VENT_X1) / 2, 0.02, 30.15);
  for (const x of [6.64 - WEST_SHIFT, 19.36]) {
    for (const [a, b] of [[12.7, 19], [26.2, 28], [29.86, 32]]) {
      volume(x - 0.045, x + 0.045, 0, 0.22, a, b, kit.stepFace);
    }
  }
}

function buildCrane({ kit, box }) {
  const { x0, x1, z } = MARKS.crane;
  const mid = (x0 + x1) / 2;
  const { x0: catX0, x1: catX1 } = MARKS.catwalk;
  const catMid = (catX0 + catX1) / 2;
  for (const y of [BRIDGE_Y - 0.74, BRIDGE_Y - 0.04]) box(x1 - x0, 0.1, 1.29, kit.lobbyGold, mid, y, z);
  box(1.24, 0.36, 1.32, kit.stepFace, 14.9, BRIDGE_Y - 0.92, z);
  for (const x of [6.97 - WEST_SHIFT, 8.26 - WEST_SHIFT, 17.84, 19.18]) {
    box(0.07, 0.014, 15.9, kit.linePaint, x, BRIDGE_Y + 0.008, 22.35);
  }
  for (const pz of [14.26, 30.45]) box(catX1 - catX0, 0.014, 0.07, kit.linePaint, catMid, BRIDGE_Y + 0.008, pz);
  for (const x of [8.36 - WEST_SHIFT, 17.74]) box(0.08, 0.2, 15.9, kit.stepFace, x, BRIDGE_Y - 0.09, 22.35);
  for (const x of [6.69 - WEST_SHIFT, 19.31]) {
    for (const pz of [13, 17.56, 26.9, 31.72]) {
      if (x > 19 && pz < 18) continue;
      const height = BRIDGE_Y + 1.4;
      box(0.17, height, 0.3, kit.beam, x, height / 2, pz);
    }
    for (const y of [4.95, 5.12, BRIDGE_Y - 0.45]) box(0.095, 0.075, 19.4, kit.trim, x, y, 22.3);
    for (const pz of [15.8, 19.12, 23.4, 28.9]) {
      box(0.29, 0.24, 0.54, kit.stepFace, x, 4.56, pz);
      box(0.31, 0.14, 0.44, kit.lobbyLight, x, 4.55, pz);
    }
  }
}

function frameDoor(ctx, span0, span1, fixed, along, h) {
  const { kit, box, volume } = ctx;
  const jamb = 0.16;
  const mat = kit.safetyYellow;
  const y = FLOOR_Y + h / 2;
  if (along === 'x') {
    const z = fixed;
    box(jamb, h, jamb, mat, span0, y, z);
    box(jamb, h, jamb, mat, span1, y, z);
    volume(span0, span1, FLOOR_Y + h, FLOOR_Y + h + 0.12, z - jamb / 2, z + jamb / 2, mat);
  } else {
    const x = fixed;
    box(jamb, h, jamb, mat, x, y, span0);
    box(jamb, h, jamb, mat, x, y, span1);
    volume(x - jamb / 2, x + jamb / 2, FLOOR_Y + h, FLOOR_Y + h + 0.12, span0, span1, mat);
  }
}

function buildMiniGate(ctx) {
  // 附房北侧单门进 A，外场的东入口在 outside.js。
  const z = 32.35;
  frameDoor(ctx, 10.5, 15.5, z, 'x', 3.05);
}

function addGlass(ctx, x0, x1, y0, y1, z0, z1) {
  const mesh = ctx.volume(x0, x1, y0, y1, z0, z1, ctx.kit.glass);
  if (!mesh) return;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
}

function windowRow(ctx, axis, fixed, a0, a1, y0, y1) {
  const pane = 1.55;
  const gap = 0.72;
  const yPane = 1.28;
  const yStep = 2.15;
  for (let a = a0; a + pane * 0.75 < a1; a += pane + gap) {
    const a2 = Math.min(a + pane, a1 - 0.05);
    for (let y = y0; y + 0.7 < y1; y += yStep) {
      const y2 = Math.min(y + yPane, y1);
      if (axis === 'x') addGlass(ctx, fixed, fixed + 0.05, y, y2, a, a2);
      else addGlass(ctx, a, a2, y, y2, fixed, fixed + 0.05);
    }
  }
}

function buildHeavenWindow(ctx) {
  const { kit, box, volume } = ctx;
  const z0 = HEAVEN_WIN.z0;
  const z1 = HEAVEN_WIN.z1;
  const y0 = BRIDGE_Y;
  const y1 = HEAVEN_HEAD;
  const x = 19.7;
  const jamb = 0.12;
  const mat = kit.metal;
  box(jamb, y1 - y0, jamb, mat, x, (y0 + y1) / 2, z0);
  box(jamb, y1 - y0, jamb, mat, x, (y0 + y1) / 2, z1);
  volume(x - 0.07, x + 0.07, y1 - 0.1, y1, z0, z1, mat);
}

function buildTowerShell(ctx) {
  const y0 = 5.3;
  const y1 = A_ROOF - 0.7;
  const east = 20;
  const width = east - A_WEST;
  const mid = (A_WEST + east) / 2;
  windowRow(ctx, 'x', A_WEST - 0.07, 12.8, 31.4, y0, y1);
  buildHeavenWindow(ctx);
  windowRow(ctx, 'z', 11.93, A_WEST + 0.5, 19.3, y0, y1);
  // 南立面：连续高窗、厂牌底带和分段压型钢板。
  const { box, kit } = ctx;
  const blue = new THREE.MeshStandardMaterial({ color: 0x326084 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x395467 });
  const facadeBottom = MEZZ_Y;
  box(width, A_ROOF - facadeBottom, 0.08, kit.metal, mid, (A_ROOF + facadeBottom) / 2, 32.65);
  box(width + 0.2, 0.8, 0.1, blue, mid, MEZZ_Y + 0.55, 32.75);
  for (const y of [BRIDGE_Y + 0.1, A_ROOF - 1.25]) {
    box(width - 0.5, 1.45, 0.12, glass, mid, y, 32.76);
    box(width + 0.2, 0.15, 0.42, kit.beam, mid, y - 0.78, 32.84);
    for (let x = A_WEST + 0.25; x < east; x += 1.5) {
      box(0.1, 1.45, 0.12, kit.trim, x, y, 32.86);
    }
  }
  box(width + 0.4, 0.4, 0.65, blue, mid, A_ROOF + 1, 32.56);
  for (const x of [A_WEST + 0.1, 19.9]) box(0.22, A_ROOF - MEZZ_Y + 1, 0.18, kit.beam, x, (A_ROOF + MEZZ_Y + 1) / 2, 32.74);
  const { group } = ctx;
  for (const [x, z] of [[10.2, 18], [15.6, 22], [12.4, 28]]) {
    const light = new THREE.PointLight(0xfff1d6, 8, 18, 2);
    light.castShadow = false;
    light.position.set(x, A_ROOF - 1.8, z);
    group.add(light);
  }
}

function buildHallStructure({ box, kit }) {
  const xWest = 6.72 - WEST_SHIFT, xEast = 19.24;
  // 屋架下弦高于天桥上的人物，端部坐在两侧墙柱上。
  for (const z of [14.5, 18.7, 23, 27.3, 31.7]) {
    for (const y of [A_ROOF - 1.12, A_ROOF - 0.12]) {
      box(xEast - xWest, 0.14, 0.14, kit.beam, (xWest + xEast) / 2, y, z);
    }
    const n = 10, span = (xEast - xWest) / n;
    for (let i = 0; i < n; i++) {
      const brace = box(Math.hypot(span, 1), 0.07, 0.09, kit.beam,
        xWest + (i + 0.5) * span, A_ROOF - 0.62, z);
      brace.rotation.z = (i % 2 ? -1 : 1) * Math.atan2(1, span);
    }
  }
  for (const x of [8.2, 11, 13.8, 16.6, 18.6]) {
    box(0.12, 0.14, 19.1, kit.trim, x, A_ROOF - 0.08, 22.3);
  }
  // 天桥托座固定在实墙，避开天堂梯口及黄房屋顶。
  for (const [wall, end, zs] of [
    [xWest, 8.15 - WEST_SHIFT, [15.8, 18.5, 27, 29.5]],
    [xEast, 17.95, [19.6, 23, 26, 30.7]],
  ]) {
    for (const z of zs) {
      const span = end - wall;
      box(Math.abs(span), 0.16, 0.2, kit.beam, (wall + end) / 2, BRIDGE_Y - SLAB - 0.08, z);
      const brace = box(Math.hypot(span, 0.85), 0.1, 0.14, kit.beam,
        (wall + end) / 2, BRIDGE_Y - SLAB - 0.51, z);
      brace.rotation.z = Math.atan2(0.85, span);
      // 墙面连接板与托座贴合。
      box(0.12, 1.08, 0.36, kit.trim, wall, BRIDGE_Y - SLAB - 0.48, z);
    }
  }
}

function buildRafters(ctx) {
  const { kit, box } = ctx;
  const rf = MARKS.rafters;
  if (!rf) return;
  const y = MEZZ_Y - SLAB - 0.18;
  const zc = (rf.z0 + rf.z1) / 2;
  const depth = Math.max(0.4, rf.z1 - rf.z0 - 0.35);
  for (let x = rf.x0 + 0.8; x < rf.x1 - 0.2; x += 2.4) {
    box(0.16, 0.22, depth, kit.beam, x, y, zc);
  }
}

export function buildASite(ctx) {
  buildLobby(ctx);
  buildVentCap(ctx);
  buildCanisters(ctx);
  buildCrane(ctx);
  buildRafters(ctx);
  buildHallStructure(ctx);
  buildMiniGate(ctx);
  buildTowerShell(ctx);
  buildEastWing(ctx);
}
