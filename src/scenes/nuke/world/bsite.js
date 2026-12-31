// 墙体、楼板和栏杆来自 layout，设备碰撞在建模时登记。
import * as THREE from 'three';
import { B_Y, B_SOUTH, B_WALK_Z, B_GRATE_Z, LOWER_H, MARKS, SLAB, SINGLE_DOOR, DOUBLE_DOOR, B_DOOR_H, GLASS_HEAD } from '../layout.js';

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
  const top = floor + B_DOOR_H;
  const openings = [[11, 13.5], [19, 21.4]];
  // 两个门洞门套，门内不放门扇；门楣下沿保持净高。
  for (const [a, b] of openings) {
    for (const x of [a + jamb / 2, b - jamb / 2]) {
      block(ctx, jamb, B_DOOR_H, 0.17, M.steel, x, floor + B_DOOR_H / 2, z);
      block(ctx, 0.035, 2.15, 0.025, M.glowBlue, x + (x < (a + b) / 2 ? 0.09 : -0.09), floor + 1.18, z + 0.1);
    }
    block(ctx, b - a, 0.18, 0.20, M.steelLight, (a + b) / 2, top + 0.09, z);
    block(ctx, b - a - 0.22, 0.055, 0.035, M.yellow, (a + b) / 2, top - 0.035, z + 0.115);
  }

  // 中央封闭卷帘占据两个开口之间的墙面，保留可辨认的横向板缝。
  const x0 = 13.5;
  const x1 = 19;
  const width = x1 - x0;
  const cx = (x0 + x1) / 2;
  block(ctx, 0.18, 2.55, 0.2, M.dark, x0 + 0.02, floor + 1.275, z);
  block(ctx, 0.18, 2.55, 0.2, M.dark, x1 - 0.02, floor + 1.275, z);
  block(ctx, width - 0.22, 2.32, 0.12, M.steel, cx, floor + 1.16, z + 0.045);
  for (let y = floor + 0.17; y < floor + 2.32; y += 0.22) {
    block(ctx, width - 0.3, 0.025, 0.025, M.steelLight, cx, y, z + 0.115);
  }
  block(ctx, width - 0.28, 0.11, 0.18, M.dark, cx, floor + 2.42, z);
  block(ctx, width - 0.28, 0.045, 0.035, M.yellowDark, cx, floor + 0.10, z + 0.13);
}

