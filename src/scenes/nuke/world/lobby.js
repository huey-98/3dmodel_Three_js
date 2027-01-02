// 匪厅朝东，右边蓝门通吱吱，正面上阶进黄房，北门通 A。
import * as THREE from 'three';
import { A_WEST, HUT_ENTRY, HUT_EXIT, HUT_FLOOR, HUT_WEST, HUT_Y, LOBBY_DOOR, MARKS, SQUEAKY_DOOR, SQUEAKY_WEST, WEST_SHIFT } from '../layout.js';

function board({ group }, mat, w, h, x, y, z, yaw) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  group.add(mesh);
}

function frame({ box }, axis, fixed, [a, b], floor, head, mat) {
  const alongX = axis === 'x';
  const mid = (a + b) / 2;
  for (const edge of [a, b]) {
    box(0.13, head - floor, 0.13, mat, alongX ? edge : fixed, (head + floor) / 2, alongX ? fixed : edge);
  }
  box(alongX ? b - a + 0.13 : 0.13, 0.13, alongX ? 0.13 : b - a + 0.13,
    mat, alongX ? mid : fixed, head + 0.05, alongX ? fixed : mid);
}

function extinguisher({ kit, box, group }, x, z) {
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.49, 12), kit.aPaint);
  bottle.position.set(x, 1.29, z);
  group.add(bottle);
  box(0.1, 0.12, 0.08, kit.dark, x, 1.58, z);
  box(0.08, 0.045, 0.25, kit.dark, x, 1.65, z + 0.06);
  box(0.02, 0.16, 0.15, kit.trim, x - 0.095, 1.31, z);
}

function light({ box, kit, group }, x, y, z) {
  box(1.28, 0.1, 0.38, kit.beam, x, y, z);
  for (const dz of [-0.085, 0.085]) box(1.14, 0.06, 0.066, kit.lobbyLight, x, y - 0.07, z + dz);
  const lamp = new THREE.PointLight(0xffe2b9, 3.5, 6);
  lamp.position.set(x, y - 0.24, z);
  group.add(lamp);
}

function buildSqueaky(ctx) {
  const { kit, box, volume, solid, platform } = ctx;
  const { lobbyBlue: blue, lobbyGold: gold, linePaint: yellow } = kit;
  const westInner = SQUEAKY_WEST + 0.3;
  const eastFace = A_WEST;
  const mid = (westInner + eastFace) / 2;
  frame(ctx, 'x', 26.2, LOBBY_DOOR, 0, 2.75, blue);
  frame(ctx, 'x', 26.52, LOBBY_DOOR, 0, 2.75, blue);
  frame(ctx, 'z', A_WEST - 0.02, SQUEAKY_DOOR, 0, 2.55, gold);
  frame(ctx, 'z', A_WEST + 0.62, SQUEAKY_DOOR, 0, 2.55, gold);
  // 两扇蓝色门扇都向东贴墙打开，开口和转弯处都留出整个人宽。
  box(1.38, 2.62, 0.075, blue, LOBBY_DOOR[0] - 0.7, 1.35, 26.56);
  box(1.36, 0.26, 0.09, kit.beam, LOBBY_DOOR[0] - 0.7, 0.21, 26.56);
  box(0.31, 0.5, 0.09, kit.dark, LOBBY_DOOR[0] - 0.7, 1.97, 26.56);
  {
    const x = LOBBY_DOOR[1] + 0.69;
    box(1.38, 2.62, 0.075, blue, x, 1.35, 26.56);
    solid(x - 0.69, x + 0.69, 26.5, 26.62, 0, 2.67);
    box(1.36, 0.26, 0.09, kit.beam, x, 0.21, 26.56);
    box(0.39, 0.58, 0.087, kit.beam, x, 1.97, 26.56);
    box(0.31, 0.5, 0.093, kit.dark, x, 1.97, 26.56);
    box(0.16, 0.055, 0.21, kit.trim, x + 0.51, 1.12, 26.71);
  }
  for (const z of SQUEAKY_DOOR) volume(-1.44 - WEST_SHIFT, 7.7 - WEST_SHIFT, 0.002, 0.012, z - 0.033, z + 0.033, yellow);
  for (const x of LOBBY_DOOR) box(0.068, 0.011, 1.64, yellow, x, 0.006, 27.28);
  for (let x = westInner + 0.2; x < eastFace; x += 1.85) {
    box(0.13, 0.14, 4.9, gold, x, 3.58, 28.95);
    for (let i = 0; i < 8; i++) {
      const brace = box(0.055, 0.055, 0.72, gold, x, 3.8, 26.81 + i * 0.61);
      brace.rotation.x = (i % 2 ? 1 : -1) * 0.52;
    }
  }
  for (const z of [26.61, 31.29]) {
    box(9.7, 0.33, 0.19, gold, mid, 3.65, z);
    for (const [x, side] of [[westInner + 0.13, 1], [eastFace - 0.13, -1]]) {
      box(0.2, 3.6, 0.2, gold, x, 1.8, z);
      box(0.9, 0.09, 0.13, gold, x + side * 0.35, 3.3, z).rotation.z = side * 0.7;
    }
  }
  for (const z of [27.92, 28.05, 30.13, 30.25]) box(9.7, 0.067, 0.067, kit.beam, mid, 3.43, z);
  for (let x = westInner + 0.2; x < eastFace; x += 1.85) {
    for (const z of [27.985, 30.19]) box(0.1, 0.2, 0.25, kit.stepFace, x, 3.52, z);
  }
  for (const x of [-1.1 - WEST_SHIFT, 3.6 - WEST_SHIFT]) light(ctx, x, 3.42, 28.95);
  for (const x of [-2.25 - WEST_SHIFT, -1.02 - WEST_SHIFT]) {
    box(1.18, 0.86, 0.83, kit.redBox, x, 0.43, 30.87);
    platform(x - 0.59, x + 0.59, 30.455, 31.285, 0.86, 0);
  }
  board(ctx, kit.aSign, 0.68, 0.68, 4.8 - WEST_SHIFT, 1.58, 31.37, Math.PI);
  extinguisher(ctx, 5.87 - WEST_SHIFT, 30.32);
}

