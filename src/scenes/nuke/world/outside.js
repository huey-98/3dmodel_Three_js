// 外场：筒仓、红箱、蓝箱、车库门框与屋架、水泥挡、围栏和路缘线。
// 碰撞有筒身环、红箱顶面、蓝箱箱体和顶面。路缘线不挡人。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import { MARKS, FLOORS, CEILS, STAIRS, FLOOR_Y, MEZZ_Y, SLAB } from '../layout.js';
import { edgeWalls, largestGap } from './helpers.js';

function cyl(group, rTop, rBot, h, mat, x, y, z, seg = 12) {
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
  cyl(group, r, r, h, kit.concrete, s.x, y0 + h / 2, s.z, 14);
  cyl(group, r + 0.05, r + 0.05, 0.22, kit.safetyYellow, s.x, y0 + 1.15, s.z, 14);
  cyl(group, r + 0.08, r + 0.14, 0.28, kit.concrete, s.x, y0 + 0.14, s.z, 14);
  siloRing(solid, s.x, s.z, r, y0, y1);

  // 偏西侧的窄排气塔抬高轮廓；主筒仓顶仍是 4.6 米，塔脚外保留连续可走面。
  const stackX = s.x - 2.45;
  const stackR = 0.72;
  const stackBottom = MEZZ_Y;
  const stackTop = 8.2;
  cyl(group, stackR, stackR * 1.08, stackTop - stackBottom, kit.concrete, stackX,
    (stackTop + stackBottom) / 2, s.z, 12);
  cyl(group, stackR + 0.12, stackR + 0.12, 0.16, kit.safetyYellow,
    stackX, 6.65, s.z, 12);
  cyl(group, stackR + 0.22, stackR + 0.08, 0.3, kit.metal,
    stackX, stackTop - 0.08, s.z, 12);
  solid(stackX - stackR, stackX + stackR, s.z - stackR, s.z + stackR, stackBottom, stackTop);
}

function buildRedBoxes(ctx) {
  const { box, platform, solid, kit } = ctx;
  const small = MARKS.tRed;
  box(2.6, 2.6, 2.4, kit.redBox, small.x, FLOOR_Y + 1.3, small.z);
  const smallFace = box(0.04, 1.7, 1.1, kit.dark, small.x + 1.345, FLOOR_Y + 1.15, small.z);
  if (smallFace) smallFace.castShadow = false;
  platform(small.x - 1.3, small.x + 1.3, small.z - 1.2, small.z + 1.2, FLOOR_Y + 2.6, FLOOR_Y);

  // 靠车库的红色长箱：门端朝向车库，长边平行外场通道。
  const mark = MARKS.ctRed;
  const w = 6.2;
  const h = 2.8;
  const d = 2.8;
  box(w, h, d, kit.redBox, mark.x, FLOOR_Y + h / 2, mark.z);
  const doors = box(0.05, 2.12, 2.1, kit.dark, mark.x + w / 2 + 0.04, FLOOR_Y + 1.32, mark.z);
  if (doors) doors.castShadow = false;
  const seam = box(0.06, 2.12, 0.045, kit.safetyYellow,
    mark.x + w / 2 + 0.08, FLOOR_Y + 1.32, mark.z);
  if (seam) seam.castShadow = false;
  for (let x = mark.x - w / 2 + 0.18; x <= mark.x + w / 2 - 0.1; x += 0.52) {
    for (const z of [mark.z - d / 2 - 0.025, mark.z + d / 2 + 0.025]) {
      const rib = box(0.055, h - 0.18, 0.055, kit.metal, x, FLOOR_Y + h / 2, z);
      if (rib) rib.castShadow = false;
    }
  }
  for (const x of [mark.x - w / 2 + 0.08, mark.x + w / 2 - 0.08]) {
    for (const z of [mark.z - d / 2 + 0.08, mark.z + d / 2 - 0.08]) {
      box(0.2, 0.16, 0.2, kit.metal, x, FLOOR_Y + h + 0.03, z);
    }
  }
  platform(mark.x - w / 2, mark.x + w / 2, mark.z - d / 2, mark.z + d / 2, FLOOR_Y + h, FLOOR_Y);
  solid(mark.x - w / 2, mark.x + w / 2, mark.z - d / 2, mark.z + d / 2, FLOOR_Y, FLOOR_Y + h);
}