function addWallBands(ctx) {
  // 饰面从实际洞口断开。坡槽两侧贴固定高度的墙，低于坡面的部分被楔体遮住。
  const { volume } = ctx;
  function panels(axis, at, sign, runs, floor, height = -SLAB - LOWER_H) {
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
  panels('z', 8.6, 1, [[2, B_SOUTH]], LOWER_H);
  panels('z', 22, -1, [[2, 8.7], [11.3, 11.8], [14.2, B_SOUTH]], LOWER_H);
  panels('x', B_SOUTH, -1, [[8.6, 22]], LOWER_H);
  panels('x', 2, 1, [[8.6, 11], [21.4, 22]], LOWER_H);
  volume(11, 21.4, LOWER_H + 2.52, -SLAB, 2, 2.04, M.steel);
  volume(21.95, 22, LOWER_H, LOWER_H + 1.05, 8.7, 11.3, M.wallPale);
  volume(21.94, 22, LOWER_H + 0.47, LOWER_H + 0.56, 8.7, 11.3, M.trimBlue);
  volume(21.95, 22, LOWER_H + GLASS_HEAD, -SLAB, 8.7, 11.3, M.wallBlue);
  volume(21.95, 22, LOWER_H + B_DOOR_H, -SLAB, 11.8, 14.2, M.wallBlue);
  // 第二坡后半段直接露出楔体侧面，齐平收口处不再延伸楼板或墙面。
  panels('z', 13, 1, [[5, 10]], B_Y, LOWER_H - B_Y);
  panels('z', 18, -1, [[5, 10]], B_Y, LOWER_H - B_Y);
  panels('x', 10, 1, [[8.6, 13], [18, 22]], B_Y, LOWER_H - B_Y);
  panels('z', 8.6, 1, [[10, SINGLE_DOOR[0]], [SINGLE_DOOR[1], B_SOUTH]], B_Y, LOWER_H - SLAB - B_Y);
  panels('z', 22, -1, [[10, DOUBLE_DOOR[0]], [DOUBLE_DOOR[1], B_SOUTH]], B_Y, LOWER_H - SLAB - B_Y);
  panels('x', B_SOUTH, -1, [[8.6, 22]], B_Y, LOWER_H - SLAB - B_Y);

  // 双门的门扇收在墙边，中央保持通行。
  for (const [x, a, b] of [[8.7, ...SINGLE_DOOR], [21.9, ...DOUBLE_DOOR]]) {
    for (const z of [a, b]) block(ctx, 0.2, B_DOOR_H, 0.13, M.yellow, x, B_Y + B_DOOR_H / 2, z);
    block(ctx, 0.24, 0.17, b - a + 0.14, M.steel, x, B_Y + B_DOOR_H + 0.08, (a + b) / 2);
    volume(x - 0.075, x + 0.075, B_Y + B_DOOR_H + 0.16, LOWER_H - SLAB, a, b, M.wallBlue);
  }
  for (const [x, opening] of [[8.3, SINGLE_DOOR], [22.3, DOUBLE_DOOR]]) {
    for (const z of opening) block(ctx, 0.62, B_DOOR_H, 0.07, M.steel, x, B_Y + B_DOOR_H / 2, z);
    block(ctx, 0.62, 0.08, opening[1] - opening[0], M.steel, x, B_Y + B_DOOR_H, (opening[0] + opening[1]) / 2);
    // 门套包住 0.6 米墙厚，压边留在洞口边缘。
    for (const z of [opening[0] - 0.045, opening[1] + 0.045]) {
      block(ctx, 0.66, B_DOOR_H + 0.08, 0.045, M.dark, x, B_Y + (B_DOOR_H + 0.08) / 2, z);
    }
    block(ctx, 0.66, 0.06, opening[1] - opening[0] + 0.13, M.yellowDark,
      x, B_Y + B_DOOR_H + 0.1, (opening[0] + opening[1]) / 2);
  }
  for (const z of [DOUBLE_DOOR[0] - 0.81, DOUBLE_DOOR[1] + 0.81]) {
    block(ctx, 0.09, 2.28, 1.46, M.steel, 21.88, B_Y + 1.16, z);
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
  const head = LOWER_H + GLASS_HEAD;
  // 窗玻璃、窗台和窗楣。
  block(ctx, 0.045, head - sill, winZ1 - winZ0, M.glass, x, (sill + head) / 2, (winZ0 + winZ1) / 2);
  for (const y of [sill, head]) block(ctx, 0.14, 0.09, winZ1 - winZ0 + 0.18, M.steelLight, x, y, (winZ0 + winZ1) / 2);
  for (const z of [winZ0, winZ1]) block(ctx, 0.14, head - sill + 0.08, 0.09, M.steel, x, (sill + head) / 2, z);
  block(ctx, 0.055, head - sill - 0.16, 0.035, M.trimBlue, x + 0.06, (sill + head) / 2, (winZ0 + winZ1) / 2);
  // 门洞净空：只加侧套和上楣，不加门扇或碰撞。
  const doorTop = LOWER_H + B_DOOR_H;
  for (const z of [doorZ0, doorZ1]) block(ctx, 0.18, B_DOOR_H, 0.16, M.steelLight, x, LOWER_H + B_DOOR_H / 2, z);
  block(ctx, 0.18, 0.17, doorZ1 - doorZ0, M.steelLight, x, doorTop + 0.085, (doorZ0 + doorZ1) / 2);
  block(ctx, 0.06, 0.04, doorZ1 - doorZ0 - 0.18, M.yellow, x + 0.1, doorTop - 0.08, (doorZ0 + doorZ1) / 2);
}

function addMaintenanceBridge(ctx) {
  // 西走道本身是检修桥的踏面。包边、桥底灯和网架都沿走道实际内缘布置。
  const y = LOWER_H;
  const { box, kit, group } = ctx;
  const length = B_WALK_Z - 10;
  const center = 10 + length / 2;
  // 两侧内沿与南端横梁共用板底标高，翼缘留在 0.82 米板厚内。
  for (const x of [10.78, 19.72]) {
    box(0.16, 0.69, length, M.yellowDark, x, y - 0.405, center);
    box(0.25, 0.08, length, M.dark, x, y - 0.78, center);
    box(0.22, 0.065, length, M.steel, x, y - 0.055, center);
  }
  box(9.1, 0.69, 0.16, M.yellowDark, 15.25, y - 0.405, B_WALK_Z);
  box(9.1, 0.08, 0.24, M.dark, 15.25, y - 0.78, B_WALK_Z);
  const bays = Math.round(length / 1.8);
  for (let i = 0; i < bays; i++) {
    const z = 10 + (i + 0.5) * length / bays;
    for (const x of [10.88, 19.62]) box(0.055, 0.58, 0.08, M.steel, x, y - 0.4, z - 0.84);
    box(0.18, 0.1, 1.36, M.steel, 10.78, y - 0.69, z);
    box(0.14, 0.04, 1.24, M.glowWhite, 10.79, y - 0.77, z);
    box(2.05, 0.13, 0.12, M.steel, 9.7, y - 0.72, z);
    box(2.12, 0.13, 0.12, M.steel, 20.85, y - 0.72, z);
  }
  // 交叉伸缩栅只在西侧近端，给远端单门与南走道留出视线。
  for (const x of [10.8, 12.9]) box(0.1, 1.82, 0.1, M.yellowDark, x, y + 0.91, 9.98);
  for (const dy of [0.12, 1.74]) box(2.1, 0.065, 0.08, M.yellow, 11.85, y + dy, 9.98);
  for (let i = 0; i < 7; i++) {
    const x = 10.8 + i * 0.3;
    for (const dy of [0.12, 0.93]) {
      line(ctx, [x, y + dy, 9.97], [x + 0.3, y + dy + 0.81, 9.97], 0.022, M.yellowDark, 6);
      line(ctx, [x, y + dy + 0.81, 9.99], [x + 0.3, y + dy, 9.99], 0.022, M.yellowDark, 6);
    }
  }
  for (const x of [12.3, 18.6]) {
    for (let i = 0; i < 8; i++) {
      const arc = new THREE.TorusGeometry(0.39, 0.095, 8, 8, Math.PI / 4);
      const ring = new THREE.Mesh(arc, i % 2 ? M.glowWhite : M.red);
      ring.rotation.z = i * Math.PI / 4 - Math.PI / 8;
      ring.position.set(x, y + 0.62, B_WALK_Z - 0.09);
      group.add(ring);
    }
  }
  for (const x of [11.92, 18.85]) {
    box(1.72, 0.022, 0.16, kit.hazard, x, y + 0.012, 9.82);
    box(0.16, 0.02, 4.65, kit.hazard, x < 15 ? 12.87 : 18.13, y + 0.011, 7.38);
  }
}

function addExitSigns(ctx) {
  // 两侧门都通往地下，色带和中文名称用于从坡道区分出口。
  function sign(x, z, yaw, material) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.51), material);
    mesh.position.set(x, B_Y + 1.72, z);
    mesh.rotation.y = yaw;
    ctx.group.add(mesh);
  }
  sign(8.65, SINGLE_DOOR[0] - 1.02, Math.PI / 2, ctx.kit.signSingle);
  sign(21.95, DOUBLE_DOOR[0] - 1.02, -Math.PI / 2, ctx.kit.signDouble);
  // 坡道正对南走道后墙，牌面固定在墙上并高于走道踏面。
  for (const [x, material] of [[10.5, ctx.kit.signSingle], [20.1, ctx.kit.signDouble]]) {
    ctx.box(2.45, 0.88, 0.05, M.dark, x, LOWER_H + 1.3, B_SOUTH - 0.025);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.78), material);
    mesh.position.set(x, LOWER_H + 1.3, B_SOUTH - 0.055);
    mesh.rotation.y = Math.PI;
    ctx.group.add(mesh);
  }
}

