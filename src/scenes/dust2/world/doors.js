// 大门构件：中门 / B 门为金属半开；A 门是南北双门木门半开、中间加长通道的门楼
// （南扇开进通道，北扇朝门外空地）；其余洞口为石拱门套。
import { ADOOR_N_Z, ADOOR_S_Z, B2_Y, B_Y, LONG_Y, GARDEN_Y, MID_N_Y, NS_INSERT, VOID_Y } from '../layout.js';

const DOOR_H = 4.3;

function halfClosedDoor(ctx, axis, fixed, a0, a1, into, sill = 0, mat, opts = {}) {
  const { kit, box, solid } = ctx;
  const leafMat = mat || kit.metalDoor;
  const th = 0.3;
  if (!opts.skipFrame) {
    if (axis === 'x') {
      box(0.7, DOOR_H + 0.9, 0.9, kit.mass, a0 - 0.37, sill + (DOOR_H + 0.9) / 2, fixed);
      box(0.7, DOOR_H + 0.9, 0.9, kit.mass, a1 + 0.37, sill + (DOOR_H + 0.9) / 2, fixed);
      box(a1 - a0 + 1.4, 0.6, 0.9, kit.mass, (a0 + a1) / 2, sill + DOOR_H + 0.8, fixed);
    } else {
      box(0.9, DOOR_H + 0.9, 0.7, kit.mass, fixed, sill + (DOOR_H + 0.9) / 2, a0 - 0.37);
      box(0.9, DOOR_H + 0.9, 0.7, kit.mass, fixed, sill + (DOOR_H + 0.9) / 2, a1 + 0.37);
      box(0.9, 0.6, a1 - a0 + 1.4, kit.mass, fixed, sill + DOOR_H + 0.8, (a0 + a1) / 2);
    }
  }
  const mid = (a0 + a1) / 2;
  if (axis === 'x') {
    box(a1 - mid, DOOR_H, th, leafMat, (mid + a1) / 2, sill + DOOR_H / 2, fixed);
    solid(mid, a1, fixed - th / 2, fixed + th / 2);
  } else {
    box(th, DOOR_H, a1 - mid, leafMat, fixed, sill + DOOR_H / 2, (mid + a1) / 2);
    solid(fixed - th / 2, fixed + th / 2, mid, a1);
  }
  const leafW = (mid - a0) - (opts.leafGap ?? 0.5);
  const ang = opts.ang ?? 0.52;
  if (axis === 'x') {
    const cx = a0 + Math.cos(ang) * leafW / 2;
    const cz = fixed + into * Math.sin(ang) * leafW / 2;
    const leaf = box(leafW, DOOR_H, th, leafMat, cx, sill + DOOR_H / 2, cz);
    leaf.rotation.y = -into * ang;
    const ex = a0 + Math.cos(ang) * leafW;
    const ez = fixed + into * Math.sin(ang) * leafW;
    if (opts.preciseLeaf) solidLeaf(solid, a0, fixed, ex, ez);
    else solid(Math.min(a0, ex), Math.max(a0, ex), Math.min(fixed, ez), Math.max(fixed, ez));
  } else {
    const cx = fixed + into * Math.sin(ang) * leafW / 2;
    const cz = a0 + Math.cos(ang) * leafW / 2;
    const leaf = box(th, DOOR_H, leafW, leafMat, cx, sill + DOOR_H / 2, cz);
    leaf.rotation.y = into * ang;
    const ex = fixed + into * Math.sin(ang) * leafW;
    const ez = a0 + Math.cos(ang) * leafW;
    if (opts.preciseLeaf) solidLeaf(solid, fixed, a0, ex, ez);
    else solid(Math.min(fixed, ex), Math.max(fixed, ex), Math.min(a0, ez), Math.max(a0, ez));
  }
}

// 旋转门扇按叶身分段登记 AABB，避免整块外包盒把门口缝堵死。
function solidLeaf(solid, ax, az, bx, bz, half = 0.15) {
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const n = Math.max(3, Math.ceil(len / 0.5));
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const x0 = ax + dx * t0, z0 = az + dz * t0;
    const x1 = ax + dx * t1, z1 = az + dz * t1;
    solid(Math.min(x0, x1) - half, Math.max(x0, x1) + half, Math.min(z0, z1) - half, Math.max(z0, z1) + half);
  }
}