// 外场红房是独立的小型建筑，墙体碰撞与可见墙板使用同一组尺寸。
function buildRedHouse(ctx) {
  const { box, solid, kit } = ctx;
  const x = 8;
  const z = 58.5;
  const w = 6;
  const d = 5;
  const h = 3.1;
  const t = 0.24;
  const doorW = 1.25;
  const frontZ = z + d / 2;
  const wall = kit.redBox;

  // 北、东、西三面完整，南面留单门洞。
  box(w, h, t, wall, x, FLOOR_Y + h / 2, z - d / 2);
  solid(x - w / 2, x + w / 2, z - d / 2 - t / 2, z - d / 2 + t / 2, FLOOR_Y, FLOOR_Y + h);
  box(t, h, d, wall, x - w / 2, FLOOR_Y + h / 2, z);
  box(t, h, d, wall, x + w / 2, FLOOR_Y + h / 2, z);
  solid(x - w / 2 - t / 2, x - w / 2 + t / 2, z - d / 2, z + d / 2, FLOOR_Y, FLOOR_Y + h);
  solid(x + w / 2 - t / 2, x + w / 2 + t / 2, z - d / 2, z + d / 2, FLOOR_Y, FLOOR_Y + h);
  const sideW = (w - doorW) / 2;
  for (const sign of [-1, 1]) {
    const segW = sideW;
    const segX = x + sign * (doorW / 2 + segW / 2);
    box(segW, h, t, wall, segX, FLOOR_Y + h / 2, frontZ);
    solid(segX - segW / 2, segX + segW / 2, frontZ - t / 2, frontZ + t / 2, FLOOR_Y, FLOOR_Y + h);
  }
  box(doorW, 0.42, t, wall, x, FLOOR_Y + h - 0.21, frontZ);
  solid(x - doorW / 2, x + doorW / 2, frontZ - t / 2, frontZ + t / 2, FLOOR_Y + h - 0.42, FLOOR_Y + h);
  box(w + 0.3, 0.22, d + 0.3, kit.concrete, x, FLOOR_Y + h + 0.11, z);
  solid(x - w / 2 - 0.15, x + w / 2 + 0.15, z - d / 2 - 0.15, z + d / 2 + 0.15, FLOOR_Y + h, FLOOR_Y + h + 0.22);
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

function k1SignMaterial() {
  const map = canvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b90f19';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f4f6f8';
    ctx.lineWidth = 10;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 92px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('K1', w / 2, h / 2 + 4);
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.08 });
}

function buildGarage(ctx) {
  const { kit, box, volume, group } = ctx;
  const g = MARKS.garage;
  const cx = (g.x0 + g.x1) / 2;
  const cz = (g.z0 + g.z1) / 2;
  const ceil = ceilAt(cx, cz);
  const yTop = (ceil ?? FLOOR_Y + 4.3) - 0.15;
  const info = edgeWalls(g, 'west', FLOOR_Y);
  const gap = largestGap(info, 1.5) || { from: g.z0 + 0.35, to: g.z1 - 0.35 };
  const mouthH = Math.max(2.8, yTop - FLOOR_Y - 0.35);
  frameWest(ctx, g.x0 + 0.2, gap.from, gap.to, mouthH, kit.metal);

  // 白蓝工业立面只做贴墙饰板，入口净空与碰撞仍由 layout 的墙洞决定。
  const blue = new THREE.MeshStandardMaterial({ color: 0x28658a, roughness: 0.48, metalness: 0.32 });
  const white = kit.trim;
  const facadeX = g.x0 - 0.035;
  box(0.08, 0.28, g.z1 - g.z0, blue, facadeX, FLOOR_Y + 4.2, cz);
  box(0.09, 0.16, g.z1 - g.z0, white, facadeX - 0.01, FLOOR_Y + 0.24, cz);
  // 卷帘门上方的识别牌与分段导轨，保持门洞完全敞开。
  const garageLabel = box(0.08, 0.52, Math.min(3.6, gap.to - gap.from - 0.5), white,
    facadeX - 0.025, FLOOR_Y + mouthH + 0.32, (gap.from + gap.to) / 2);
  if (garageLabel) garageLabel.castShadow = false;
  for (let z = gap.from + 0.18; z < gap.to - 0.15; z += 0.32) {
    const slat = box(0.035, 0.055, 0.035, kit.metal, facadeX - 0.055, FLOOR_Y + mouthH - 0.12, z);
    if (slat) slat.castShadow = false;
  }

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
  // K1 独立开在车库南侧附属建筑的西立面，门洞与 layout.js 的 57.2–61.8 缺口对齐。
  const k1z0 = 57.2;
  const k1z1 = 61.8;
  const k1x = 30.14;
  frameWest(ctx, k1x, k1z0, k1z1, 2.8, kit.safetyYellow);
  const k1z = (k1z0 + k1z1) / 2;
  const signBacking = box(0.08, 0.56, 1.45, kit.trim, k1x - 0.06, FLOOR_Y + 3.43, k1z);
  if (signBacking) signBacking.castShadow = false;
  const signMat = k1SignMaterial();
  signMat.side = THREE.DoubleSide;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.4), signMat);
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(k1x - 0.12, FLOOR_Y + 3.43, k1z);
  sign.castShadow = false;
  group.add(sign);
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
    const rise = stair.to - stair.from;
    const alongX = stair.dir.includes('x');
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const x = alongX ? stair.x0 + (stair.x1 - stair.x0) * t : stair.x0 + 0.28;
      const z = alongX ? stair.z1 - 0.28 : stair.z0 + (stair.z1 - stair.z0) * t;
      const y = stair.from + rise * t;
      box(0.06, 0.85, 0.06, kit.safetyYellow, x, y + 0.42, z);
    }
  }
}

export function buildOutside(ctx) {
  buildSilo(ctx);
  buildRedBoxes(ctx);
  buildRedHouse(ctx);
  buildBlueBox(ctx);
  buildCurbLines(ctx);
  buildGarage(ctx);
  buildYard(ctx);
  buildSecretRails(ctx);
}
