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
  // 竖向压条贴在筒壁外侧，留出南面检修口。
  for (let i = 0; i < 20; i++) {
    const angle = i * Math.PI / 10;
    if (Math.cos(angle) > 0.97) continue;
    const rib = box(0.055, 3.5, 0.09, kit.metal,
      s.x + Math.sin(angle) * (r + 0.025), 2.05, s.z + Math.cos(angle) * (r + 0.025));
    rib.rotation.y = angle;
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

// 南侧装卸区的变压器撬架，底座、机柜和顶盖共用一个可站立轮廓。
function buildServiceSkid(ctx) {
  const { box, solid, platform, kit } = ctx;
  const x = 18.5;
  const z = 47;
  const w = 3.6;
  const d = 1.6;
  const h = 1.3;
  box(w, 0.2, d, kit.dark, x, 0.1, z);
  box(w - 0.12, h - 0.3, d - 0.12, kit.beam, x, (h + 0.1) / 2, z);
  box(w, 0.12, d, kit.metal, x, h - 0.06, z);
  for (const side of [-1, 1]) {
    const faceZ = z + side * (d / 2 - 0.045);
    for (const dx of [-1.12, 0, 1.12]) {
      box(0.92, 0.72, 0.035, kit.dark, x + dx, 0.66, faceZ);
      for (let i = 0; i < 4; i++) {
        box(0.78, 0.035, 0.045, kit.metal, x + dx, 0.42 + i * 0.15, faceZ + side * 0.025);
      }
    }
  }
  for (const dx of [-1.65, 1.65]) {
    box(0.1, 0.08, d, kit.safetyYellow, x + dx, h - 0.03, z);
  }
  solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, FLOOR_Y, FLOOR_Y + h);
  platform(x - w / 2, x + w / 2, z - d / 2, z + d / 2, FLOOR_Y + h, FLOOR_Y);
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

function garageSignMaterial() {
  const map = canvasTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#173c50';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e9bc55';
    ctx.fillRect(0, h - 12, w, 12);
    ctx.fillStyle = '#f1f4ef';
    ctx.font = 'bold 65px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('设备车库', w / 2, h / 2 - 4);
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
}

function buildGarage(ctx) {
  const { kit, box, volume, group } = ctx;
  const g = MARKS.garage;
  const cx = (g.x0 + g.x1) / 2;
  const cz = (g.z0 + g.z1) / 2;
  const ceil = ceilAt(cx, cz) ?? 4.2;
  const gap = largestGap(edgeWalls(g, 'west', FLOOR_Y), 1.5);
  const mouthH = 3.8;
  frameSide(ctx, g.x0 + 0.2, gap.from, gap.to, mouthH, kit.metal);

  const blue = new THREE.MeshStandardMaterial({ color: 0x28658a, roughness: 0.48, metalness: 0.32 });
  const facadeX = g.x0 - 0.035;
  for (const [a, b] of [[g.z0, gap.from], [gap.to, g.z1]]) {
    box(0.08, 1.05, b - a, kit.stepFace, facadeX, 0.55, (a + b) / 2);
    box(0.12, 0.12, b - a, blue, facadeX - 0.02, 1.12, (a + b) / 2);
    box(0.09, 0.16, b - a, kit.trim, facadeX - 0.01, 0.24, (a + b) / 2);
    for (let z = a + 0.22; z < b - 0.12; z += 0.85) {
      box(0.13, 2.94, 0.065, kit.metal, facadeX - 0.025, 2.64, z);
    }
  }
  box(0.22, 0.2, g.z1 - g.z0 + 0.2, kit.beam, g.x0 - 0.04, ceil + 0.46, cz);
  box(g.x1 - g.x0 + 0.2, 0.2, 0.22, kit.beam, cx, ceil + 0.46, g.z1 + 0.03);
  box(12, 0.18, 0.8, kit.concrete, 32, 3.29, 55.6);
  for (const z of [g.z0 + 0.28, g.z1 - 0.28]) {
    cyl(group, 0.1, 0.1, ceil + 0.3, kit.beam, g.x0 - 0.14, (ceil + 0.3) / 2, z);
  }
  box(0.38, 0.22, gap.to - gap.from + 0.4, kit.beam,
    g.x0 + 0.12, mouthH + 0.12, (gap.from + gap.to) / 2);
  for (const z of [gap.from + 0.04, gap.to - 0.04]) {
    box(0.22, mouthH, 0.12, kit.dark, g.x0 + 0.06, mouthH / 2, z);
  }
  for (const z of [gap.from - 0.05, gap.to + 0.05]) {
    box(0.6, mouthH, 0.1, kit.metal, g.x0 + 0.3, mouthH / 2, z);
  }
  // 檐板从屋面伸出，斜撑落在两侧实墙，门洞净宽保持不变。
  box(1.15, 0.18, gap.to - gap.from + 0.8, kit.metal,
    g.x0 - 0.48, 4.29, (gap.from + gap.to) / 2);
  for (const z of [gap.from - 0.3, gap.to + 0.3]) {
    const brace = box(1.05, 0.1, 0.1, kit.beam, g.x0 - 0.3, 3.88, z);
    brace.rotation.z = -0.65;
  }
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.34), garageSignMaterial(),
  );
  label.rotation.y = -Math.PI / 2;
  label.position.set(facadeX - 0.085, 4.01, (gap.from + gap.to) / 2);
  group.add(label);

  // 热交换器在降低后的屋面上，管道与底座接至屋面。
  box(0.7, 0.48, 7.8, kit.beam, 28.4, ceil + 0.84, cz);
  for (const z of [47, 51.8]) {
    box(2.1, 0.48, 0.7, kit.metal, 29.65, ceil + 0.84, z);
    box(3.5, 0.2, 2.4, kit.dark, 32.3, ceil + 0.7, z);
    box(3.2, 1.0, 2.2, kit.beam, 32.3, ceil + 1.3, z);
    box(0.08, 0.7, 1.9, kit.grate, 30.66, ceil + 1.3, z);
    cyl(group, 0.72, 0.72, 0.3, kit.metal, 32.3, ceil + 1.93, z);
    cyl(group, 0.58, 0.58, 0.06, kit.grate, 32.3, ceil + 2.1, z);
  }
  for (const z of [47, 52]) {
    box(g.x1 - g.x0 - 0.8, 0.14, 0.14, kit.beam, cx, ceil - 0.22, z);
  }
  volume(g.x1 - 0.52, g.x1 - 0.42, 0, 3.6, g.z0 + 0.35, g.z1 - 0.35, kit.dark);
  volume(g.x0 + 0.55, g.x1 - 0.42, 0, 3.6, g.z0 + 0.28, g.z0 + 0.4, kit.dark);
  box(0.2, 0.2, 9.3, kit.beam, 30.18, 3.76, 60.5);
  box(7.9, 0.36, 0.65, kit.beam, 34, 3.62, 65.25);
  for (const x of [31.3, 36.7]) {
    box(1.68, 0.95, 0.14, kit.beam, x, 2.6, 65.54);
    box(1.5, 0.8, 0.08, kit.grate, x, 2.6, 65.64);
  }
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
  const liner = volume(g.x0 + 0.7, g.x1 - 0.5, ceil - 0.22, ceil - 0.06, g.z0 + 0.45, g.z1 - 0.45, kit.dark);
  if (liner) liner.castShadow = false;
}

