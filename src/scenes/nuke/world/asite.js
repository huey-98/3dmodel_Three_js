// A 区视觉：铁皮屋、蓝色吱吱双开门、纯黄栏杆、白罐红箍、黄吊车、Mini 黄门框。
// 额外碰撞：金属台、两座罐身与罐顶、铁皮屋门前的木箱。门洞不加 solid。
import * as THREE from 'three';
import { MARKS, FLOOR_Y, HUT_Y, MEZZ_Y, SLAB, A_ROOF, BRIDGE_Y, HEAVEN_HEAD, HEAVEN_WIN } from '../layout.js';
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
  const { kit, volume, box } = ctx;
  const h = MARKS.hut;
  const inset = 0.5;
  const t = 0.08;
  const y0 = FLOOR_Y;
  const y1 = HUT_Y - 0.02;
  const ix0 = h.x0 + inset + t;
  const ix1 = h.x1 - inset - t;
  volume(ix0, ix1, y0, y1, h.z0 + 0.2, h.z0 + 0.2 + t, kit.metal);
  volume(ix0, ix1, y0, y1, h.z1 - 0.2 - t, h.z1 - 0.2, kit.metal);

  const westGap = largestGap(edgeWalls(h, 'west', FLOOR_Y), 1.1);
  const wx0 = h.x0 + inset;
  const wx1 = wx0 + t;
  if (westGap && westGap.len < (h.z1 - h.z0) * 0.85) {
    volume(wx0, wx1, y0, y1, h.z0 + 0.2, westGap.from - 0.04, kit.metal);
    volume(wx0, wx1, y0, y1, westGap.to + 0.04, h.z1 - 0.2, kit.metal);
    const jamb = 0.14;
    const head = 1.92;
    const fx = (wx0 + wx1) / 2;
    box(jamb, head, jamb, kit.metal, fx, FLOOR_Y + head / 2, westGap.from);
    box(jamb, head, jamb, kit.metal, fx, FLOOR_Y + head / 2, westGap.to);
    volume(fx - jamb / 2, fx + jamb / 2, FLOOR_Y + head, FLOOR_Y + head + 0.1, westGap.from, westGap.to, kit.metal);
  } else {
    volume(wx0, wx1, y0, y1, h.z0 + 0.2, h.z1 - 0.2, kit.metal);
  }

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
  const mat = kit.blueDoor;
  box(0.16, h, 0.16, mat, x, FLOOR_Y + h / 2, a);
  box(0.16, h, 0.16, mat, x, FLOOR_Y + h / 2, b);
  volume(x - 0.1, x + 0.1, FLOOR_Y + h, FLOOR_Y + h + 0.14, a, b, mat);
  // 两扇分别贴左右门框，中间留出走道。不加 solid。
  const span = b - a;
  const margin = 0.06;
  let leaf = Math.min(0.62, span * 0.28);
  if (span - leaf * 2 - margin * 2 < 0.9) leaf = Math.max(0.28, (span - 0.9 - margin * 2) / 2);
  const leafH = h - 0.12;
  const yLeaf = FLOOR_Y + leafH / 2;
  box(0.07, leafH, leaf, mat, x + 0.12, yLeaf, a + margin + leaf / 2);
  box(0.07, leafH, leaf, mat, x + 0.12, yLeaf, b - margin - leaf / 2);
}

function buildARails(ctx) {
  const { kit, box } = ctx;
  const c = MARKS.aCanisters;
  const z = c.z - 1.55;
  const x0 = c.x - 2.8;
  const x1 = c.x + 2.8;
  const y0 = FLOOR_Y;
  const mat = kit.safetyYellow;
  box(x1 - x0, 0.05, 0.05, mat, (x0 + x1) / 2, y0 + 1.02, z);
  box(x1 - x0, 0.04, 0.04, mat, (x0 + x1) / 2, y0 + 0.52, z);
  for (let x = x0; x <= x1; x += 1.5) {
    box(0.06, 1.05, 0.06, mat, x, y0 + 0.52, z);
  }
}

