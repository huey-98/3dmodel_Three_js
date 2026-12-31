// 警家面向的东楼。墙、门洞、外挑平台、窗玻璃及其碰撞在 layout.js。
import * as THREE from 'three';
import { CT_DOOR, LOCKER_DOOR, LOCKER_WINDOW, BRIDGE_Y, BALCONY_DOOR, MEZZ_Y, HEAVEN_HEAD, SLAB } from '../layout.js';

const paint = color => new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
const blue = paint(0x477da0);
const steel = paint(0x405261);
const inset = paint(0x293e4c);
const yellow = paint(0xdba021);
const amber = paint(0x926119);
const pale = paint(0xb5c5cd);
const teal = paint(0x5b8587);
const slats = paint(0x986c46);

function sign(ctx, material, x, y, z, yaw, width) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 72 / 256), material);
  mesh.rotation.y = yaw;
  mesh.position.set(x, y, z);
  ctx.group.add(mesh);
}

// 东门双扇贴墙打开。天堂门外的墙面较窄，单扇绕北侧铰链斜开，避让平台护栏。
function eastDoor({ box, volume, solid, kit }, x, y, [north, south], single = false) {
  const mid = (north + south) / 2;
  for (const z of [north, south]) box(0.72, 2.8, 0.11, amber, x - 0.3, y + 1.4, z);
  box(0.72, 0.14, south - north + 0.22, amber, x - 0.3, y + 2.83, mid);
  for (const side of single ? [-1] : [-1, 1]) {
    const edge = side < 0 ? north : south;
    const width = single ? 1.62 : 1.36;
    const angle = single ? -1.15 : 0;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const leaf = (w, h, d, mat, offset, lift, along) => {
      const px = x + 0.13 + offset * cos + side * along * sin;
      const pz = edge - offset * sin + side * along * cos;
      box(w, h, d, mat, px, y + lift, pz).rotation.y = angle;
    };
    const paneHeight = single ? 0.65 : 1.63;
    const paneY = single ? 2.06 : 1.57;
    leaf(0.1, 2.7, width, yellow, 0, 1.39, width / 2);
    leaf(0.03, paneHeight + 0.1, 0.52, steel, 0.06, paneY, width / 2 + 0.31);
    leaf(0.018, paneHeight, 0.43, blue, 0.082, paneY, width / 2 + 0.31);
    leaf(0.06, 0.25, 0.07, kit.beam, 0.08, 1.12, width - 0.12);
    leaf(0.07, 0.045, 0.21, steel, 0.13, 1.18, width - 0.2);
    if (single) solid(x, x + 0.18 - width * sin, north - width * cos, north, y, y + 2.75);
  }
  box(0.09, 0.32, 0.22, steel, x + 0.05, y + 3.34, mid);
  volume(x + 0.07, x + 0.35, y + 3.32, y + 3.42, mid - 0.19, mid + 0.19, steel);
  box(0.18, 0.14, 0.24, kit.trim, x + 0.24, y + 3.25, mid);
}

