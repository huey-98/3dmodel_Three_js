// A 小（Short）：赭黄转角塔、Short Stairs、Lower Tunnels 拱廊。对照 CS2 从院子北望石阶。
import * as THREE from 'three';
import { A_SMALL_Y, A_PLAT_Y, SHORT_X1, SHORT_EAST_Z0 } from '../layout.js';

export function buildShort(ctx) {
  cornerTower(ctx);
  arcadeTowerSeal(ctx);
  passageWestBuilding(ctx);
  stairCheeks(ctx);
  lowerTunnelsArcade(ctx);
  shortEastBlock(ctx);
  shortDressing(ctx);
}

function cornerTower(ctx) {
  const { kit, box, volume, solid } = ctx;
  const y0 = A_SMALL_Y;
  const x0 = 11.4;
  const x1 = 17.2;
  const z0 = 24.2;
  const z1 = 27.8; // 与西侧拱廊/封缝楼南脸齐平，南面让出上 A 小楼梯的通道
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const h = 8.4;

  // 楼体自己按可见高度挡人：猫道底下的填实（layout FLOORS）不再登记全高 solid
  solid(x0, x1, z0, z1, y0, y0 + h);
  volume(x0, x1, y0, y0 + h, z0, z1, kit.ochre);
  box((x1 - x0) + 0.22, 0.28, (z1 - z0) + 0.22, kit.ochre, cx, y0 + h + 0.12, cz);
  box((x1 - x0) + 0.08, 0.16, (z1 - z0) + 0.08, kit.mass, cx, y0 + h + 0.34, cz);

  box(0.55, h + 0.4, 0.55, kit.ochre, x0 + 0.12, y0 + h / 2, z1 - 0.12);
  box(0.7, 0.22, 0.7, kit.mass, x0 + 0.12, y0 + h + 0.28, z1 - 0.12);
  box(0.55, h + 0.4, 0.55, kit.ochre, x1 - 0.12, y0 + h / 2, z1 - 0.12);
  box(0.7, 0.22, 0.7, kit.mass, x1 - 0.12, y0 + h + 0.28, z1 - 0.12);

  for (const wx of [13.2, 15.6]) {
    box(0.9, 0.7, 0.12, kit.recess, wx, y0 + 2.15, z1 + 0.08);
    box(0.7, 0.5, 0.06, kit.dark, wx, y0 + 2.15, z1 + 0.14);
  }

  const eastFace = x1 + 0.08;
  box(0.12, 0.85, 0.7, kit.recess, eastFace, y0 + 5.6, 26.0);
  box(0.06, 0.65, 0.5, kit.dark, eastFace + 0.08, y0 + 5.6, 26.0);
  box(0.14, 1.5, 1.1, kit.sand, eastFace, y0 + 3.4, 26.0);

  volume(12.2, 16.6, y0 + h, y0 + h + 1.7, 24.4, 27.4, kit.ochre);
  box(4.6, 0.22, 3.2, kit.mass, 14.4, y0 + h + 1.82, 25.9);

  // 这两块侧板是悬空桥面西沿（x=21.9..26.5 的西侧）的栏板，不随转角塔移动
  box(0.22, 5.6, 8.4, kit.ochre, 22.06, A_PLAT_Y + 2.9, 20.2);
  box(0.28, 0.22, 8.5, kit.ochre, 22.1, A_PLAT_Y + 5.8, 20.2);
}

// 拱廊东缘 x=9.6 与转角塔西缘 x=11.4 之间原来留着一条能走的缝，俯视是个缺口。
// 用赭黄楼体把这条缝封死，南北与拱廊齐平，南面朝院子开一扇假窗。
function arcadeTowerSeal(ctx) {
  const { kit, box, volume, solid } = ctx;
  const y0 = A_SMALL_Y;
  const x0 = 9.5, x1 = 11.5;
  const z0 = 24.2, z1 = 27.8;
  const h = 7.2;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;

  solid(x0, x1, z0, z1, y0, y0 + h);
  volume(x0, x1, y0, y0 + h, z0, z1, kit.ochre);
  box((x1 - x0) + 0.16, 0.24, (z1 - z0) + 0.16, kit.ochre, cx, y0 + h + 0.12, cz);
  box((x1 - x0) + 0.06, 0.14, (z1 - z0) + 0.06, kit.mass, cx, y0 + h + 0.32, cz);

  box(0.9, 0.7, 0.12, kit.recess, cx, y0 + 3.4, z1 + 0.08);
  box(0.7, 0.5, 0.06, kit.dark, cx, y0 + 3.4, z1 + 0.14);
}

