// B 区：反应罐、毒桶、贴墙管道、消毒门框、观察窗。罐顶可站，其余只是视觉。
import * as THREE from 'three';
import { MARKS, ZONES, B_Y, FLOOR_Y, SLAB } from '../layout.js';
import { edgeWalls, largestGap } from './helpers.js';

function zoneByName(name) {
  for (const z of ZONES) if (z.name === name) return z;
  return null;
}

function edgeToward(room, target) {
  const dx = (target.x0 + target.x1) / 2 - (room.x0 + room.x1) / 2;
  const dz = (target.z0 + target.z1) / 2 - (room.z0 + room.z1) / 2;
  if (Math.abs(dx) >= Math.abs(dz)) return dx >= 0 ? 'east' : 'west';
  return dz >= 0 ? 'south' : 'north';
}

function addPipe(ctx, along, a0, a1, y, fixed, radius = 0.1) {
  const len = a1 - a0;
  if (len < 0.45) return;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), ctx.kit.metal);
  if (along === 'x') {
    mesh.rotation.z = Math.PI / 2;
    mesh.position.set((a0 + a1) / 2, y, fixed);
  } else {
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(fixed, y, (a0 + a1) / 2);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  ctx.group.add(mesh);
}

function pipeWithGap(ctx, along, a0, a1, y, fixed) {
  const mid = (a0 + a1) / 2;
  const gap = 0.85;
  addPipe(ctx, along, a0, mid - gap, y, fixed);
  addPipe(ctx, along, mid + gap, a1, y, fixed);
}

function buildReactor(ctx) {
  const { kit, group, platform, box } = ctx;
  const c = MARKS.bCanister;
  const r = 1.05;
  const h = 1.2;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), kit.metal);
  body.position.set(c.x, B_Y + h / 2, c.z);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.12, 18), kit.hazard);
  band.position.set(c.x, B_Y + h * 0.55, c.z);
  band.castShadow = true;
  group.add(band);
  platform(c.x - r, c.x + r, c.z - r, c.z + r, B_Y + h, B_Y);

  const barrels = [
    [c.x - 1.7, c.z - 1.05],
    [c.x + 1.75, c.z - 0.85],
    [c.x + 1.5, c.z + 0.85],
  ];
  for (const [x, z] of barrels) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.72, 12), kit.toxic);
    drum.position.set(x, B_Y + 0.36, z);
    drum.castShadow = true;
    drum.receiveShadow = true;
    group.add(drum);
  }

  const grate = box(1.8, 0.016, 1.3, kit.grate, c.x - 2.3, B_Y + 0.025, c.z + 0.4);
  if (grate) grate.castShadow = false;
}

function buildPipes(ctx) {
  const room = zoneByName('B 包点');
  if (!room) return;
  const inset = 0.42;
  const y = B_Y + 0.16;
  const x0 = room.x0 + inset;
  const x1 = room.x1 - inset;
  const z0 = room.z0 + inset;
  const z1 = room.z1 - inset;
  pipeWithGap(ctx, 'x', x0, x1, y, z0);
  pipeWithGap(ctx, 'x', x0, x1, y, z1);
  pipeWithGap(ctx, 'z', z0, z1, y, x0);
  pipeWithGap(ctx, 'z', z0, z1, y, x1);
  const hang = FLOOR_Y - SLAB - 0.42;
  addPipe(ctx, 'x', x0 + 0.4, x1 - 0.4, hang, (z0 + z1) / 2 - 0.8, 0.16);
  addPipe(ctx, 'x', x0 + 0.4, x1 - 0.4, hang - 0.38, (z0 + z1) / 2 + 0.6, 0.12);
}

function frameOpening(ctx, edge, pos, a, b, height) {
  const { box, volume, kit } = ctx;
  const jamb = 0.16;
  const y0 = B_Y;
  if (edge === 'east' || edge === 'west') {
    box(jamb, height, jamb, kit.metal, pos, y0 + height / 2, a);
    box(jamb, height, jamb, kit.metal, pos, y0 + height / 2, b);
    volume(pos - jamb / 2, pos + jamb / 2, y0 + height, y0 + height + 0.14, a, b, kit.trim);
  } else {
    box(jamb, height, jamb, kit.metal, a, y0 + height / 2, pos);
    box(jamb, height, jamb, kit.metal, b, y0 + height / 2, pos);
    volume(a, b, y0 + height, y0 + height + 0.14, pos - jamb / 2, pos + jamb / 2, kit.trim);
  }
}

