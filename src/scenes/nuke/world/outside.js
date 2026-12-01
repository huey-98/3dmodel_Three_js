// 外场：筒仓、红箱、蓝箱、车库门框与屋架、水泥挡、围栏和路缘线。
// 碰撞有筒身环、红箱顶面、蓝箱箱体和顶面。路缘线不挡人。
import * as THREE from 'three';
import { MARKS, FLOORS, CEILS, STAIRS, FLOOR_Y, MEZZ_Y, SLAB } from '../layout.js';
import { edgeWalls, largestGap } from './helpers.js';

function cyl(group, rTop, rBot, h, mat, x, y, z, seg = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function ceilAt(x, z) {
  let y = null;
  for (const c of CEILS) {
    if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
    if (y == null || c.bottom < y) y = c.bottom;
  }
  return y;
}

// 四条厚板围成筒壁。方框四角留空，人可以贴着圆柱绕行，进不去筒心。
function siloRing(solid, x, z, r, y0, y1) {
  const thick = Math.min(Math.max(0.9, r * 0.28), r * 0.42);
  const inner = r - thick;
  const reach = inner + thick * 0.28;
  solid(x - reach, x + reach, z + inner, z + r, y0, y1);
  solid(x - reach, x + reach, z - r, z - inner, y0, y1);
  solid(x + inner, x + r, z - reach, z + reach, y0, y1);
  solid(x - r, x - inner, z - reach, z + reach, y0, y1);
}

function buildSilo(ctx) {
  const { kit, group, solid } = ctx;
  const s = MARKS.silo;
  const r = s.r || 3.6;
  const y0 = FLOOR_Y;
  const y1 = MEZZ_Y - SLAB;
  // 筒身停在楼板底以下 2 厘米，避免和筒仓顶楼板共面闪烁。碰撞仍顶到楼板底。
  const h = Math.max(0.2, y1 - y0 - 0.02);
  cyl(group, r, r, h, kit.concrete, s.x, y0 + h / 2, s.z, 24);
  cyl(group, r + 0.05, r + 0.05, 0.22, kit.safetyYellow, s.x, y0 + 1.15, s.z, 24);
  cyl(group, r + 0.08, r + 0.14, 0.28, kit.concrete, s.x, y0 + 0.14, s.z, 24);
  siloRing(solid, s.x, s.z, r, y0, y1);
}

function buildRedBoxes(ctx) {
  const { box, platform, kit } = ctx;
  const w = 2.6;
  const h = 2.6;
  const d = 2.4;
  for (const mark of [MARKS.tRed, MARKS.ctRed]) {
    const x = mark.x;
    const z = mark.z;
    box(w, h, d, kit.redBox, x, FLOOR_Y + h / 2, z);
    const face = box(0.04, 1.7, 1.1, kit.dark, x + w / 2 + 0.045, FLOOR_Y + 1.15, z);
    if (face) face.castShadow = false;
    platform(x - w / 2, x + w / 2, z - d / 2, z + d / 2, FLOOR_Y + h, FLOOR_Y);
  }
}

function buildBlueBox(ctx) {
  const { box, platform, solid, kit } = ctx;
  const red = MARKS.tRed;
  const w = 2.6;
  const h = 2.6;
  const d = 2.4;
  const x = red.x + w + 0.4;
  const z = red.z;
  box(w, h, d, kit.blueBox, x, FLOOR_Y + h / 2, z);
  const face = box(1.15, 1.7, 0.04, kit.dark, x, FLOOR_Y + 1.15, z + d / 2 + 0.03);
  if (face) face.castShadow = false;
  platform(x - w / 2, x + w / 2, z - d / 2, z + d / 2, FLOOR_Y + h, FLOOR_Y);
  solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, FLOOR_Y, FLOOR_Y + h);
}

function buildCurbLines(ctx) {
  const { box, kit } = ctx;
  const mat = kit.safetyYellow.clone();
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -3;
  mat.polygonOffsetUnits = -3;
  const y = FLOOR_Y + 0.012;
  const south = box(34, 0.012, 0.14, mat, 4, y, 58.4);
  const lane = box(12, 0.012, 0.12, mat, 8, y, 50.6);
  const tick = box(0.12, 0.012, 1.4, mat, -3.6, y, 57.2);
  for (const line of [south, lane, tick]) {
    if (!line) continue;
    line.castShadow = false;
  }
}

function frameWest(ctx, x, z0, z1, height, mat) {
  const { box, volume } = ctx;
  const jamb = 0.32;
  const y0 = FLOOR_Y;
  box(jamb, height, jamb, mat, x, y0 + height / 2, z0);
  box(jamb, height, jamb, mat, x, y0 + height / 2, z1);
  volume(x - jamb / 2, x + jamb / 2, y0 + height, y0 + height + 0.28, z0, z1, mat);
}