function buildHut(ctx) {
  const { kit, box, volume, solid } = ctx;
  const { lobbyGold: gold, lobbyBlue: blue } = kit;
  const wallFace = A_WEST + 0.6;
  const innerWest = HUT_WEST + 0.3;
  const colX = 2.86 - WEST_SHIFT;
  frame(ctx, 'z', HUT_WEST - 0.02, HUT_ENTRY, HUT_FLOOR, 3.1, kit.trim);
  frame(ctx, 'x', 20.38, HUT_EXIT, HUT_FLOOR, 3.1, blue);
  // 门头压住墙面，外檐与门框相接，保留门洞净高。
  box(0.3, 0.18, HUT_ENTRY[1] - HUT_ENTRY[0] + 0.36, gold,
    HUT_WEST - 0.02, 3.28, (HUT_ENTRY[0] + HUT_ENTRY[1]) / 2);
  box(0.43, 0.1, HUT_EXIT[1] - HUT_EXIT[0] + 0.3, blue,
    (HUT_EXIT[0] + HUT_EXIT[1]) / 2, 3.28, 20.35);
  // 北出口的门扇平贴墙，平台在门外，台阶向北下到 A。
  const east = MARKS.hut.x1;
  box(0.95, 2.51, 0.078, blue, east + 0.25, 1.83, 20.35);
  box(0.24, 1.12, 0.09, kit.dark, east + 0.25, 2.11, 20.34);
  solid(east - 0.22, east + 0.72, 20.31, 20.39, HUT_FLOOR, 3.1);
  volume(wallFace, east, HUT_FLOOR, HUT_FLOOR + 0.015, 19.13, 19.2, kit.linePaint);
  for (const z of [20.49, 26.12]) volume(wallFace, east, HUT_Y, HUT_Y + 0.08, z - 0.08, z + 0.08, kit.beam);
  for (const x of [wallFace + 0.13, east - 0.09]) box(0.16, 0.13, 5.48, kit.beam, x, HUT_Y, 23.3);
  for (let z = 20.8; z < 26; z += 0.38) box(0.065, 3.45, 0.045, kit.trim, east, 2.27, z);
  for (const z of [20.79, 25.82]) box(0.13, 3.48, 0.13, gold, east - 0.37, 2.27, z);
  volume(innerWest - 0.01, east - 0.52, 0.545, 0.555, 25.28, 25.35, kit.linePaint);
  volume(east - 0.59, east - 0.52, 0.545, 0.555, 20.39, 25.28, kit.linePaint);
  light(ctx, 7.42 - WEST_SHIFT, 3.83, 23);
  // 匪厅侧钢架跨过梯口，立柱避开两条路线。
  for (const z of [19.95, 25.97]) {
    box(0.24, 3.6, 0.24, gold, colX, 1.8, z);
    box(0.4, 0.32, 0.4, kit.stepFace, colX, 0.16, z);
    solid(colX - 0.15, colX + 0.15, z - 0.15, z + 0.15, 0, 3.6);
    box(1.55, 0.22, 0.18, gold, colX + 0.76, 3.54, z);
  }
  box(0.23, 0.35, 6.26, gold, colX, 3.61, 22.96);
  box(0.25, 0.11, 6.26, kit.hazard, colX, 3.83, 22.96);
  board(ctx, kit.aSign, 0.76, 0.86, HUT_WEST - 0.04, 1.65, 22.65, -Math.PI / 2);
  board(ctx, kit.aSign, 1.75, 1.85, A_WEST + 0.66, 2.03, 16.35, Math.PI / 2);
  // 箭头朝南，指向黄房台阶。
  box(0.05, 0.52, 0.46, kit.aPaint, HUT_WEST - 0.04, 1.64, 23.14);
  box(0.03, 0.065, 0.26, kit.trim, HUT_WEST - 0.075, 1.64, 23.14);
  for (const s of [-1, 1]) box(0.03, 0.05, 0.17, kit.trim, HUT_WEST - 0.075, 1.64 + s * 0.05, 23.21).rotation.x = s * 0.73;
  for (const z of [20.57, 24.1]) light(ctx, HUT_WEST - 0.75, 3.81, z);
}

