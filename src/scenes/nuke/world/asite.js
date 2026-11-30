// A 区视觉：铁皮屋、橙色吱吱门、黄栏杆、反应罐、吊车梁、天堂栏板。
// 额外碰撞：反应罐顶面、铁皮屋门前的木箱、布局没做栏板时的天堂 solid。
import * as THREE from 'three';
import { MARKS, WALLS, FLOOR_Y, HUT_Y, MEZZ_Y, SLAB, VOID_Y } from '../layout.js';
import { edgeWalls, largestGap } from './helpers.js';

function cyl(group, rTop, rBot, h, mat, x, y, z, seg = 16) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function buildHut(ctx) {
  const { kit, volume } = ctx;
  const h = MARKS.hut;
  const inset = 0.5;
  const t = 0.08;
  const y0 = FLOOR_Y;
  const y1 = HUT_Y - 0.02;
  const ix0 = h.x0 + inset + t;
  const ix1 = h.x1 - inset - t;
  volume(h.x0 + inset, h.x0 + inset + t, y0, y1, h.z0 + 0.2, h.z1 - 0.2, kit.metal);
  volume(ix0, ix1, y0, y1, h.z0 + 0.2, h.z0 + 0.2 + t, kit.metal);
  volume(ix0, ix1, y0, y1, h.z1 - 0.2 - t, h.z1 - 0.2, kit.metal);

  const info = edgeWalls(h, 'east', FLOOR_Y);
  const gap = largestGap(info, 1.1);
  const x0 = h.x1 - inset - t;
  const x1 = h.x1 - inset;
  if (gap && gap.len < (h.z1 - h.z0) * 0.85) {
    volume(x0, x1, y0, y1, h.z0 + 0.2, gap.from - 0.04, kit.metal);
    volume(x0, x1, y0, y1, gap.to + 0.04, h.z1 - 0.2, kit.metal);
  } else {
    const zc = (h.z0 + h.z1) / 2;
    volume(x0, x1, y0, y1, h.z0 + 0.2, zc - 0.9, kit.metal);
    volume(x0, x1, y0, y1, zc + 0.9, h.z1 - 0.2, kit.metal);
  }

  const lip = 0.06;
  const y = HUT_Y + 0.02;
  volume(h.x0 - 0.15, h.x1 + 0.15, y, y + lip, h.z0 - 0.15, h.z0 + 0.22, kit.metal);
  volume(h.x0 - 0.15, h.x1 + 0.15, y, y + lip, h.z1 - 0.22, h.z1 + 0.15, kit.metal);
  volume(h.x0 - 0.15, h.x0 + 0.22, y, y + lip, h.z0, h.z1, kit.metal);
  volume(h.x1 - 0.22, h.x1 + 0.15, y, y + lip, h.z0, h.z1, kit.metal);
}

function buildHutCrates(ctx) {
  const h = MARKS.hut;
  const info = edgeWalls(h, 'east', FLOOR_Y);
  const gap = largestGap(info, 1.1);
  const size = 1.15;
  const x = h.x1 + 0.55 + size / 2;
  let z = (h.z0 + h.z1) / 2 - 1.8;
  if (gap && gap.len < (h.z1 - h.z0) * 0.8) {
    const north = gap.from - h.z0;
    const south = h.z1 - gap.to;
    if (north >= south && north >= size + 0.6) z = gap.from - 0.4 - size / 2;
    else if (south >= size + 0.6) z = gap.to + 0.4 + size / 2;
  }
  ctx.crate(size, x, z, FLOOR_Y);
  ctx.crate(1.05, x + 1.15, z, FLOOR_Y);
}

function buildSqueaky(ctx) {
  const { kit, box, volume } = ctx;
  const s = MARKS.squeaky;
  const info = edgeWalls(s, 'east', FLOOR_Y);
  const gap = largestGap(info, 1.1);
  let a = gap ? gap.from : (s.z0 + s.z1) / 2 - 0.9;
  let b = gap ? gap.to : (s.z0 + s.z1) / 2 + 0.9;
  if (b - a > 3.2) {
    const mid = (a + b) / 2;
    a = mid - 0.9;
    b = mid + 0.9;
  }
  const x = s.x1 - 0.08;
  const h = 2.45;
  box(0.16, h, 0.16, kit.door, x, FLOOR_Y + h / 2, a);
  box(0.16, h, 0.16, kit.door, x, FLOOR_Y + h / 2, b);
  volume(x - 0.1, x + 0.1, FLOOR_Y + h, FLOOR_Y + h + 0.14, a, b, kit.door);
  // 门扇偏到一侧，门洞中线留空，也不加 solid。
  const leaf = Math.min(0.7, (b - a) * 0.4);
  box(0.07, h - 0.12, leaf, kit.door, x + 0.12, FLOOR_Y + (h - 0.12) / 2, a + 0.08 + leaf / 2);
}

function buildARails(ctx) {
  const { kit, box } = ctx;
  const c = MARKS.aCanisters;
  const z = c.z - 1.55;
  const x0 = c.x - 2.8;
  const x1 = c.x + 2.8;
  const y0 = FLOOR_Y;
  box(x1 - x0, 0.05, 0.05, kit.hazard, (x0 + x1) / 2, y0 + 1.02, z);
  box(x1 - x0, 0.04, 0.04, kit.hazard, (x0 + x1) / 2, y0 + 0.52, z);
  for (let x = x0; x <= x1; x += 1.5) {
    box(0.06, 1.05, 0.06, kit.hazard, x, y0 + 0.52, z);
  }
}

