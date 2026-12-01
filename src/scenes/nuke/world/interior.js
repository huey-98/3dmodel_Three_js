// 室内道具：两台售货机、奖杯柜、控制室 U 形台、更衣柜。都不登记碰撞。
import * as THREE from 'three';
import { ZONES, FLOOR_Y } from '../layout.js';

function zoneByName(name) {
  for (const z of ZONES) if (z.name === name) return z;
  return null;
}

function bulb(ctx, x, y, z, color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.06, 0.06),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.7, roughness: 0.4 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  ctx.group.add(mesh);
}

function buildVending(ctx) {
  const room = zoneByName('售货机');
  if (!room) return;
  const { box, kit } = ctx;
  if (room.z1 - room.z0 < 2.2 || room.x1 - room.x0 < 1.3) return;
  const depth = 0.64;
  const width = 0.88;
  const height = 1.9;
  const x = room.x0 + 0.22 + depth / 2;
  const z0 = room.z0 + 0.28 + width / 2;
  const z1 = z0 + width + 0.16;
  if (z1 + width / 2 > room.z1 - 0.3) return;
  box(depth, height, width, kit.panel, x, FLOOR_Y + height / 2, z0);
  const blue = new THREE.MeshStandardMaterial({ color: 0x2f4f68, roughness: 0.55, metalness: 0.22 });
  box(depth, height, width, blue, x, FLOOR_Y + height / 2, z1);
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
  const { box, kit, group } = ctx;
  const depth = 0.42;
  const width = Math.min(1.6, room.x1 - room.x0 - 1.2);
  const height = 1.75;
  if (width < 0.9) return;
  const z = room.z0 + 0.22 + depth / 2;
  const x = room.x0 + 0.4 + width / 2;
  box(width, height, depth, kit.panel, x, FLOOR_Y + height / 2, z);
  const glass = box(width - 0.18, height - 0.45, 0.03, kit.glass, x, FLOOR_Y + height / 2 + 0.05, z + depth / 2 + 0.02);
  if (glass) glass.castShadow = false;
  const gold = new THREE.MeshStandardMaterial({ color: 0xd7b45e, metalness: 0.65, roughness: 0.32 });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.22, 10), gold);
  cup.position.set(x, FLOOR_Y + 0.95, z);
  cup.castShadow = true;
  group.add(cup);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), gold);
  bowl.position.set(x, FLOOR_Y + 1.12, z);
  bowl.castShadow = true;
  group.add(bowl);
  box(0.16, 0.08, 0.16, kit.trim, x, FLOOR_Y + 0.78, z);
}

function buildControl(ctx) {
  const room = zoneByName('控制室');
  if (!room) return;
  const { box, kit, group } = ctx;
  const rw = room.x1 - room.x0;
  const rd = room.z1 - room.z0;
  const w = Math.min(2.8, rw - 2.2);
  const d = Math.min(2.0, rd - 2.2);
  if (w < 1.5 || d < 1.3) return;
  const cx = (room.x0 + room.x1) / 2;
  const cz = (room.z0 + room.z1) / 2;
  const h = 0.76;
  const t = 0.48;
  const y = FLOOR_Y + h / 2;
  box(w - t * 2, h, t, kit.panel, cx, y, cz - d / 2 + t / 2);
  box(t, h, d, kit.panel, cx - w / 2 + t / 2, y, cz);
  box(t, h, d, kit.panel, cx + w / 2 - t / 2, y, cz);
  const screen = new THREE.MeshStandardMaterial({
    color: 0x0c1218, emissive: 0x3ecf8e, emissiveIntensity: 0.85, roughness: 0.35,
  });
  const mz = cz - d / 2 + t + 0.05;
  const m1 = box(0.42, 0.28, 0.04, screen, cx - 0.38, FLOOR_Y + h + 0.2, mz);
  const m2 = box(0.42, 0.28, 0.04, screen, cx + 0.38, FLOOR_Y + h + 0.2, mz);
  if (m1) m1.castShadow = false;
  if (m2) m2.castShadow = false;
  const colors = [0x3ee07a, 0xffc857, 0xff5d4a, 0x4ec3ff];
  for (let i = 0; i < colors.length; i++) {
    bulb(ctx, cx - 0.45 + i * 0.3, FLOOR_Y + h + 0.08, mz + 0.04, colors[i]);
  }
  const light = new THREE.PointLight(0xd7e6ff, 8, 7, 2);
  light.castShadow = false;
  light.position.set(cx, FLOOR_Y + 1.75, cz);
  group.add(light);
}

function buildLockers(ctx) {
  const room = zoneByName('更衣室');
  if (!room) return;
  const { box, kit } = ctx;
  const depth = 0.42;
  const width = 0.48;
  const height = 1.9;
  const count = Math.max(2, Math.min(4, Math.floor((room.z1 - room.z0 - 0.9) / (width + 0.04))));
  const x = room.x1 - 0.22 - depth / 2;
  let z = room.z0 + 0.4 + width / 2;
  for (let i = 0; i < count; i++) {
    if (z + width / 2 > room.z1 - 0.25) break;
    box(depth, height, width, i % 2 ? kit.panel : kit.metal, x, FLOOR_Y + height / 2, z);
    box(0.04, 0.14, 0.04, kit.trim, x - depth / 2 - 0.02, FLOOR_Y + 1.05, z);
    z += width + 0.04;
  }
  const glass = ctx.volume(37.3, 39.3, FLOOR_Y + 1.15, FLOOR_Y + 2.45, room.z1 - 0.08, room.z1 - 0.02, kit.glass);
  if (glass) {
    glass.castShadow = false;
  }
}

export function buildInterior(ctx) {
  buildVending(ctx);
  buildTrophy(ctx);
  buildControl(ctx);
  buildLockers(ctx);
}