export function buildLobby(ctx) {
  const { box, kit, volume, solid } = ctx;
  buildHut(ctx);
  buildSqueaky(ctx);
  // 匪厅顶灯沿原有分跨悬挂。
  for (const z of [16.4, 19, 22.5, 25.6]) light(ctx, -1.2, 3.69, z);
  // 黄线从大厅引至入口，检修盖板与地面齐平。
  volume(-9, 3.22 - WEST_SHIFT, 0.001, 0.011, 23.38, 23.45, kit.linePaint);
  volume(-9, 3.22 - WEST_SHIFT, 0.001, 0.011, 25.55, 25.62, kit.linePaint);
  // 检修盖板与东侧钢架立柱留出间距，黄线贴着盖板东沿引到黄房台阶。
  const hatchX = 1.66 - WEST_SHIFT;
  volume(hatchX + 1.49, hatchX + 1.56, 0.001, 0.011, 19.1, 23.38, kit.linePaint);
  box(1.65, 0.02, 3.91, kit.stepFace, hatchX, 0.005, 21.06);
  box(1.56, 0.02, 3.82, kit.service, hatchX, 0.012, 21.06);
  for (const z of [19.89, 21.06, 22.23]) {
    box(1.08, 0.022, 0.89, kit.stepFace, hatchX, 0.018, z);
    box(1.02, 0.016, 0.83, kit.beam, hatchX, 0.028, z);
    for (const x of [hatchX - 0.29, hatchX + 0.29]) box(0.14, 0.036, 0.07, kit.trim, x, 0.038, z - 0.37);
  }
  // 凹室填成实心墙后，踢脚和顶灯板沿新墙面从大厅西墙一直排到黄房。
  for (const [a, b] of [[-15.4, LOBBY_DOOR[0]], [LOBBY_DOOR[1], HUT_WEST]]) {
    volume(a, b, 0, 0.14, 26.14, 26.2, kit.stepFace);
    for (let x = a + 0.35; x < b; x += 0.56) box(0.51, 0.62, 0.04, kit.lobbyLight, x, 3.48, 26.16);
  }
  volume(HUT_WEST - 0.05, HUT_WEST, 0, 0.14, 20.4, 23.4, kit.stepFace);
  extinguisher(ctx, 5.87 - WEST_SHIFT, 19.1);
}