function facade(ctx) {
  const { box, volume, kit, platform, solid } = ctx;
  // 薄压型金属板和蓝色墙裙，门洞上方保留实墙。
  for (const [x, y, z0, z1, door] of [[32.6, 0, 12, 30.6, CT_DOOR], [25.6, BRIDGE_Y, 12, 19.2, BALCONY_DOOR]]) {
    for (const [a, b] of [[z0, door[0]], [door[1], z1]]) {
      volume(x, x + 0.035, y + 0.15, y + 2.46, a, b, blue);
      volume(x, x + 0.035, y, y + 0.15, a, b, steel);
    }
    volume(x, x + 0.036, y + 2.46, y + 2.8, door[1], z1, pale);
    volume(x, x + 0.036, y + 2.46, y + 2.8, z0, door[0], pale);
    const top = y ? HEAVEN_HEAD + 1 : MEZZ_Y;
    volume(x, x + 0.036, y + 2.8, top - 0.08, z0, z1, pale);
    for (let z = z0 + 0.3; z < z1; z += 0.42) box(0.03, 1.53, 0.022, kit.beam, x + 0.043, y + 3.57, z);
    volume(x - 0.06, x + 0.13, top - 0.08, top + 0.02, z0, z1, steel);
    eastDoor(ctx, x, y, door, y > 0);
  }
  sign(ctx, kit.lockerArrow, 32.66, 1.91, 19.68, Math.PI / 2, 1.65);
  sign(ctx, kit.rampArrow, 32.66, 1.35, 19.68, Math.PI / 2, 1.65);
  // 低屋面压边与檐下横肋收至外墙。
  box(0.23, 0.17, 18.6, steel, 32.6, MEZZ_Y - 0.075, 21.3);
  box(0.3, 0.055, 18.6, pale, 32.6, MEZZ_Y + 0.015, 21.3);
  for (const z of [13, 17.8, 20, 23, 26, 29.8]) {
    box(6.65, 0.12, 0.1, steel, 29.25, MEZZ_Y - 0.67, z);
  }
  // 外挑平台的水平托梁和斜撑接到墙板，底端高于低屋面站立净空。
  solid(25.6, 28, 12.2, 19.5, BRIDGE_Y - 0.24, BRIDGE_Y);
  for (const z of [12.6, 14.7, 16.8, 18.94]) {
    box(2.4, 0.16, 0.16, steel, 26.8, BRIDGE_Y - 0.32, z);
    // 斜撑集中在墙边，低屋面上方留出至少 2.05 米净空。
    box(0.94, 0.11, 0.13, steel, 26.03, BRIDGE_Y - 0.39, z).rotation.z = 0.22;
    box(0.12, 0.48, 0.3, steel, 25.62, BRIDGE_Y - 0.45, z);
    solid(25.56, 27.96, z - 0.08, z + 0.08, BRIDGE_Y - 0.55, BRIDGE_Y - 0.24);
  }
  // 单门处留出通行口，护栏沿外挑平台边缘布置。
  for (const [a, b] of [[12.2, BALCONY_DOOR[0]], [BALCONY_DOOR[1], 19.38]]) {
    for (const y of [BRIDGE_Y + 0.47, BRIDGE_Y + 0.98]) box(0.06, 0.05, b - a, steel, 25.5, y, (a + b) / 2);
    for (const z of [a + 0.04, b - 0.04]) box(0.06, 1.02, 0.06, steel, 25.5, BRIDGE_Y + 0.51, z);
  }

  // 低楼之后的 A 厅高窗与屋顶通风机组。
  volume(20, 20.08, BRIDGE_Y - 1.25, BRIDGE_Y - 0.08, 19.2, 32.55, blue);
  volume(20, 20.08, BRIDGE_Y + 0.2, BRIDGE_Y + 1.7, 19.2, 32.55, inset);
  for (let z = 19.25; z < 32.6; z += 0.52) box(0.1, 1.5, 0.07, kit.trim, 20.1, BRIDGE_Y + 0.95, z);
  for (const y of [BRIDGE_Y + 0.16, BRIDGE_Y + 1.73]) box(0.27, 0.12, 13.4, kit.beam, 20.12, y, 25.9);
  box(3.9, 1.5, 2.6, kit.metal, 26, MEZZ_Y + 0.75, 24.5);
  platform(24.05, 27.95, 23.2, 25.8, MEZZ_Y + 1.5, MEZZ_Y);
  box(0.1, 1.1, 2.3, inset, 27.98, MEZZ_Y + 0.7, 24.5);
  for (let i = 0; i < 6; i++) box(0.13, 0.08, 2.3, steel, 28.03, MEZZ_Y + 0.25 + i * 0.18, 24.5);
  box(4.08, 0.12, 2.78, pale, 26, MEZZ_Y + 1.48, 24.5);
}

function lockerRoom({ box, volume, solid, platform, kit }) {
  // 窗面连到地板，仅有细框与防撞标线。柜组和长凳沿侧墙布置，门到窗之间留空。
  const [x0, x1] = LOCKER_WINDOW;
  for (let i = 0; i <= 6; i++) box(0.085, 3.4, 0.17, steel, x0 + (x1 - x0) * i / 6, 1.7, 30.03);
  for (const y of [0.055, 2.79, 3.38]) box(x1 - x0, 0.1, 0.17, steel, 26, y, 30.03);
  for (const y of [0.91, 0.98]) box(x1 - x0, 0.035, 0.08, kit.trim, 26, y, 30.03);
  box(12.6, 0.58, 0.12, blue, 26.3, 3.7, 30.65);
  box(12.72, 0.12, 0.24, steel, 26.3, 4.56, 30.6);
  for (const side of [-1, 1]) {
    const cx = 26 + side * 5.61;
    const front = cx - side * 0.35;
    box(0.7, 2.23, 7, steel, cx, 1.115, 23.9);
    solid(cx - 0.35, cx + 0.35, 20.4, 27.4, 0, 2.23);
    for (let i = 0; i < 10; i++) {
      const z = 20.75 + i * 0.7;
      box(0.045, 2.08, 0.67, i % 2 ? blue : teal, front, 1.14, z);
      for (const y of [1.82, 1.89, 1.96]) box(0.02, 0.03, 0.34, inset, front - side * 0.03, y, z);
      box(0.06, 0.22, 0.06, kit.trim, front - side * 0.05, 1.08, z + 0.23);
      box(0.025, 0.1, 0.18, pale, front - side * 0.03, 1.52, z);
    }
    const bench = 26 + side * 3.6;
    for (const z of [21.9, 24, 26.1]) box(0.42, 0.43, 0.11, steel, bench, 0.215, z);
    for (const offset of [-0.18, 0, 0.18]) box(0.165, 0.08, 4.8, slats, bench + offset, 0.47, 24);
    platform(bench - 0.26, bench + 0.26, 21.6, 26.4, 0.51, 0);
  }
  for (const [a, b] of [[20, LOCKER_DOOR[0]], [LOCKER_DOOR[1], 32]]) {
    volume(a, b, 0, 1.23, 18.9, 18.94, teal);
    volume(a, b, 0, 1.23, 18.56, 18.6, teal);
  }
}