function buildCanisters(ctx) {
  const { kit, group, platform, solid, volume } = ctx;
  const c = MARKS.aCanisters;
  const deckH = 0.3;
  const deckTop = FLOOR_Y + deckH;
  const r = 1.38;
  const h = 3.4;
  const sep = 1.5;
  // 略偏西、偏南，北侧留给 z=12 墙边的通道，东侧留给 x=20 的门。
  const pairX = c.x - 0.35;
  const pairZ = c.z + 0.4;
  const xWest = pairX - sep - r;
  const xEast = pairX + sep + r;
  const zNorth = pairZ - r;
  const zSouth = pairZ + r;
  const deckX0 = xWest - 0.85;
  const deckX1 = xEast + 0.9;
  const deckZ0 = zNorth - 0.22;
  const deckZ1 = zSouth + 0.95;
  volume(deckX0, deckX1, FLOOR_Y + 0.01, deckTop, deckZ0, deckZ1, kit.metal);
  platform(deckX0, deckX1, deckZ0, deckZ1, deckTop, FLOOR_Y);

  const base = deckTop + 0.005;
  for (const dx of [-sep, sep]) {
    const x = pairX + dx;
    const z = pairZ;
    cyl(group, r, r, h, kit.tankWhite, x, base + h / 2, z, 24);
    cyl(group, r + 0.07, r + 0.07, 0.16, kit.tankBand, x, base + h * 0.72, z, 24);
    cyl(group, r + 0.07, r + 0.07, 0.16, kit.tankBand, x, base + h * 0.28, z, 24);
    cyl(group, r * 0.96, r * 0.96, 0.05, kit.trim, x, base + h - 0.02, z, 24);
    // 只挡两座罐的占地，顶到罐顶。台面四周不挡。
    const top = base + h;
    solid(x - r, x + r, z - r, z + r, FLOOR_Y, top);
    platform(x - r, x + r, z - r, z + r, top, top - 0.16);
  }
}

function buildCrane(ctx) {
  const { kit, volume, box } = ctx;
  const c = MARKS.crane;
  const z = c.z != null ? c.z : (c.z0 + c.z1) / 2;
  const yTop = MEZZ_Y - SLAB - 0.03;
  const yBot = yTop - 0.48;
  const mat = kit.craneYellow;
  volume(c.x0, c.x1, yBot, yTop, z - 0.14, z + 0.14, mat);
  volume(c.x0, c.x1, yBot, yBot + 0.06, z - 0.36, z + 0.36, mat);
  volume(c.x0, c.x1, yTop - 0.06, yTop, z - 0.32, z + 0.32, mat);
  box(0.34, 0.26, 0.34, mat, (c.x0 + c.x1) / 2, yBot - 0.16, z);
}

function addSign(group, mat, w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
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
  const { kit, group } = ctx;
  // 北侧两扇门进 A。东侧门是警家经连廊进来的口，南侧已封死。
  const z = 32.35;
  frameDoor(ctx, 7.2, 10.6, z, 'x', 3.05);
  frameDoor(ctx, 16.2, 19.4, z, 'x', 3.05);
  frameDoor(ctx, 35.7, 37.4, 20.2, 'z', 2.28);
  addSign(group, kit.aSign, 0.06, 0.84, 0.84, 20.42, FLOOR_Y + 3.15, 36.55);
}

function addGlass(ctx, x0, x1, y0, y1, z0, z1) {
  const mesh = ctx.volume(x0, x1, y0, y1, z0, z1, ctx.kit.glass);
  if (!mesh) return;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
}

function windowRow(ctx, axis, fixed, a0, a1, y0, y1, holes = []) {
  const pane = 1.55;
  const gap = 0.72;
  const yPane = 1.28;
  const yStep = 2.15;
  for (let a = a0; a + pane * 0.75 < a1; a += pane + gap) {
    const a2 = Math.min(a + pane, a1 - 0.05);
    for (let y = y0; y + 0.7 < y1; y += yStep) {
      const y2 = Math.min(y + yPane, y1);
      const blocked = holes.some((h) => a2 > h.a0 && a < h.a1 && y2 > h.y0 && y < h.y1);
      if (blocked) continue;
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
  for (const z of [22.75, 24.45]) {
    box(0.07, y1 - y0 - 0.16, 0.07, mat, x, (y0 + y1) / 2 + 0.04, z);
  }
}

function buildTowerShell(ctx) {
  const y0 = 5.3;
  const y1 = A_ROOF - 0.7;
  windowRow(ctx, 'x', 5.93, 12.8, 31.4, y0, y1);
  windowRow(ctx, 'x', 20.02, 12.8, 31.4, y0, y1, [{
    a0: HEAVEN_WIN.z0 - 0.15,
    a1: HEAVEN_WIN.z1 + 0.15,
    y0: BRIDGE_Y - SLAB,
    y1: HEAVEN_HEAD + 0.2,
  }]);
  buildHeavenWindow(ctx);
  windowRow(ctx, 'z', 11.93, 6.5, 19.3, y0, y1);
  windowRow(ctx, 'z', 32.62, 6.5, 19.3, y0, y1);
  const { group } = ctx;
  for (const [x, z] of [[10.2, 18], [15.6, 22], [12.4, 28]]) {
    const light = new THREE.PointLight(0xfff1d6, 46, 26, 2);
    light.castShadow = false;
    light.position.set(x, 8.2, z);
    group.add(light);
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
  buildHut(ctx);
  buildHutCrates(ctx);
  buildSqueaky(ctx);
  buildARails(ctx);
  buildCanisters(ctx);
  buildCrane(ctx);
  buildRafters(ctx);
  buildMiniGate(ctx);
  buildTowerShell(ctx);
}