// 通道西侧的实楼：底下打穿成一条东西向通道（z[19,24]，顶棚 4.4），楼身照旧压在上面。
// 除了这条道，A 大反方向仍然走不过去。顶面不接到猫道高度，A 小道仍能绕到楼梯南口。
function passageWestBuilding(ctx) {
  const { kit, box, volume, solid } = ctx;
  const x0 = 15.2;
  const x1 = 21.85;
  const z0 = 16.2;
  const z1 = 24.6;
  const y0 = -1;
  const y1 = 11.2;
  const tZ0 = 19.0, tZ1 = 24.0, tTop = 4.4;
  const cx = (x0 + x1) / 2, tc = (tZ0 + tZ1) / 2;

  // 通道北侧墙垛（原 z[16.2,19]，带壁灯那面）已按要求整片拆除：
  // 连同压在它上方的那截楼身一起清掉，洞口北侧彻底敞开，接到警家广场条。
  box(x1 - x0, y1 - y0, z1 - tZ1, kit.ochre, cx, (y0 + y1) / 2, (tZ1 + z1) / 2);      // 通道以南窄条
  box(x1 - x0, y1 - tTop, tZ1 - tZ0, kit.ochre, cx, (tTop + y1) / 2, tc);             // 跨在通道上的楼身
  box(x1 - x0 + 0.16, 0.28, tZ1 - tZ0 + 0.12, kit.mass, cx, y1 + 0.1, tc);            // 檐口只留在通道上方

  // 碰撞：只剩南侧窄条与通道上方顶棚，北侧已放开
  solid(x0, x1, tZ1, z1);
  solid(x0, x1, tZ0, tZ1, tTop, Infinity);

  volume(x0, x1, tTop - 0.22, tTop, tZ0, tZ1, kit.stone);        // 通道顶棚
  volume(x0, x1, y0, y0 + 0.06, tZ0, tZ1, kit.cobble);           // 通道地面石板
}

function stairCheeks(ctx) {
  const { kit, box, platform, solid } = ctx;
  const y0 = A_SMALL_Y;
  box(0.72, 1.55, 6.8, kit.weathered, 25.72, y0 + 1.72, 27.7);
  box(0.88, 0.2, 6.9, kit.weathered, 25.72, y0 + 2.55, 27.65);
  // 东侧挡墙：必须整条高度挡人。原来只登记 y[2.55,4.10] 的悬空段，
  // 薄墙（0.72 m）比人物直径还窄，跳上墙顶或从墙下走过都会落进墙身里，
  // 四个方向的重叠判定全都成立 → 卡死在台阶上动不了。
  solid(25.36, 26.08, 24.3, 31.1);

  platform(21.85, 22.28, 16.0, 24.2, A_PLAT_Y + 1.05, A_PLAT_Y);
  box(0.28, 1.05, 8.2, kit.ochre, 22.05, A_PLAT_Y + 0.52, 20.1);

  box(0.22, 0.95, 2.15, kit.weathered, 25.92, A_PLAT_Y + 0.48, 23.15);
  platform(25.78, 26.12, 22.2, 24.2, A_PLAT_Y + 0.95, A_PLAT_Y);
}

function lowerTunnelsArcade(ctx) {
  const { kit, box, volume, solid, group, archPane, darkOpening } = ctx;
  const y0 = A_SMALL_Y;
  const face = 27.82;
  volume(5.0, 9.6, y0, y0 + 7.2, 24.2, 27.8, kit.weathered);
  solid(5.0, 9.6, 24.2, 27.8, y0, y0 + 7.2);
  box(4.8, 0.28, 3.8, kit.weathered, 7.3, y0 + 7.34, 26.0);
  box(5.0, 0.16, 0.55, kit.mass, 7.3, y0 + 7.58, 27.7);

  for (let x = 5.4; x < 9.4; x += 0.95) {
    box(0.42, 0.55, 0.42, kit.weathered, x, y0 + 7.85, 27.55);
  }

  const bays = [6.15, 7.35, 8.55];
  for (const bx of bays) {
    const rec = archPane(1.05, 1.7, kit.recess);
    rec.position.set(bx, y0 + 4.35, face);
    group.add(rec);
    const gl = archPane(0.82, 1.42, kit.plaster);
    gl.position.set(bx, y0 + 4.42, face + 0.04);
    group.add(gl);
    box(1.15, 0.1, 0.22, kit.mass, bx, y0 + 6.15, face + 0.06);
  }

  darkOpening(7.3, 26.1, 2.6, 2.2, 2.4, y0);
  const door = archPane(2.4, 2.45, kit.recess);
  door.position.set(7.3, y0, face);
  group.add(door);
  box(2.7, 0.18, 0.35, kit.mass, 7.3, y0 + 2.55, face + 0.08);
  box(0.22, 2.5, 0.22, kit.mass, 6.05, y0 + 1.25, face + 0.1);
  box(0.22, 2.5, 0.22, kit.mass, 8.55, y0 + 1.25, face + 0.1);

  box(3.4, 0.55, 0.28, kit.weathered, 7.3, y0 + 0.28, 28.15);
  box(0.22, 0.7, 0.22, kit.weathered, 5.7, y0 + 0.35, 28.15);
  box(0.22, 0.7, 0.22, kit.weathered, 8.9, y0 + 0.35, 28.15);
}

