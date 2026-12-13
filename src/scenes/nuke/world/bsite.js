// 墙体、楼板和栏杆来自 layout，设备碰撞在建模时登记。
import * as THREE from 'three';
import { B_Y, LOWER_H, MARKS, SLAB } from '../layout.js';

const mat = (color, roughness = 0.72, metalness = 0.12, emissive = 0x000000, intensity = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity: intensity });

const M = {
  wallBlue: mat(0x3d708c),
  wallPale: mat(0x9eafb9),
  ceiling: mat(0x50667b),
  trimBlue: mat(0x28758d, 0.58, 0.22),
  dark: mat(0x27343c, 0.54, 0.42),
  steel: mat(0x8b9aa1, 0.42, 0.62),
  steelLight: mat(0xbac6ca, 0.38, 0.52),
  yellow: mat(0xd1a928, 0.55, 0.32),
  yellowDark: mat(0x93731f, 0.62, 0.25),
  red: mat(0xb93138, 0.62, 0.24),
  blue: mat(0x3188b6, 0.58, 0.3),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x9bd9e7, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
  glowBlue: mat(0x62dfff, 0.4, 0.2, 0x1597db, 0.7),
  glowWhite: mat(0xe5f5ff, 0.35, 0.12, 0xb7eaff, 0.65),
  glowRed: mat(0xde3e43, 0.48, 0.18, 0x9f111a, 0.52),
};

function block(ctx, w, h, d, material, x, y, z, rotationY = 0) {
  const mesh = ctx.box(w, h, d, material, x, y, z);
  mesh.rotation.y = rotationY;
  return mesh;
}

function cylinder(ctx, radiusTop, radiusBottom, height, material, x, y, z, sides = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  ctx.group.add(mesh);
  return mesh;
}