function buildDecon(ctx, target) {
  const room = zoneByName('消毒');
  if (!room || !target) return;
  const edge = edgeToward(room, target);
  const info = edgeWalls(room, edge, B_Y);
  const gap = largestGap(info, 1.1);
  let a = gap ? gap.from : info.from + (info.to - info.from) / 2 - 0.8;
  let b = gap ? gap.to : info.from + (info.to - info.from) / 2 + 0.8;
  if (b - a > 3) {
    const mid = (a + b) / 2;
    a = mid - 0.85;
    b = mid + 0.85;
  }
  const pos = edge === 'west' ? room.x0 : edge === 'east' ? room.x1 : edge === 'north' ? room.z0 : room.z1;
  frameOpening(ctx, edge, pos, a, b, 2.35);
}

function buildWindow(ctx, target) {
  const room = zoneByName('观察室');
  if (!room || !target) return;
  const edge = edgeToward(room, target);
  const info = edgeWalls(room, edge, B_Y);
  let span = null;
  for (const seg of info.covered) {
    if (!span || seg[1] - seg[0] > span[1] - span[0]) span = seg;
  }
  if (!span) {
    const mid = (info.from + info.to) / 2;
    span = [mid - 1.4, mid + 1.4];
  }
  const a = span[0] + 0.2;
  const b = span[1] - 0.2;
  if (b - a < 0.8) return;
  const width = Math.min(b - a, 4.6);
  const mid = (a + b) / 2;
  const s0 = mid - width / 2;
  const s1 = mid + width / 2;
  const y0 = B_Y + 1.2;
  const y1 = B_Y + 3.2;
  const sign = edge === 'west' || edge === 'north' ? -1 : 1;
  const pos = edge === 'west' ? room.x0 : edge === 'east' ? room.x1 : edge === 'north' ? room.z0 : room.z1;
  // 贴在朝向 B 的一侧，略离开墙面，避免和墙共面。不登记 solid。
  const face = pos + sign * 0.36;
  const glassMat = ctx.kit.glass.clone();
  glassMat.polygonOffset = true;
  glassMat.polygonOffsetFactor = -2;
  glassMat.polygonOffsetUnits = -2;
  let glass;
  if (edge === 'east' || edge === 'west') {
    glass = ctx.volume(face, face + sign * 0.05, y0, y1, s0, s1, glassMat);
  } else {
    glass = ctx.volume(s0, s1, y0, y1, face, face + sign * 0.05, glassMat);
  }
  if (glass) {
    glass.castShadow = false;
    glass.renderOrder = 2;
  }
}

function fixture(ctx, color, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, roughness: 0.45 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  ctx.group.add(mesh);
}

function buildLights(ctx) {
  const { group } = ctx;
  const can = MARKS.bCanister;
  const reactor = new THREE.PointLight(0xb6ffc2, 28, 18, 1.8);
  reactor.castShadow = false;
  reactor.position.set(can.x, B_Y + 3.5, can.z);
  group.add(reactor);
  fixture(ctx, 0xb6ffc2, can.x, B_Y + 3.5, can.z);

  const hall = zoneByName('地道') || zoneByName('消毒');
  const hx = hall ? (hall.x0 + hall.x1) / 2 : can.x + 6;
  const hz = hall ? (hall.z0 + hall.z1) / 2 : can.z;
  const warm = new THREE.PointLight(0xffc392, 20, 16, 1.8);
  warm.castShadow = false;
  warm.position.set(hx, B_Y + 2.7, hz);
  group.add(warm);
  fixture(ctx, 0xffc392, hx, B_Y + 2.7, hz);
}

export function buildBSite(ctx) {
  const site = zoneByName('B 包点');
  buildReactor(ctx);
  buildPipes(ctx);
  buildDecon(ctx, site);
  buildWindow(ctx, site);
  buildLights(ctx);
}