// 石板院东楼：把原 x=22 的东墙整体西压到 SHORT_X1，院子走道收到 9 m。
// 北脸在楼梯/转角塔以南，北端落地仍通 A 小楼梯；南接到小道坡东墙。
function shortEastBlock(ctx) {
  const { kit, box, block } = ctx;
  const x0 = SHORT_X1;
  const z0 = SHORT_EAST_Z0;
  const top = 12.0;
  const y0 = A_SMALL_Y;

  block(x0, 26.0, z0, 50, top, kit.ochre);
  block(x0, 27.02, 50, 56, top, kit.ochre);
  block(x0, 27.02, 56, 62, top, kit.ochre);

  box(26.0 - x0 + 0.2, 0.3, 50 - z0 + 0.2, kit.mass, (x0 + 26.0) / 2, top + 0.15, (z0 + 50) / 2);
  box(27.02 - x0 + 0.2, 0.3, 12.2, kit.mass, (x0 + 27.02) / 2, top + 0.15, 56);

  const wx0 = x0 - 0.18;
  box(0.24, top - y0 - 1.0, 50 - z0 - 0.8, kit.plaster, wx0, (y0 + top) / 2 + 0.2, (z0 + 50) / 2);
  for (const wz of [36.0, 41.0, 46.0]) {
    for (const wy of [y0 + 3.4, y0 + 6.8]) {
      box(0.14, 1.6, 1.3, kit.recess, wx0, wy, wz);
      box(0.08, 1.4, 1.1, kit.dark, wx0 - 0.06, wy, wz);
      box(0.3, 0.14, 1.5, kit.mass, wx0 - 0.08, wy + 0.95, wz);
    }
  }
  for (const wz of [52.2, 58.4]) {
    for (const wy of [y0 + 3.4, y0 + 6.8]) {
      box(0.14, 1.6, 1.3, kit.recess, wx0, wy, wz);
      box(0.08, 1.4, 1.1, kit.dark, wx0 - 0.06, wy, wz);
      box(0.3, 0.14, 1.5, kit.mass, wx0 - 0.08, wy + 0.95, wz);
    }
  }

  const nz = z0 - 0.18;
  const ncx = (x0 + 26.0) / 2;
  box(26.0 - x0 - 0.6, top - y0 - 1.2, 0.24, kit.plaster, ncx, (y0 + top) / 2 + 0.2, nz);
  for (const wx of [16.4, 20.4, 24.2]) {
    for (const wy of [y0 + 3.4, y0 + 6.8]) {
      box(1.3, 1.6, 0.14, kit.recess, wx, wy, nz - 0.12);
      box(1.1, 1.4, 0.08, kit.dark, wx, wy, nz - 0.2);
      box(1.5, 0.14, 0.3, kit.mass, wx, wy + 0.95, nz - 0.14);
    }
  }
}

function shortDressing(ctx) {
  const { kit, box, group } = ctx;
  const y0 = A_SMALL_Y;

  const grate = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.7), kit.grate);
  grate.rotation.x = -Math.PI / 2;
  grate.position.set(10.2, y0 + 0.025, 40.0);
  group.add(grate);

  box(0.16, 6.8, 0.16, kit.iron, 8.2, y0 + 3.4, 39.4);
  box(0.55, 0.12, 1.4, kit.iron, 8.2, y0 + 6.9, 39.4);
  addWire(group, new THREE.Vector3(8.2, y0 + 6.75, 39.4), new THREE.Vector3(17.1, y0 + 8.6, 27.6), 1.1);
  addWire(group, new THREE.Vector3(8.2, y0 + 6.55, 39.4), new THREE.Vector3(22.2, A_PLAT_Y + 5.4, 20.5), 1.4);
}

function addWire(group, p0, p1, sag) {
  const curve = new THREE.QuadraticBezierCurve3(
    p0,
    new THREE.Vector3((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 - sag, (p0.z + p1.z) / 2),
    p1,
  );
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 10, 0.022, 4, false),
    new THREE.MeshStandardMaterial({ color: 0x2a2824, roughness: 0.8 }),
  );
  group.add(mesh);
}