function addCeilingStructure(ctx) {
  // 黄色桁架与冷白吊灯悬在低顶棚下方，避开门洞正前方的垂挂物。
  const ceiling = -SLAB - 0.08;
  const depth = B_SOUTH - 2;
  const midZ = 2 + depth / 2;
  block(ctx, 13.4, 0.05, depth, M.ceiling, 15.3, ceiling + 0.04, midZ);
  for (let x = 8.9; x < 22; x += 0.44) {
    block(ctx, 0.04, 0.05, depth, M.steel, x, ceiling, midZ);
  }
  for (let z = 3; z < B_SOUTH; z += 3.8) {
    for (const y of [ceiling - 0.08, ceiling - 0.25]) {
      block(ctx, 13.3, 0.095, 0.15, M.yellow, 15.3, y, z);
    }
    for (let i = 0; i < 20; i++) {
      const x = 8.7 + i * 0.66;
      const beam = block(ctx, 0.68, 0.05, 0.055, M.yellow, x + 0.33, ceiling - 0.165, z);
      beam.rotation.z = (i % 2 ? 1 : -1) * 0.252;
    }
  }
  for (const x of [10.6, 14.1, 16.9, 20.4]) {
    block(ctx, 0.16, 0.25, depth - 0.25, M.yellow, x, ceiling - 0.21, midZ);
    block(ctx, 0.28, 0.065, depth - 0.25, M.yellowDark, x, ceiling - 0.35, midZ);
  }
  for (const x of [9.4, 12.1, 18.6, 21.2]) {
    line(ctx, [x, ceiling - 0.24, 2], [x, ceiling - 0.24, B_SOUTH], 0.11, M.steel, 10);
    for (let z = 4; z < B_SOUTH - 1.2; z += 5) {
      block(ctx, 0.21, 0.09, 2.35, M.glowWhite, x, ceiling - 0.375, z);
    }
  }
  for (const [x, z] of [[10.1, 6.1], [18.3, 6.1], [10.1, 15.1], [18.3, 15.1], [10.1, 21.1], [18.3, 21.1], [10.1, B_SOUTH - 1.4], [18.3, B_SOUTH - 1.4]]) {
    line(ctx, [x, ceiling - 0.05, z], [x, ceiling - 0.19, z], 0.035, M.steel, 8);
    cylinder(ctx, 0.25, 0.38, 0.14, M.steel, x, ceiling - 0.25, z, 20);
    cylinder(ctx, 0.31, 0.31, 0.035, M.glowWhite, x, ceiling - 0.34, z, 20);
  }
}

