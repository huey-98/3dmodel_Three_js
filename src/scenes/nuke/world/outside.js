// 外场：筒仓、货箱、Mini 附房、车库与 K1 立面。墙洞与楼板由 layout.js 定义。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import { MARKS, MINI_EAST_DOOR, CEILS, FLOOR_Y, MEZZ_Y } from '../layout.js';
import { edgeWalls, largestGap } from './helpers.js';
import { roundCladding } from './backdrop.js';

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

function buildSilo(ctx) {
  const { kit, group, platform, solid, box } = ctx;
  const s = MARKS.silo;
  const r = s.r;
  cyl(group, r, r, MEZZ_Y, roundCladding(0xf0f4fc), s.x, MEZZ_Y / 2, s.z, 32);
  for (const y of [0.25, 3.9, MEZZ_Y - 0.08]) {
    cyl(group, r + 0.08, r + 0.08, 0.12, kit.beam, s.x, y, s.z, 32);
  }
  // 圆顶和筒壁共用条带，避开原来方板的四个悬角。
  const dz = 2 * r / 20;
  for (let i = 0; i < 20; i++) {
    const z = -r + i * dz;
    const dx = Math.sqrt(r * r - (z + dz / 2) ** 2);
    platform(s.x - dx, s.x + dx, s.z + z, s.z + z + dz, MEZZ_Y, FLOOR_Y);
  }
  for (const dx of [-0.45, 0.45]) {
    box(0.09, 2.6, 0.12, kit.beam, s.x + dx, 1.3, s.z + r);
  }
  box(0.94, 0.16, 0.18, kit.beam, s.x, 2.6, s.z + r);

  // 偏西侧的窄排气塔抬高轮廓；主筒仓顶仍是 4.6 米，塔脚外保留连续可走面。
  const stackX = s.x - 3.15;
  const stackR = 0.54;
  const stackBottom = MEZZ_Y;
  const stackTop = 16;
  cyl(group, stackR, stackR * 1.08, stackTop - stackBottom, kit.beam, stackX,
    (stackTop + stackBottom) / 2, s.z, 12);
  for (const y of [5, 8, 11, 14]) {
    cyl(group, stackR + 0.12, stackR + 0.12, 0.16, kit.beam, stackX, y, s.z);
  }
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
  const x = -17;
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

function frameSide(ctx, x, z0, z1, height, mat) {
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
  frameSide(ctx, g.x0 + 0.2, gap.from, gap.to, mouthH, kit.metal);

  // 白蓝工业立面只做贴墙饰板，入口净空与碰撞仍由 layout 的墙洞决定。
  const blue = new THREE.MeshStandardMaterial({ color: 0x28658a, roughness: 0.48, metalness: 0.32 });
  const white = kit.trim;
  const facadeX = g.x0 - 0.035;
  box(0.08, 0.45, g.z1 - g.z0, blue, facadeX, FLOOR_Y + 4.76, cz);
  for (const z of [45, 55]) box(0.08, 1.45, 2, blue, facadeX, 0.75, z);
  box(4.2, 1.45, 0.08, blue, 28.1, 0.75, 56.04);
  box(7.6, 1.45, 0.08, blue, 34, 0.75, 65.54);
  for (const [z, depth] of [[56.6, 1.2], [63.35, 3.1]]) box(0.08, 1.45, depth, blue, 30.16, 0.75, z);
  // 车库檐口、K1 南墙的散热窗和落水管。
  box(0.25, 0.2, 12.3, kit.beam, 25.94, 5.5, 50);
  box(12.2, 0.2, 0.25, kit.beam, 32, 5.5, 56.06);
  box(0.2, 0.2, 9.3, kit.beam, 30.18, 3.76, 60.5);
  box(7.9, 0.36, 0.65, kit.beam, 34, 3.62, 65.25);
  for (const x of [31.3, 36.7]) {
    box(1.68, 0.95, 0.14, kit.beam, x, 2.6, 65.54);
    box(1.5, 0.8, 0.08, kit.grate, x, 2.6, 65.64);
  }
  for (const z of [44.32, 55.68]) {
    cyl(group, 0.1, 0.1, 5.3, kit.beam, 25.86, 2.65, z);
  }
  // 屋面上的一对热交换器共用送风总管。
  box(0.85, 0.65, 9.5, kit.beam, 29, 5.92, 50);
  for (const z of [47, 52]) {
    box(2.7, 0.65, 0.85, kit.metal, 30.75, 5.92, z);
    box(3.8, 1.1, 2.5, kit.beam, 34, 6.15, z);
    box(0.08, 0.8, 2.2, kit.grate, 32.07, 6.15, z);
    cyl(group, 0.82, 0.82, 0.4, kit.metal, 34, 6.9, z);
    cyl(group, 0.68, 0.68, 0.06, kit.grate, 34, 7.12, z);
  }
  for (const z of [59, 62]) {
    cyl(group, 0.54, 0.66, 1.25, kit.metal, 33, 4.42, z);
    cyl(group, 0.75, 0.75, 0.14, kit.dark, 33, 5.05, z);
    cyl(group, 0.35, 0.8, 0.26, kit.beam, 33, 5.23, z);
  }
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
  frameSide(ctx, k1x, k1z0, k1z1, 2.8, kit.safetyYellow);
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

// 南面的卷帘和东门朝向不同，门洞碰撞见 layout.js。
function buildMiniRoom(ctx) {
  const { kit, group, box, platform } = ctx;
  const [z0, z1] = MINI_EAST_DOOR;
  frameSide(ctx, 20.64, z0, z1, 3, kit.safetyYellow);
  box(1.6, 0.16, 4, kit.beam, 21.3, 3.48, 38);
  box(0.1, 0.13, 3.9, kit.dark, 22.07, 3.36, 38);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), kit.aSign);
  sign.rotation.y = Math.PI / 2;
  sign.position.set(20.65, 2, 40.75);
  group.add(sign);
  const front = sign.clone();
  front.rotation.y = 0;
  front.position.set(19.3, 2.5, 43.65);
  group.add(front);

  // 卷帘叶片、侧轨、遮雨檐和防撞柱。
  box(6, 3.12, 0.1, kit.beam, 14.3, 1.56, 43.66);
  for (let i = 1; i < 18; i++) box(6, 0.02, 0.04, kit.metal, 14.3, 0.17 * i, 43.73);
  for (const x of [11.25, 17.35]) {
    box(0.18, 3.2, 0.28, kit.dark, x, 1.6, 43.7);
    cyl(group, 0.12, 0.12, 1.1, kit.safetyYellow, x, 0.55, 44.35);
    ctx.solid(x - 0.12, x + 0.12, 44.23, 44.47, 0, 1.1);
  }
  box(6.7, 0.24, 1.2, kit.metal, 14.3, 3.33, 44.1);
  box(6.7, 0.12, 0.12, kit.dark, 14.3, 3.21, 44.66);
  box(12.8, 0.18, 0.24, kit.beam, 14.3, 4.5, 43.65);
  box(0.24, 0.18, 11.15, kit.beam, 20.66, 4.5, 38.1);
  // 屋顶通风机组。留出西侧从大厅屋顶过来的通路。
  for (const x of [11, 14]) {
    box(2.4, 1.1, 1.8, kit.beam, x, MEZZ_Y + 0.55, 40);
    box(2.1, 0.72, 0.06, kit.grate, x, MEZZ_Y + 0.55, 40.91);
    platform(x - 1.2, x + 1.2, 39.1, 40.9, MEZZ_Y + 1.1, MEZZ_Y);
  }
  // 向北转弯的导向线和两排顶灯。
  for (const side of [-1, 1]) {
    const x = 13 + side * 1.2;
    const z = 38 - side * 1.2;
    box(20 - x, 0.012, 0.08, kit.linePaint, (20 + x) / 2, 0.01, z);
    box(0.08, 0.012, z - 32.6, kit.linePaint, x, 0.01, (z + 32.6) / 2);
    box(0.18, 0.15, 9.9, kit.beam, 14 + side * 3, 3.92, 37.75);
    for (const zLamp of [35, 38, 41]) {
      box(1.8, 0.08, 0.32, kit.trim, 14 + side * 3, 3.81, zLamp);
    }
  }
}

function buildYard(ctx) {
  const { kit, box } = ctx;
  for (const x of [-23, -6, 21]) {
    box(2.2, 0.82, 0.5, kit.concrete, x, 0.41, 64);
    ctx.solid(x - 1.1, x + 1.1, 63.75, 64.25, 0, 0.82);
  }
}

export function buildOutside(ctx) {
  buildSilo(ctx);
  buildRedBoxes(ctx);
  buildRedHouse(ctx);
  buildBlueBox(ctx);
  buildCurbLines(ctx);
  buildGarage(ctx);
  buildMiniRoom(ctx);
  buildYard(ctx);
}