function buildGarage(ctx) {
  const { kit, box, volume } = ctx;
  const g = MARKS.garage;
  const cx = (g.x0 + g.x1) / 2;
  const cz = (g.z0 + g.z1) / 2;
  const ceil = ceilAt(cx, cz);
  const yTop = (ceil ?? FLOOR_Y + 4.3) - 0.15;
  const info = edgeWalls(g, 'west', FLOOR_Y);
  const gap = largestGap(info, 1.5) || { from: g.z0 + 0.35, to: g.z1 - 0.35 };
  const mouthH = Math.max(2.8, yTop - FLOOR_Y - 0.35);
  frameWest(ctx, g.x0 + 0.2, gap.from, gap.to, mouthH, kit.metal);

  const span = Math.max(1, g.x1 - g.x0 - 1.2);
  const beamY = yTop - 0.35;
  for (let i = 1; i <= 4; i++) {
    const z = g.z0 + (g.z1 - g.z0) * (i / 5);
    box(span, 0.14, 0.14, kit.beam, cx + 0.15, beamY, z);
  }
  box(0.16, 0.16, Math.max(0.4, g.z1 - g.z0 - 1.2), kit.beam, cx + 0.15, beamY + 0.18, cz);

  // 内壁偏暗，西侧大口不封。
  const inset = 0.42;
  const wallTop = Math.min(yTop - 0.3, FLOOR_Y + 3.6);
  volume(g.x1 - inset - 0.1, g.x1 - inset, FLOOR_Y, wallTop, g.z0 + 0.35, g.z1 - 0.35, kit.dark);
  volume(g.x0 + 0.55, g.x1 - inset, FLOOR_Y, wallTop, g.z0 + 0.28, g.z0 + 0.4, kit.dark);
  volume(g.x0 + 0.55, g.x1 - inset, FLOOR_Y, wallTop, g.z1 - 0.4, g.z1 - 0.28, kit.dark);
  if (ceil != null) {
    const liner = volume(g.x0 + 0.7, g.x1 - 0.5, ceil - 0.22, ceil - 0.06, g.z0 + 0.45, g.z1 - 0.45, kit.dark);
    if (liner) liner.castShadow = false;
  }
}

function segDist(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const den = abx * abx + abz * abz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / den));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

function buildYard(ctx) {
  const { kit, box } = ctx;
  const s = MARKS.silo;
  const g = MARKS.garage;
  const xLook0 = Math.min(s.x - (s.r || 3), MARKS.tRed.x) - 2;
  const xLook1 = Math.max(g.x1, MARKS.ctRed.x) + 2;
  let edgeZ = -Infinity;
  let x0 = xLook0;
  let x1 = xLook1;
  for (const f of FLOORS) {
    if (Math.abs(f.top - FLOOR_Y) > 0.25) continue;
    if (f.x1 < xLook0 || f.x0 > xLook1) continue;
    if (f.z1 < s.z) continue;
    if (f.z1 > edgeZ) {
      edgeZ = f.z1;
      x0 = Math.max(f.x0, xLook0);
      x1 = Math.min(f.x1, xLook1);
    }
  }
  if (!Number.isFinite(edgeZ) || x1 - x0 < 4) return;
  const z = edgeZ - 0.4;
  const y = FLOOR_Y;
  box(x1 - x0, 0.05, 0.05, kit.metal, (x0 + x1) / 2, y + 1.05, z);
  box(x1 - x0, 0.04, 0.04, kit.trim, (x0 + x1) / 2, y + 0.55, z);
  for (let x = x0; x < x1 - 0.3; x += 2.4) {
    const w = Math.min(2.2, x1 - x - 0.08);
    const panel = box(w, 0.85, 0.04, kit.grate, x + w / 2, y + 0.55, z);
    if (panel) panel.castShadow = false;
    box(0.07, 1.12, 0.07, kit.metal, x, y + 0.56, z);
  }
  box(0.07, 1.12, 0.07, kit.metal, x1, y + 0.56, z);

  // 水泥挡靠南缘，离开筒仓到车库门口的视线。
  const ax = s.x + (s.r || 3);
  const az = s.z;
  const bx = g.x0;
  const bz = (g.z0 + g.z1) / 2;
  const spots = [0.22, 0.5, 0.78];
  for (const t of spots) {
    const x = x0 + (x1 - x0) * t;
    const jz = z - 1.35;
    if (segDist(x, jz, ax, az, bx, bz) < 4) continue;
    box(2.2, 0.82, 0.5, kit.concrete, x, y + 0.41, jz);
  }
}

function buildSecretRails(ctx) {
  const { box, kit } = ctx;
  for (const stair of STAIRS) {
    if (stair.x0 < 30 || stair.x0 > 38) continue;
    const x = stair.x0 + 0.28;
    const rise = stair.to - stair.from;
    const len = stair.z1 - stair.z0;
    const southHigh = stair.dir === '-z';
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const z = stair.z0 + len * (southHigh ? 1 - t : t);
      const y = stair.from + rise * t;
      box(0.06, 0.85, 0.06, kit.safetyYellow, x, y + 0.42, z);
    }
  }
}

export function buildOutside(ctx) {
  buildSilo(ctx);
  buildRedBoxes(ctx);
  buildBlueBox(ctx);
  buildCurbLines(ctx);
  buildGarage(ctx);
  buildYard(ctx);
  buildSecretRails(ctx);
}