function addFloorMarkings(ctx) {
  // 红线在坡脚向外折，保留双轨收口和门前钢板。
  const outline = [[10.35, 14.85], [13, 14.85], [14, 14.34], [17, 14.34],
    [18, 14.85], [20.65, 14.85], [20.65, B_GRATE_Z + 0.15], [10.35, B_GRATE_Z + 0.15]];
  outline.forEach(([x, z], i) => {
    const [ex, ez] = outline[(i + 1) % outline.length];
    block(ctx, Math.hypot(ex - x, ez - z) + 0.025, 0.012, 0.105, M.red,
      (x + ex) / 2, B_Y + 0.009, (z + ez) / 2, -Math.atan2(ez - z, ex - x));
  });
  for (const x of [14.35, 16.65]) {
    block(ctx, 0.24, 0.012, 0.94, M.dark, x, B_Y + 0.007, 14.47);
    block(ctx, 0.07, 0.021, 0.94, M.steel, x, B_Y + 0.011, 14.47);
  }
}

function addReactor(ctx) {
  const { x, z, r } = MARKS.bCanister;
  // 罐体下部为白色铭牌段，其上是警示环和带竖肋的金属外壳。
  const baseY = B_Y + 0.12;
  cylinder(ctx, r, r, 0.24, M.dark, x, baseY, z, 32);
  cylinder(ctx, 1.03, r, 0.25, M.steel, x, B_Y + 0.365, z, 32);
  cylinder(ctx, 1.065, 1.065, 0.62, M.glowWhite, x, B_Y + 0.8, z, 32);
  cylinder(ctx, 1.08, 1.08, 0.21, ctx.kit.hazard, x, B_Y + 1.215, z, 32);
  cylinder(ctx, 1.03, 1.03, 0.54, M.red, x, B_Y + 1.59, z, 32);
  cylinder(ctx, 1, 1, 1.57, M.steel, x, B_Y + 2.645, z, 32);
  // 竖肋与环箍，刻出银色压力罐的工业外壳。
  for (let i = 0; i < 28; i++) {
    const a = i * Math.PI / 14;
    const px = x + Math.cos(a) * 1.01;
    const pz = z + Math.sin(a) * 1.01;
    block(ctx, 0.052, 1.52, 0.052, M.steelLight, px, B_Y + 2.62, pz, -a);
  }
  for (const y of [B_Y + 1.86, B_Y + 3.38]) cylinder(ctx, 1.05, 1.05, 0.09, M.steel, x, y, z, 32);
  cylinder(ctx, 0.58, 0.68, 0.2, M.steel, x, B_Y + 3.5, z, 24);
  cylinder(ctx, 0.28, 0.34, 0.12, M.glowRed, x, B_Y + 3.65, z, 24);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(1.085, 1.085, 0.48, 16, 1, true, Math.PI - 0.55, 1.1), ctx.kit.reactorLabel);
  label.position.set(x, B_Y + 0.8, z);
  ctx.group.add(label);
  // 独立小支架落在罐底外圈，碰撞按圆罐占地登记。
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    const px = x + Math.cos(a) * 1.12;
    const pz = z + Math.sin(a) * 1.12;
    block(ctx, 0.14, 0.44, 0.14, M.steel, px, B_Y + 0.22, pz);
  }
  ctx.solid(x - r, x + r, z - r, z + r, B_Y, B_Y + 3.72);
  const halo = new THREE.PointLight(0x7fe6ff, 4.5, 6.5, 2);
  halo.position.set(x, B_Y + 3.45, z);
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
  // 南墙横向管线和电气箱位于走道及桥下，各自让开救生圈。
  for (const y of [LOWER_H + 2.18, LOWER_H + 2.36, LOWER_H - SLAB - 0.35]) {
    line(ctx, [8.75, y, B_SOUTH - 0.21], [21.85, y, B_SOUTH - 0.21], 0.053, M.steel, 8);
  }
  for (const x of [10.4, 13.8, 17.2, 20.6]) {
    block(ctx, 0.075, 0.49, 0.18, M.dark, x, LOWER_H + 2.27, B_SOUTH - 0.2);
    block(ctx, 1.6, 0.075, 0.16, M.glowWhite, x, LOWER_H + 1.98, B_SOUTH - 0.22);
    block(ctx, 0.84, 1.05, 0.12, M.steel, x, B_Y + 1.73, B_SOUTH - 0.16);
    block(ctx, 0.76, 0.97, 0.04, M.wallPale, x, B_Y + 1.73, B_SOUTH - 0.24);
    for (let i = 0; i < 4; i++) block(ctx, 0.48, 0.028, 0.02, M.dark, x, B_Y + 1.92 + i * 0.05, B_SOUTH - 0.27);
  }
  // 蓝色低周转箱放在设备区边缘，不遮挡 (13,19) 的出生通道。
  for (const [x, z] of [[20.85, B_SOUTH - 0.85], [19.8, B_SOUTH - 0.85]]) {
    block(ctx, 0.95, 0.7, 0.7, ctx.kit.blueBox, x, B_Y + 0.35, z);
    block(ctx, 0.99, 0.08, 0.74, M.steel, x, B_Y + 0.74, z);
    for (let k = -1; k <= 1; k++) block(ctx, 0.06, 0.48, 0.025, M.dark, x + k * 0.27, B_Y + 0.35, z - 0.358);
    ctx.platform(x - 0.495, x + 0.495, z - 0.37, z + 0.37, B_Y + 0.78, B_Y);
    ctx.solid(x - 0.495, x + 0.495, z - 0.37, z + 0.37, B_Y, B_Y + 0.78);
  }
}

export function buildBSite(ctx) {
  addNorthWall(ctx);
  addWallBands(ctx);
  addGlassRoom(ctx);
  addCeilingStructure(ctx);
  addFloorMarkings(ctx);
  addMaintenanceBridge(ctx);
  addExitSigns(ctx);
  addReactor(ctx);
  addEquipment(ctx);
}