function line(ctx, a, b, radius, material, segments = 16) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const delta = end.clone().sub(start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), segments), material);
  mesh.position.copy(start.add(end).multiplyScalar(0.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = false;
  ctx.group.add(mesh);
}

function addNorthWall(ctx) {
  // 北墙面朝南：两侧通道留空，中央为关闭的银灰卷帘。
  const z = 2.055;
  const jamb = 0.16;
  const floor = LOWER_H;
  const top = floor + 2.95;
  const openings = [[11, 13.5], [19, 21.4]];
  // 两个门洞门套，门内不放门扇；门楣下沿保持净高。
  for (const [a, b] of openings) {
    for (const x of [a + jamb / 2, b - jamb / 2]) {
      block(ctx, jamb, 2.95, 0.17, M.steel, x, floor + 1.475, z);
      block(ctx, 0.035, 2.65, 0.025, M.glowBlue, x + (x < (a + b) / 2 ? 0.09 : -0.09), floor + 1.42, z + 0.1);
    }
    block(ctx, b - a, 0.18, 0.20, M.steelLight, (a + b) / 2, top + 0.09, z);
    block(ctx, b - a - 0.22, 0.055, 0.035, M.yellow, (a + b) / 2, top - 0.035, z + 0.115);
  }

  // 中央封闭卷帘占据两个开口之间的墙面，保留可辨认的横向板缝。
  const x0 = 13.5;
  const x1 = 19;
  const width = x1 - x0;
  const cx = (x0 + x1) / 2;
  block(ctx, 0.18, 3.15, 0.2, M.dark, x0 + 0.02, floor + 1.575, z);
  block(ctx, 0.18, 3.15, 0.2, M.dark, x1 - 0.02, floor + 1.575, z);
  block(ctx, width - 0.22, 2.82, 0.12, M.steel, cx, floor + 1.41, z + 0.045);
  for (let y = floor + 0.17; y < floor + 2.82; y += 0.22) {
    block(ctx, width - 0.3, 0.025, 0.025, M.steelLight, cx, y, z + 0.115);
  }
  block(ctx, width - 0.28, 0.11, 0.18, M.dark, cx, floor + 2.94, z);
  block(ctx, width - 0.28, 0.045, 0.035, M.yellowDark, cx, floor + 0.10, z + 0.13);
}

function addWallBands(ctx) {
  // 饰面从实际洞口断开。坡槽两侧贴固定高度的墙，低于坡面的部分被楔体遮住。
  const { volume } = ctx;
  function panels(axis, at, sign, runs, floor, height) {
    for (const [a, b] of runs) {
      const band = (from, to, material, offset) => {
        const edge = at + sign * offset;
        if (axis === 'x') volume(a, b, floor + from, floor + to, at, edge, material);
        else volume(at, edge, floor + from, floor + to, a, b, material);
      };
      band(0, height, M.wallPale, 0.032);
      band(0, 0.12, M.dark, 0.055);
      band(0.47, 0.56, M.trimBlue, 0.046);
      band(height - 1.72, height - 0.78, M.wallBlue, 0.05);
      band(height - 0.52, height, M.steel, 0.08);
      band(height - 0.53, height - 0.47, M.dark, 0.1);
    }
  }
  panels('z', 8.6, 1, [[2, 23]], LOWER_H, 4);
  panels('z', 22, -1, [[2, 8.7], [11.3, 11.8], [14.2, 23]], LOWER_H, 4);
  panels('x', 23, -1, [[8.6, 22]], LOWER_H, 4);
  panels('x', 2, 1, [[8.6, 11], [21.4, 22]], LOWER_H, 4);
  volume(11, 21.4, LOWER_H + 3.12, -SLAB, 2, 2.04, M.steel);
  volume(21.95, 22, LOWER_H, LOWER_H + 1.05, 8.7, 11.3, M.wallPale);
  volume(21.94, 22, LOWER_H + 0.47, LOWER_H + 0.56, 8.7, 11.3, M.trimBlue);
  volume(21.95, 22, LOWER_H + 2.5, -SLAB, 8.7, 11.3, M.wallBlue);
  volume(21.95, 22, LOWER_H + 2.8, -SLAB, 11.8, 14.2, M.wallBlue);
  panels('z', 13, 1, [[5, 14]], B_Y, 4.6);
  panels('z', 18, -1, [[5, 14]], B_Y, 4.6);
  panels('x', 14, 1, [[8.6, 13], [18, 22]], B_Y, 4.6);
  panels('z', 8.6, 1, [[14, 14.5], [16.3, 23]], B_Y, 4);
  panels('z', 22, -1, [[14, 17.1], [20.3, 23]], B_Y, 4);
  panels('x', 23, -1, [[8.6, 22]], B_Y, 4);

  // 双门的门扇收在墙边，中央保持通行。
  for (const [x, a, b] of [[8.7, 14.5, 16.3], [21.9, 17.1, 20.3]]) {
    for (const z of [a, b]) block(ctx, 0.2, 2.8, 0.13, M.yellow, x, B_Y + 1.4, z);
    block(ctx, 0.24, 0.17, b - a + 0.14, M.steel, x, B_Y + 2.88, (a + b) / 2);
    block(ctx, 0.15, 1.04, b - a, M.wallBlue, x, B_Y + 3.48, (a + b) / 2);
  }
  for (const z of [16.29, 21.11]) {
    block(ctx, 0.09, 2.7, 1.46, M.steel, 21.88, B_Y + 1.37, z);
    block(ctx, 0.1, 0.7, 0.53, M.dark, 21.84, B_Y + 1.8, z);
  }
}

function addGlassRoom(ctx) {
  // 东侧观察窗与通往玻璃房的门套，均为视觉构件。
  const x = 22.04;
  const doorZ0 = 11.8;
  const doorZ1 = 14.2;
  const winZ0 = 8.7;
  const winZ1 = 11.3;
  const sill = LOWER_H + 1.05;
  const head = LOWER_H + 2.5;
  // 窗玻璃、窗台和窗楣。
  block(ctx, 0.045, head - sill, winZ1 - winZ0, M.glass, x, (sill + head) / 2, (winZ0 + winZ1) / 2);
  for (const y of [sill, head]) block(ctx, 0.14, 0.09, winZ1 - winZ0 + 0.18, M.steelLight, x, y, (winZ0 + winZ1) / 2);
  for (const z of [winZ0, winZ1]) block(ctx, 0.14, head - sill + 0.08, 0.09, M.steel, x, (sill + head) / 2, z);
  block(ctx, 0.055, head - sill - 0.16, 0.035, M.trimBlue, x + 0.06, (sill + head) / 2, (winZ0 + winZ1) / 2);
  // 门洞净空：只加侧套和上楣，不加门扇或碰撞。
  const doorTop = LOWER_H + 2.8;
  for (const z of [doorZ0, doorZ1]) block(ctx, 0.18, 2.8, 0.16, M.steelLight, x, LOWER_H + 1.4, z);
  block(ctx, 0.18, 0.17, doorZ1 - doorZ0, M.steelLight, x, doorTop + 0.085, (doorZ0 + doorZ1) / 2);
  block(ctx, 0.06, 0.04, doorZ1 - doorZ0 - 0.18, M.yellow, x + 0.1, doorTop - 0.08, (doorZ0 + doorZ1) / 2);
  // 玻璃房远侧透出低矮设备柜，远离门前通路。
  for (const z of [8.55, 14.0]) {
    ctx.platform(24.35, 25.25, z - 0.39, z + 0.39, LOWER_H + 1.05, LOWER_H);
    block(ctx, 0.9, 1.05, 0.78, M.blue, 24.8, LOWER_H + 0.525, z);
    block(ctx, 0.035, 0.08, 0.52, M.glowBlue, 24.32, LOWER_H + 0.78, z);
  }
}

function addCeilingStructure(ctx) {
  // 黄色桁架与冷白吊灯悬在低顶棚下方，避开门洞正前方的垂挂物。
  const ceiling = -SLAB - 0.08;
  block(ctx, 13.4, 0.05, 21, M.ceiling, 15.3, ceiling + 0.04, 12.5);
  for (let x = 8.9; x < 22; x += 0.44) {
    block(ctx, 0.04, 0.05, 21, M.steel, x, ceiling, 12.5);
  }
  for (const z of [3, 6.8, 10.6, 14.4, 18.2, 22]) {
    for (const y of [ceiling - 0.08, ceiling - 0.42]) {
      block(ctx, 13.3, 0.095, 0.15, M.yellow, 15.3, y, z);
    }
    for (let i = 0; i < 20; i++) {
      const x = 8.7 + i * 0.66;
      const beam = block(ctx, 0.74, 0.05, 0.055, M.yellow, x + 0.33, ceiling - 0.25, z);
      beam.rotation.z = (i % 2 ? 1 : -1) * 0.476;
    }
  }
  for (const x of [9.4, 12.1, 18.6, 21.2]) {
    line(ctx, [x, ceiling - 0.57, 2], [x, ceiling - 0.57, 23], 0.11, M.steel, 10);
    for (const z of [4, 9, 14, 19]) {
      block(ctx, 0.21, 0.09, 2.35, M.glowWhite, x, ceiling - 0.71, z);
    }
  }
  for (const [x, z] of [[10.1, 6.1], [18.3, 6.1], [10.1, 15.1], [18.3, 15.1], [10.1, 21.1], [18.3, 21.1]]) {
    line(ctx, [x, ceiling - 0.05, z], [x, ceiling - 0.5, z], 0.035, M.steel, 8);
    cylinder(ctx, 0.25, 0.38, 0.14, M.steel, x, ceiling - 0.55, z, 20);
    cylinder(ctx, 0.31, 0.31, 0.035, M.glowWhite, x, ceiling - 0.64, z, 20);
  }
}

function addFloorGrid(ctx) {
  // 蓝色发光板只铺在 z14.5..22 的包点设备区；下方连续地板仍完整保留。
  const y = B_Y + 0.006;
  const x0 = 10.5;
  const x1 = 19.5;
  const z0 = 14.5;
  const z1 = 22;
  const panel = mat(0x428dad, 0.26, 0.58, 0x1687ad, 0.31);
  const frame = M.steelLight;
  for (let x = x0; x < x1; x += 1.5) {
    const w = Math.min(1.5, x1 - x);
    for (let z = z0; z < z1; z += 1.5) {
      const d = Math.min(1.5, z1 - z);
      const cx = x + w / 2;
      const cz = z + d / 2;
      block(ctx, w - 0.08, 0.022, d - 0.08, panel, cx, y, cz);
      for (const xx of [x + 0.035, x + w - 0.035]) block(ctx, 0.045, 0.035, d, frame, xx, y + 0.022, cz);
      for (const zz of [z + 0.035, z + d - 0.035]) block(ctx, w, 0.035, 0.045, frame, cx, y + 0.022, zz);
      block(ctx, w - 0.18, 0.018, 0.025, M.glowBlue, cx, y + 0.043, cz - d * 0.24);
    }
  }
  // 双红线沿中部设备区走向，轮廓线不覆盖出生点 (13,19)。
  const rx0 = 14.25;
  const rx1 = 17.75;
  const rz0 = 16.7;
  const rz1 = 20.3;
  const redY = y + 0.065;
  for (const z of [rz0, rz1]) {
    block(ctx, rx1 - rx0, 0.025, 0.065, M.glowRed, (rx0 + rx1) / 2, redY, z);
    block(ctx, rx1 - rx0, 0.025, 0.025, M.glowWhite, (rx0 + rx1) / 2, redY + 0.016, z);
  }
  for (const x of [rx0, rx1]) {
    block(ctx, 0.065, 0.025, rz1 - rz0, M.glowRed, x, redY, (rz0 + rz1) / 2);
    block(ctx, 0.025, 0.025, rz1 - rz0, M.glowWhite, x + (x < 16 ? 0.018 : -0.018), redY + 0.016, (rz0 + rz1) / 2);
  }
}

function addReactor(ctx) {
  const { x, z, r } = MARKS.bCanister;
  // 浅银底座与红白反应罐，主体低于视线和天花，不挤占出生点。
  cylinder(ctx, r, r, 0.22, M.dark, x, B_Y + 0.11, z, 32);
  cylinder(ctx, 1.38, 1.47, 1.55, M.steelLight, x, B_Y + 0.98, z, 32);
  cylinder(ctx, 1.42, 1.42, 0.28, M.glowRed, x, B_Y + 1.44, z, 32);
  cylinder(ctx, 1.34, 1.38, 0.32, M.steel, x, B_Y + 1.74, z, 32);
  cylinder(ctx, 1.37, 1.37, 0.13, M.glowWhite, x, B_Y + 1.9, z, 32);
  cylinder(ctx, 1.20, 1.20, 0.16, M.glowBlue, x, B_Y + 2.04, z, 32);
  // 罐侧竖向卡箍与四个外周金属护柱。
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const px = x + Math.cos(a) * 1.42;
    const pz = z + Math.sin(a) * 1.42;
    block(ctx, 0.07, 1.42, 0.07, i % 2 ? M.steel : M.dark, px, B_Y + 0.94, pz, -a);
  }
  cylinder(ctx, 0.24, 0.28, 0.22, M.steel, x, B_Y + 2.18, z, 20);
  cylinder(ctx, 0.14, 0.18, 0.28, M.glowRed, x, B_Y + 2.42, z, 20);
  ctx.platform(x - r, x + r, z - r, z + r, B_Y + 2.12, B_Y);
  ctx.solid(x - r, x + r, z - r, z + r, B_Y, B_Y + 2.12);
  const halo = new THREE.PointLight(0x7fe6ff, 4.5, 6.5, 2);
  halo.position.set(x, B_Y + 2.35, z);
  halo.castShadow = false;
  ctx.group.add(halo);
}