function buildCanisters(ctx) {
  const { kit, group, platform } = ctx;
  const c = MARKS.aCanisters;
  const tanks = [
    { dx: -1.7, dz: -0.45, r: 0.68, h: 2.25 },
    { dx: 0.15, dz: 0.15, r: 0.55, h: 1.48 },
    { dx: 1.75, dz: -0.25, r: 0.62, h: 2.05 },
  ];
  for (const t of tanks) {
    const x = c.x + t.dx;
    const z = c.z + t.dz;
    cyl(group, t.r, t.r, t.h, kit.metal, x, FLOOR_Y + t.h / 2, z);
    cyl(group, t.r + 0.03, t.r + 0.03, 0.14, kit.hazard, x, FLOOR_Y + t.h * 0.62, z);
    cyl(group, t.r * 0.92, t.r * 0.92, 0.1, kit.trim, x, FLOOR_Y + t.h - 0.05, z);
    platform(x - t.r, x + t.r, z - t.r, z + t.r, FLOOR_Y + t.h, FLOOR_Y);
  }
}

function buildCrane(ctx) {
  const { kit, volume, box } = ctx;
  const c = MARKS.crane;
  const z = c.z != null ? c.z : (c.z0 + c.z1) / 2;
  const yTop = MEZZ_Y - SLAB - 0.03;
  const yBot = yTop - 0.48;
  volume(c.x0, c.x1, yBot, yTop, z - 0.14, z + 0.14, kit.beam);
  volume(c.x0, c.x1, yBot, yBot + 0.06, z - 0.36, z + 0.36, kit.beam);
  volume(c.x0, c.x1, yTop - 0.06, yTop, z - 0.32, z + 0.32, kit.beam);
  box(0.34, 0.26, 0.34, kit.hazard, (c.x0 + c.x1) / 2, yBot - 0.16, z);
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

function railExists(x0, x1, z0, z1) {
  const ax0 = Math.min(x0, x1);
  const ax1 = Math.max(x0, x1);
  const az0 = Math.min(z0, z1);
  const az1 = Math.max(z0, z1);
  const longX = ax1 - ax0 >= az1 - az0;
  for (const w of WALLS) {
    const bottom = w.bottom != null ? w.bottom : VOID_Y;
    const top = w.top != null ? w.top : Infinity;
    if (top <= MEZZ_Y + 0.2 || bottom >= MEZZ_Y + 1.0) continue;
    const wx0 = Math.min(w.x0, w.x1);
    const wx1 = Math.max(w.x0, w.x1);
    const wz0 = Math.min(w.z0, w.z1);
    const wz1 = Math.max(w.z0, w.z1);
    if (longX) {
      const near = wz1 >= az0 - 0.9 && wz0 <= az1 + 0.9;
      const ox = Math.min(ax1, wx1) - Math.max(ax0, wx0);
      if (near && ox > (ax1 - ax0) * 0.45) return true;
    } else {
      const near = wx1 >= ax0 - 0.9 && wx0 <= ax1 + 0.9;
      const oz = Math.min(az1, wz1) - Math.max(az0, wz0);
      if (near && oz > (az1 - az0) * 0.45) return true;
    }
  }
  return false;
}

function addHeavenRail(ctx, x0, x1, z0, z1) {
  if (Math.abs(x1 - x0) < 0.45 || Math.abs(z1 - z0) < 0.45) return;
  if (railExists(x0, x1, z0, z1)) return;
  const { volume, solid, kit } = ctx;
  volume(x0, x1, MEZZ_Y, MEZZ_Y + 1.05, z0, z1, kit.panel);
  volume(x0, x1, MEZZ_Y + 1.05, MEZZ_Y + 1.2, z0, z1, kit.hazard);
  solid(x0, x1, z0, z1, MEZZ_Y, MEZZ_Y + 1.2);
}

function buildHeavenRails(ctx) {
  const src = MARKS.heaven;
  const h = {
    x0: Math.min(src.x0, src.x1),
    x1: Math.max(src.x0, src.x1),
    z0: Math.min(src.z0, src.z1),
    z1: Math.max(src.z0, src.z1),
  };
  const t = 0.8;
  const span = h.x1 - h.x0;
  const gap = Math.min(2.2, Math.max(1.6, span - 1.6));
  const mid = (h.x0 + h.x1) / 2;
  const half = gap / 2;
  addHeavenRail(ctx, h.x0, h.x1, h.z0 - t, h.z0);
  addHeavenRail(ctx, h.x0 - t, h.x0, h.z0 - t, h.z1 + t);
  addHeavenRail(ctx, h.x1, h.x1 + t, h.z0 - t, h.z1 + t);
  // 南缘中段留缺口，不加板。
  addHeavenRail(ctx, h.x0, mid - half, h.z1, h.z1 + t);
  addHeavenRail(ctx, mid + half, h.x1, h.z1, h.z1 + t);
}

export function buildASite(ctx) {
  buildHut(ctx);
  buildHutCrates(ctx);
  buildSqueaky(ctx);
  buildARails(ctx);
  buildCanisters(ctx);
  buildCrane(ctx);
  buildRafters(ctx);
  buildHeavenRails(ctx);
}
