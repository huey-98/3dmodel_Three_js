// 室内道具和铁板红廊装饰。门洞和墙体碰撞由 layout.js 统一登记。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import { ZONES, FLOOR_Y, RAMP_DOORS, RAMP_DOOR_HEIGHT, A_WEST } from '../layout.js';

function zoneByName(name) {
  for (const z of ZONES) if (z.name === name) return z;
  return null;
}

function buildVending(ctx) {
  const room = zoneByName('售货机');
  if (!room) return;
  const { box, platform, solid, kit } = ctx;
  if (room.z1 - room.z0 < 2.2 || room.x1 - room.x0 < 1.3) return;
  const depth = 0.64;
  const width = 0.88;
  const height = 1.9;
  const x = room.x0 + 0.78 + depth / 2;
  const z0 = room.z0 + 0.88 + width / 2;
  const z1 = z0 + width + 0.16;
  if (z1 + width / 2 > room.z1 - 0.3) return;
  box(depth, height, width, kit.panel, x, FLOOR_Y + height / 2, z0);
  const blue = new THREE.MeshStandardMaterial({ color: 0x2f4f68, roughness: 0.55, metalness: 0.22 });
  box(depth, height, width, blue, x, FLOOR_Y + height / 2, z1);
  for (const z of [z0, z1]) {
    solid(x - depth / 2, x + depth / 2, z - width / 2, z + width / 2, FLOOR_Y, FLOOR_Y + height);
    platform(x - depth / 2, x + depth / 2, z - width / 2, z + width / 2, FLOOR_Y + height, FLOOR_Y);
  }
  const screenA = new THREE.MeshStandardMaterial({
    color: 0x101418, emissive: 0x7fd0ff, emissiveIntensity: 0.75, roughness: 0.32,
  });
  const screenB = new THREE.MeshStandardMaterial({
    color: 0x14110e, emissive: 0xffa14a, emissiveIntensity: 0.7, roughness: 0.32,
  });
  const face = x + depth / 2 + 0.02;
  const a = box(0.03, 0.62, 0.48, screenA, face, FLOOR_Y + 1.28, z0);
  const b = box(0.03, 0.62, 0.48, screenB, face, FLOOR_Y + 1.28, z1);
  if (a) a.castShadow = false;
  if (b) b.castShadow = false;
}

function buildTrophy(ctx) {
  const room = zoneByName('奖杯房');
  if (!room) return;
  const { box, solid, kit, group } = ctx;
  // 北墙门洞东侧的独立展柜，正面朝向售货机入口。
  const x = 4.05, z = 8.98, width = 3.05, depth = 0.72;
  const frame = new THREE.MeshStandardMaterial({ color: 0x43545b, metalness: 0.45, roughness: 0.4 });
  const back = new THREE.MeshStandardMaterial({ color: 0x554c40, roughness: 0.9 });
  const warm = new THREE.MeshStandardMaterial({ color: 0xffe1a1, emissive: 0xffbe67, emissiveIntensity: 1.2 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd7b45e, metalness: 0.58, roughness: 0.3 });
  box(width, 0.72, depth, frame, x, 0.36, z);
  box(width, 0.16, depth, frame, x, 2.42, z);
  box(width, 1.6, 0.08, back, x, 1.53, z - depth / 2 + 0.04);
  for (const edge of [-1, 1]) {
    box(0.09, 1.65, depth, frame, x + edge * (width / 2 - 0.045), 1.54, z);
  }
  box(width - 0.2, 0.045, 0.42, warm, x, 2.31, z);
  box(width - 0.16, 0.07, depth - 0.1, frame, x, 0.75, z);
  for (const offset of [-0.92, 0, 0.92]) {
    const cx = x + offset;
    box(0.46, 0.12, 0.4, kit.dark, cx, 0.84, z);
    box(0.23, 0.055, 0.025, warm, cx, 0.85, z + 0.21);
    function ornament(geometry, y) {
      const mesh = new THREE.Mesh(geometry, gold);
      mesh.position.set(cx, y, z);
      group.add(mesh);
      return mesh;
    }
    ornament(new THREE.CylinderGeometry(0.14, 0.18, 0.07, 16), 0.94);
    ornament(new THREE.CylinderGeometry(0.045, 0.055, 0.24, 12), 1.09);
    ornament(new THREE.CylinderGeometry(0.21, 0.075, 0.32, 16), 1.34);
    for (const side of [-1, 1]) {
      const handle = ornament(new THREE.TorusGeometry(0.105, 0.025, 8, 16), 1.35);
      handle.position.x += side * 0.2;
    }
  }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.18, 1.52), kit.glass);
  glass.position.set(x, 1.54, z + depth / 2 + 0.006);
  group.add(glass);
  solid(x - width / 2, x + width / 2, z - depth / 2, z + depth / 2, 0, 2.5);
  const lamp = new THREE.PointLight(0xffd39a, 3, 3);
  lamp.position.set(x, 2.18, z + 0.22);
  group.add(lamp);
}