function addEquipment(ctx) {
  // 控制柜的正面朝向 B 厅中央，东走道留出连续通行宽度。
  for (let i = 0; i < 7; i++) {
    const z = 15 + i * 0.98;
    block(ctx, 0.36, 2.35, 0.95, M.steel, 21.74, LOWER_H + 1.175, z);
    block(ctx, 0.04, 2.12, 0.87, M.ceiling, 21.55, LOWER_H + 1.19, z);
    for (let j = 0; j < 4; j++) {
      const y = LOWER_H + 0.51 + j * 0.44;
      block(ctx, 0.05, 0.19, 0.66, M.dark, 21.52, y, z);
      for (const dz of [-0.22, 0, 0.22]) {
        block(ctx, 0.05, 0.09, 0.11, dz === 0 ? M.glowBlue : M.steelLight, 21.485, y, z + dz);
      }
    }
  }
  ctx.solid(21.46, 22, 14.52, 21.36, LOWER_H, LOWER_H + 2.35);
  // 蓝色低周转箱放在设备区边缘，不遮挡 (13,19) 的出生通道。
  for (const [x, z] of [[20.85, 22.15], [19.8, 22.15], [9.4, 21.0]]) {
    block(ctx, 0.95, 0.7, 0.7, M.blue, x, B_Y + 0.35, z);
    block(ctx, 0.99, 0.08, 0.74, M.steel, x, B_Y + 0.74, z);
    for (let k = -1; k <= 1; k++) block(ctx, 0.06, 0.48, 0.025, M.dark, x + k * 0.27, B_Y + 0.35, z + 0.365);
    ctx.platform(x - 0.495, x + 0.495, z - 0.37, z + 0.37, B_Y + 0.78, B_Y);
    ctx.solid(x - 0.495, x + 0.495, z - 0.37, z + 0.37, B_Y, B_Y + 0.78);
  }
}

export function buildBSite(ctx) {
  addNorthWall(ctx);
  addWallBands(ctx);
  addGlassRoom(ctx);
  addCeilingStructure(ctx);
  addFloorGrid(ctx);
  addReactor(ctx);
  addEquipment(ctx);
}