// 梯井西壁的检修带和灯具区分地面与天堂标高。
function heavenShaft(ctx) {
  const { box, volume, group, kit } = ctx;
  const light = new THREE.MeshStandardMaterial({ color: 0xffe1a1, emissive: 0xffc16b, emissiveIntensity: 1.1 });
  const upper = paint(0x337579);
  volume(20.01, 20.045, 0.14, 1.15, 12.65, 18.52, steel);
  volume(20.01, 20.045, 1.15, 3.75, 12.65, 18.52, teal);
  volume(20.01, 20.045, MEZZ_Y + 0.05, BRIDGE_Y - SLAB - 0.05, 12.65, 18.52, upper);
  for (const y of [1.18, MEZZ_Y + 0.02, BRIDGE_Y - SLAB + 0.02]) box(0.1, 0.1, 5.94, yellow, 20.07, y, 15.6);
  for (const z of [12.78, 18.42]) {
    box(0.19, BRIDGE_Y - 0.85, 0.16, steel, 20.12, (BRIDGE_Y - 0.85) / 2 + 0.1, z);
    for (const y of [2.9, BRIDGE_Y - 1.6]) {
      box(0.22, 1.12, 0.26, steel, 20.17, y, z);
      box(0.06, 0.91, 0.16, light, 20.3, y, z);
    }
  }
  function board(mat, z, y, width) {
    const marker = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 224 / 512), mat);
    marker.rotation.y = Math.PI / 2;
    marker.position.set(20.14, y, z);
    group.add(marker);
  }
  board(kit.shaftUp, 17.22, 2.48, 2.05);
  board(kit.shaftRamp, 13.94, 2.48, 2.05);
  board(kit.shaftUpper, 15.6, (MEZZ_Y + BRIDGE_Y - SLAB) / 2, 2.1);
  // 托架固定在西壁，东门与梯口保持通畅。
  for (const z of [13.2, 18.0]) {
    box(2.55, 0.14, 0.14, steel, 21.4, BRIDGE_Y - SLAB - 0.06, z);
    box(1.25, 0.09, 0.1, amber, 20.7, BRIDGE_Y - SLAB - 0.48, z).rotation.z = 0.62;
  }
  for (const z of [14.8, 16.4]) {
    box(0.2, 0.08, 0.55, yellow, 23.48, 0.04, z);
    for (const y of [1, MEZZ_Y, BRIDGE_Y - 1]) box(0.42, 0.06, 0.08, steel, 23.29, y, z);
  }
}

export function buildEastWing(ctx) {
  const { box, kit, group } = ctx;
  facade(ctx);
  lockerRoom(ctx);
  for (const [z, [left, right]] of [[18.75, LOCKER_DOOR], [12.3, [24, 29]]]) {
    for (const x of [left, right]) box(0.12, 2.8, 0.73, steel, x, 1.4, z);
    box(right - left + 0.12, 0.14, 0.73, steel, (left + right) / 2, 2.81, z);
  }
  sign(ctx, kit.lockerSign, 28, 3.25, 18.55, Math.PI, 1.92);
  sign(ctx, kit.rampSign, 26.5, 3.25, 12.66, 0, 1.92);
  heavenShaft(ctx);
  for (const [x, z] of [[28.8, 15.6], [23, 21.8], [29, 21.8], [23, 26.8], [29, 26.8]]) {
    box(2.1, 0.1, 0.48, steel, x, 3.94, z);
    for (const d of [-0.1, 0.1]) box(1.94, 0.055, 0.12, kit.trim, x, 3.87, z + d);
    const light = new THREE.PointLight(0xffefd6, 3, 5);
    light.position.set(x, 3.15, z);
    group.add(light);
  }
}