// 南面的卷帘和东门朝向不同，门洞碰撞见 layout.js。
function buildMiniRoom(ctx) {
  const { kit, group, box, platform } = ctx;
  const [z0, z1] = MINI_EAST_DOOR;
  // 门洞两侧的混凝土地脚与上部压型板分开，檐板由墙上的斜撑承托。
  for (const [a, b] of [[32.6, z0], [z1, 40.6]]) {
    box(0.12, 1.02, b - a, kit.stepFace, 20.63, 0.53, (a + b) / 2);
    box(0.15, 0.12, b - a, kit.lobbyBlue, 20.65, 1.09, (a + b) / 2);
    for (let z = a + 0.25; z < b - 0.12; z += 0.85) {
      if (Math.abs(z - 35.2) < 0.65) continue;
      box(0.12, 2.76, 0.065, kit.metal, 20.63, 2.48, z);
    }
  }
  for (const [a, b] of [[9.45, 11.2], [17.4, 20.35]]) {
    box(b - a, 1.02, 0.15, kit.stepFace, (a + b) / 2, 0.53, 41.23);
    box(b - a, 0.12, 0.17, kit.lobbyBlue, (a + b) / 2, 1.09, 41.24);
  }
  frameSide(ctx, 20.64, z0, z1, 3, kit.safetyYellow);
  for (const z of [z0 - 0.05, z1 + 0.05]) {
    box(0.6, 3, 0.1, kit.metal, 20.3, 1.5, z);
  }
  box(1.6, 0.2, 4, kit.beam, 21.3, 3.48, 38);
  box(0.1, 0.13, 3.9, kit.dark, 22.07, 3.36, 38);
  for (const z of [36.25, 39.75]) {
    const brace = box(1.5, 0.1, 0.1, kit.beam, 21.25, 3.15, z);
    brace.rotation.z = 0.42;
  }
  // 主楼南墙的窗台下沿和附房屋面收口。
  box(14, 0.18, 0.65, kit.beam, 13, 5.45, 32.9);
  for (const x of [6.2, 19.8]) {
    box(0.22, 1.05, 0.28, kit.beam, x, 5.15, 32.8);
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), kit.aSign);
  sign.rotation.y = Math.PI / 2;
  sign.position.set(20.65, 2, 35.2);
  group.add(sign);
  const front = sign.clone();
  front.rotation.y = 0;
  front.position.set(19.3, 2.5, 41.25);
  group.add(front);

  // 卷帘叶片、侧轨、遮雨檐和防撞柱。
  box(6, 3.12, 0.1, kit.beam, 14.3, 1.56, 41.26);
  for (let i = 1; i < 18; i++) box(6, 0.02, 0.04, kit.metal, 14.3, 0.17 * i, 41.33);
  for (const x of [11.25, 17.35]) {
    box(0.18, 3.2, 0.28, kit.dark, x, 1.6, 41.3);
    cyl(group, 0.12, 0.12, 1.1, kit.safetyYellow, x, 0.55, 41.95);
    ctx.solid(x - 0.12, x + 0.12, 41.83, 42.07, 0, 1.1);
  }
  box(6.7, 0.24, 1.2, kit.metal, 14.3, 3.33, 41.7);
  box(6.7, 0.12, 0.12, kit.dark, 14.3, 3.21, 42.26);
  box(11.4, 0.18, 0.24, kit.beam, 14.9, 4.5, 41.25);
  box(0.24, 0.18, 8.75, kit.beam, 20.66, 4.5, 36.9);
  // 屋顶通风机组。留出西侧从大厅屋顶过来的通路。
  for (const x of [11, 14]) {
    box(2.6, 0.2, 1.5, kit.dark, x, MEZZ_Y + 0.1, 40.05);
    box(2.4, 1.1, 1.2, kit.beam, x, MEZZ_Y + 0.75, 40.05);
    box(2.1, 0.72, 0.06, kit.grate, x, MEZZ_Y + 0.75, 40.67);
    platform(x - 1.3, x + 1.3, 39.3, 40.8, MEZZ_Y + 1.3, MEZZ_Y);
  }
  // 向北转弯的导向线和两排顶灯。
  for (const side of [-1, 1]) {
    const x = 13 + side * 1.2;
    const z = 38 - side * 1.2;
    box(20 - x, 0.012, 0.08, kit.linePaint, (20 + x) / 2, 0.01, z);
    box(0.08, 0.012, z - 32.6, kit.linePaint, x, 0.01, (z + 32.6) / 2);
    box(0.18, 0.15, 7.7, kit.beam, 14 + side * 3, 3.92, 36.65);
    for (const zLamp of [35, 38]) {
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

function directionBoard(ctx, text, x, y, z, width) {
  const map = canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = '#183747';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e0b84d';
    c.fillRect(0, h - 9, w, 9);
    c.fillStyle = '#f5f3df';
    c.font = 'bold 68px "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 - 3);
  });
  const { box, kit, group } = ctx;
  box(0.12, 0.55, width + 0.12, kit.dark, x + 0.06, y, z);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.47),
    new THREE.MeshStandardMaterial({ map, roughness: 0.75 }));
  face.rotation.y = -Math.PI / 2;
  face.position.set(x - 0.006, y, z);
  group.add(face);
}