// A 门楼：南北两座马蹄券木门，中间通道。南脸朝空地，北脸朝门厅 cobble 小院，出北门向东进 A 大。
function longDoorsBuilding(ctx) {
  const { kit, box, volume, solid } = ctx;
  const x0 = 26.05, x1 = 33.9;
  const zS0 = ADOOR_S_Z - 0.48, zS1 = ADOOR_S_Z + 0.38;   // 南墙
  const zN0 = ADOOR_N_Z - 0.58, zN1 = ADOOR_N_Z + 0.22;   // 北墙
  const doorX0 = 27.2, doorX1 = 32.8;
  const y0 = LONG_Y;
  const wallTop = y0 + 8.55;
  const lintel = y0 + DOOR_H + 0.08;
  const cx = (doorX0 + doorX1) / 2;

  function wallWithDoor(za, zb) {
    volume(x0, doorX0, VOID_Y, wallTop, za, zb, kit.sand);
    solid(x0, doorX0, za, zb);
    volume(doorX1, x1, VOID_Y, wallTop, za, zb, kit.sand);
    solid(doorX1, x1, za, zb);
    volume(doorX0, doorX1, lintel, wallTop, za, zb, kit.sand);
    solid(doorX0, doorX1, za, zb, lintel, Infinity);
  }
  wallWithDoor(zS0, zS1);
  wallWithDoor(zN0, zN1);

  // 东墙把通道封死，必须过两道门；西墙是 A 小东楼
  volume(33.22, x1, VOID_Y, wallTop, zN0, zS1, kit.sand);
  solid(33.22, x1, zN0, zS1);

  // 顶棚以上挡人（通道里能走，跳不过 5.1）；可见顶板走 CEILS
  solid(x0, x1, zN0, zS1, y0 + 5.12, Infinity);
  box(x1 - x0 + 0.35, 0.28, zS1 - zN0 + 0.4, kit.mass, (x0 + x1) / 2, wallTop + 0.14, (zN0 + zS1) / 2);

  // 南脸 / 北脸马蹄券 + 几何纹 alfiz
  placeDoorAlfiz(ctx, cx, zS1, y0, 0);
  placeDoorAlfiz(ctx, cx, zN0, y0, Math.PI);

  // 南脸城垛压顶（对照空地外立面）
  for (let x = x0 + 0.45; x < x1 - 0.2; x += 1.15) {
    box(0.7, 0.55, 0.42, kit.sand, x, wallTop + 0.42, zS1 + 0.08);
  }
  // 南脸上段几何饰板
  box(6.4, 1.55, 0.12, kit.archLattice, cx, y0 + 6.55, zS1 + 0.1);

  // 通道内木梁（通道加长后沿南北多排）
  for (let z = zN1 + 1.4; z < zS0 - 0.4; z += 2.35) {
    box(7.4, 0.16, 0.22, kit.beam, (x0 + x1) / 2, y0 + 5.0, z);
    box(0.16, 0.7, 0.16, kit.beam, 27.0, y0 + 4.7, z);
    box(0.16, 0.7, 0.16, kit.beam, 33.0, y0 + 4.7, z);
  }

  // 西墙内衬：贴着 A 小东楼东脸，通道里看起来仍是门楼砂岩
  volume(x0, x0 + 0.22, VOID_Y, wallTop, zN0, zS1, kit.sand);

  // 两门半开木门：南扇向北开进通道，北扇向北开向门外空地；开角同中门
  const doorOpts = { skipFrame: true, ang: 0.52, preciseLeaf: true, leafGap: 0.9 };
  halfClosedDoor(ctx, 'x', ADOOR_S_Z + 0.05, doorX0, doorX1, -1, y0, kit.door, doorOpts);
  halfClosedDoor(ctx, 'x', ADOOR_N_Z + 0.02, doorX0, doorX1, -1, y0, kit.door, doorOpts);
}

function placeDoorAlfiz(ctx, cx, zFace, y0, rotY) {
  const { kit, box, horseshoeSpandrel } = ctx;
  const frameW = 7.15, frameH = 6.15;
  const holeW = 5.55, holeH = 5.05;
  const depth = 0.2;
  const mesh = horseshoeSpandrel(frameW, frameH, holeW, holeH, depth, kit.archLattice);
  mesh.position.set(cx, y0, zFace);
  mesh.rotation.y = rotY;
  const outward = rotY === 0 ? 1 : -1;
  const z = zFace + outward * (depth + 0.06);
  box(frameW + 0.28, 0.16, 0.22, kit.mass, cx, y0 + 0.08, z);
  box(0.16, frameH, 0.22, kit.mass, cx - frameW / 2, y0 + frameH / 2, z);
  box(0.16, frameH, 0.22, kit.mass, cx + frameW / 2, y0 + frameH / 2, z);
  box(frameW + 0.28, 0.18, 0.26, kit.mass, cx, y0 + frameH + 0.05, z);
}

export function buildDoors(ctx) {
  const { kit, archGate, box } = ctx;
  halfClosedDoor(ctx, 'x', 26, -4, 4, 1, MID_N_Y, kit.metalDoor);
  longDoorsBuilding(ctx);
  halfClosedDoor(ctx, 'z', -9, 12, 20, 1, B_Y, kit.metalDoor);
  box(0.4, 2.2, 5.2, kit.mass, -9.1, B_Y + 3.2, 8.5);
  archGate(-30, 24, 5.7, 4.6, 0.7, 'z', kit.caveWall, B2_Y);
  archGate(-31, 56 + NS_INSERT, 8, 4.4, 0.7, 'z', kit.caveWall, GARDEN_Y);
}