function buildRedCorridor(ctx) {
  const { box, volume, kit, group } = ctx;

  const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
  const red = paint(0x96392d);
  const frame = paint(0x476478);
  const base = paint(0x333940);
  const rail = paint(0x818a8e);
  const light = new THREE.MeshStandardMaterial({ color: 0xfffdf4, emissive: 0xfff8d9 });

  // 沿墙放置分色护墙、踢脚和防撞条。门套略盖过墙的切面，避免共面闪烁。
  function strip(axis, lo, hi, wall, depth, y0, y1, mat) {
    if (axis === 'x') volume(lo, hi, y0, y1, wall - depth / 2, wall + depth / 2, mat);
    else volume(wall - depth / 2, wall + depth / 2, y0, y1, lo, hi, mat);
  }
  function panel(axis, lo, hi, wall, side) {
    strip(axis, lo, hi, wall + side * 0.012, 0.025, 0.14, 2.4, red);
    strip(axis, lo, hi, wall + side * 0.012, 0.025, 2.4, 4, kit.trim);
    strip(axis, lo, hi, wall + side * 0.025, 0.052, 0, 0.15, base);
    strip(axis, lo + 0.1, hi - 0.1, wall + side * 0.065, 0.085, 0.87, 1.04, rail);
  }
  for (const { axis, at, from, to, gap: [a, b] } of RAMP_DOORS) {
    for (const side of [-1, 1]) {
      // 西门外侧由铁板大厅的绿墙收口。
      if (axis === 'z' && at === 9.4 && side > 0) continue;
      const face = side < 0 ? at : at + 0.6;
      panel(axis, from, a - 0.12, face, side);
      panel(axis, b + 0.12, to, face, side);
    }
    strip(axis, a - 0.12, a + 0.018, at + 0.3, 0.74, 0, RAMP_DOOR_HEIGHT - 0.018, frame);
    strip(axis, b - 0.018, b + 0.12, at + 0.3, 0.74, 0, RAMP_DOOR_HEIGHT - 0.018, frame);
    strip(axis, a - 0.12, b + 0.12, at + 0.3, 0.74, RAMP_DOOR_HEIGHT - 0.018, RAMP_DOOR_HEIGHT + 0.14, frame);
    strip(axis, a - 0.12, b + 0.12, at + 0.3, 0.66, RAMP_DOOR_HEIGHT + 0.14, 4, kit.trim);
  }
  // 售货机房北墙和西墙内侧；房间收窄后北墙在 z=6.6、西墙在 x=-9.4。
  panel('x', -3, 9.4, 2.6, 1);
  panel('x', -10, -3, 6.6, 1);
  panel('z', 6.6, 14, -9.4, 1);
  // 奖杯房东墙贴在 A 厅西墙内侧；A 厅西墙西移后南段收到新墙面。
  panel('z', 8.6, 12, 6, -1);
  panel('z', 12, 14, A_WEST, -1);
  for (const [x, z] of [[-6.2, 8.4], [-6.2, 12], [0.8, 11], [-0.2, 5.2], [4, 5.2], [8, 5.2], [12, 5.2]]) {
    box(1.56, 0.08, 0.64, frame, x, 3.95, z);
    box(1.4, 0.04, 0.5, light, x, 3.89, z);
  }

  const signMap = canvasTex(256, 112, (c) => {
    c.fillStyle = '#b12421';
    c.fillRect(0, 0, 256, 112);
    c.strokeStyle = c.fillStyle = '#fff8ed';
    c.lineWidth = 5;
    c.strokeRect(4, 4, 248, 104);
    c.font = 'bold 88px sans-serif';
    c.fillText('B', 25, 87);
    c.beginPath();
    c.moveTo(115, 47); c.lineTo(183, 47); c.lineTo(183, 22);
    c.lineTo(224, 56); c.lineTo(183, 90); c.lineTo(183, 65); c.lineTo(115, 65);
    c.closePath(); c.fill();
  });
  const sign = new THREE.MeshStandardMaterial({ map: signMap });
  // 朝东看到售货机房出口，朝北看到红廊向右转的指示。
  const board = new THREE.PlaneGeometry(1.44, 0.63);
  for (const [x, z, yaw] of [[-3.04, 8.55, -Math.PI / 2], [0.8, 2.64, 0]]) {
    const marker = new THREE.Mesh(board, sign);
    marker.position.set(x, 1.77, z);
    marker.rotation.y = yaw;
    group.add(marker);
  }
}

export function buildInterior(ctx) {
  buildRedCorridor(ctx);
  buildVending(ctx);
  buildTrophy(ctx);
}