function floorArrow(ctx, x, z, south = false) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.9, -0.1);
  shape.lineTo(0.18, -0.1);
  shape.lineTo(0.18, -0.38);
  shape.lineTo(0.9, 0);
  shape.lineTo(0.18, 0.38);
  shape.lineTo(0.18, 0.1);
  shape.lineTo(-0.9, 0.1);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const arrow = new THREE.Mesh(geo, ctx.kit.linePaint);
  arrow.rotation.y = south ? -Math.PI / 2 : 0;
  arrow.position.set(x, FLOOR_Y + 0.018, z);
  ctx.group.add(arrow);
}

// 匪家装卸通道的墙裙、门架与两条出口标记。
function buildWestApproach(ctx) {
  const { box, kit, solid } = ctx;
  const wallBlueGray = new THREE.MeshStandardMaterial({ color: 0x607987, roughness: 0.82, metalness: 0.12 });
  const wallRuns = [
    [-37.35, -23.05, 33.22, 1],
    [-37.35, -30.25, 39.58, -1],
    [-26.35, -16.05, 39.58, -1],
  ];
  for (const [a, b, z, side] of wallRuns) {
    const mid = (a + b) / 2;
    box(b - a, 0.23, 0.13, kit.stepFace, mid, 0.115, z + side * 0.055);
    box(b - a, 1.12, 0.09, kit.lobbyBlue, mid, 0.79, z + side * 0.04);
    box(b - a, 0.1, 0.12, kit.beam, mid, 1.39, z + side * 0.05);
    box(b - a, 1.78, 0.06, wallBlueGray, mid, 2.33, z + side * 0.025);
    for (let x = a + 0.12; x < b - 0.08; x += 2.35) {
      box(0.075, 3.4, 0.13, kit.beam, x, 1.7, z + side * 0.065);
    }
  }
  // 跨梁贴近顶板，立柱固定在通行净宽之外。
  for (const x of [-22, -17.1]) {
    box(0.18, 0.22, 6.1, kit.beam, x, 3.82, 36.4);
    box(0.12, 0.06, 3.8, kit.lobbyLight, x, 3.68, 36.4);
  }
  for (const x of [-22, -17.1]) {
    box(0.18, 3.73, 0.18, kit.beam, x, 1.865, 33.4);
    box(0.32, 0.2, 0.32, kit.stepFace, x, 0.1, 33.4);
    solid(x - 0.09, x + 0.09, 33.31, 33.49, 0, 3.73);
    box(0.18, 3.73, 0.18, kit.beam, x, 1.865, 39.46);
  }
  for (const z of [33.92, 37.48]) {
    box(0.26, 3.55, 0.16, kit.lobbyBlue, -16.03, 1.775, z);
    box(0.31, 0.23, 0.22, kit.stepFace, -16.04, 0.115, z);
  }
  box(0.26, 0.26, 3.72, kit.beam, -16.03, 3.55, 35.7);
  box(0.1, 0.54, 0.1, kit.beam, -22.06, 3.46, 35.7);
  directionBoard(ctx, '↑ 大厅', -22.15, 2.96, 35.7, 2.45);
  // 南门架与门洞边界对齐，导向牌挂在门洞北侧。
  for (const x of [-30.26, -26.34]) {
    box(0.15, 3.5, 0.26, kit.lobbyBlue, x, 1.75, 39.6);
  }
  box(4.08, 0.24, 0.26, kit.beam, -28.3, 3.5, 39.6);
  // 支臂从南墙伸出，牌背固定在支臂北端。
  box(0.14, 0.16, 1.34, kit.beam, -25.72, 3.18, 38.99);
  box(0.28, 0.48, 0.12, kit.beam, -25.72, 3.18, 39.56);
  directionBoard(ctx, '外场 →', -25.85, 3.18, 38.35, 1.72);
  floorArrow(ctx, -24.1, 35.6);
  floorArrow(ctx, -19.8, 35.6);
  floorArrow(ctx, -28.3, 37.85, true);
}

export function buildOutside(ctx) {
  buildWestApproach(ctx);
  buildSilo(ctx);
  buildRedBoxes(ctx);
  buildRedHouse(ctx);
  buildBlueBox(ctx);
  buildCurbLines(ctx);
  buildServiceSkid(ctx);
  buildGarage(ctx);
  buildMiniRoom(ctx);
  buildYard(ctx);
}
