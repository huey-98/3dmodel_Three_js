// B 区：反应罐、毒桶、贴墙管道、消毒门框、观察窗、绿墙、黄柱、红大箱、斜坡底卷帘。
// 罐顶和大箱顶可站，大箱和立柱挡人。墙板和卷帘只是视觉。
import * as THREE from 'three';
import { MARKS, ZONES, RAMPS, WEST_RAMP, B_Y, FLOOR_Y, SLAB } from '../layout.js';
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
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), kit.metal);
  body.position.set(c.x, B_Y + h / 2, c.z);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.12, 12), kit.safetyYellow);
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
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.72, 8), kit.toxic);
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

// 观察室西墙窗洞 z 跨度；门 z[16.2,19.2] 不放玻璃。
const OBS_WINDOW_Z0 = 9.2;
const OBS_WINDOW_Z1 = 11.6;

function buildWindow(ctx, target) {
  const room = zoneByName('玻璃房');
  if (!room || !target) return;
  const edge = edgeToward(room, target);
  const s0 = OBS_WINDOW_Z0;
  const s1 = OBS_WINDOW_Z1;
  const y0 = -4.6 + 1.15;
  const y1 = -4.6 + 2.35;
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
    new THREE.SphereGeometry(0.14, 6, 5),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, roughness: 0.45 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  ctx.group.add(mesh);
}

function subtractSpans(a, b, skips) {
  let parts = [[a, b]];
  for (const [c, d] of skips) {
    const next = [];
    for (const [s0, s1] of parts) {
      if (d <= s0 || c >= s1) {
        next.push([s0, s1]);
        continue;
      }
      if (c > s0 + 0.04) next.push([s0, c]);
      if (d < s1 - 0.04) next.push([d, s1]);
    }
    parts = next;
  }
  return parts;
}

function windowSpan(target) {
  const room = zoneByName('玻璃房');
  if (!room || !target) return null;
  return [OBS_WINDOW_Z0, OBS_WINDOW_Z1];
}

function buildGreenWalls(ctx, site) {
  const { volume, kit } = ctx;
  const y0 = B_Y + 0.06;
  const y1 = B_Y + 2.75;
  const t = 0.07;
  const glass = windowSpan(site);
  const skips = glass ? [[glass[0] - 0.05, glass[1] + 0.05]] : [];
  const faces = [
    ['west', site.x0 + 0.62, site.x0 + 0.62 + t, 'x'],
    ['east', site.x1 - 0.02 - t, site.x1 - 0.02, 'x'],
    ['north', site.z0 + 0.62, site.z0 + 0.62 + t, 'z'],
    ['south', site.z1 - 0.02 - t, site.z1 - 0.02, 'z'],
  ];
  for (const [edge, a, b, axis] of faces) {
    const info = edgeWalls(site, edge, B_Y);
    for (const seg of info.covered) {
      const pieces = subtractSpans(seg[0] + 0.12, seg[1] - 0.12, edge === 'east' ? skips : []);
      for (const [s0, s1] of pieces) {
        if (s1 - s0 < 0.45) continue;
        if (axis === 'x') volume(a, b, y0, y1, s0, s1, kit.greenWall);
        else volume(s0, s1, y0, y1, a, b, kit.greenWall);
      }
    }
  }
  if (glass) {
    volume(site.x1 - 0.02 - t, site.x1 - 0.02, B_Y + 0.06, B_Y + 1.02, glass[0] + 0.15, glass[1] - 0.15, kit.greenWall);
  }
}

function buildColumns(ctx, site) {
  const { box, solid, kit } = ctx;
  const s = 0.32;
  const h = 2.85;
  const posts = [
    [site.x0 + 1.4, site.z0 + 1.4],
    [site.x1 - 1.4, site.z0 + 1.4],
    [site.x1 - 1.4, site.z1 - 1.8],
    [site.x0 + 4.2, site.z1 - 1.8],
  ];
  for (const [x, z] of posts) {
    box(s, h, s, kit.columnYellow, x, B_Y + h / 2, z);
    solid(x - s / 2, x + s / 2, z - s / 2, z + s / 2, B_Y, B_Y + h);
  }
}

function buildBigBox(ctx, site) {
  const { box, platform, solid, kit } = ctx;
  const w = 2.6;
  const h = 2.2;
  const d = 2.4;
  const x = site.x0 + 2.6;
  const z = site.z0 + 3.4;
  box(w, h, d, kit.redBox, x, B_Y + h / 2, z);
  const face = box(0.04, 1.35, 1.45, kit.dark, x + w / 2 + 0.03, B_Y + 1.15, z);
  if (face) face.castShadow = false;
  platform(x - w / 2, x + w / 2, z - d / 2, z + d / 2, B_Y + h, B_Y);
  solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, B_Y, B_Y + h);
}

function buildBWalkways(ctx, site) {
  // B 北看南：东西两侧各有一条高位检修走道，走道面与分段坡中平台同高。
  // 只画静态视觉，不登记 platform/solid；通行数据由 layout 维护。
  const { box, volume, kit } = ctx;
  const y = -4.6;
  const deck = 0.18;
  const railY = y + 0.62;
  const railH = 0.08;
  const railW = 0.08;
  const inset = 0.16;
  for (const side of ['west', 'east']) {
    const x0 = side === 'west' ? site.x0 + 0.12 : site.x1 - 2.15;
    const x1 = side === 'west' ? site.x0 + 2.15 : site.x1 - 0.12;
    volume(x0, x1, y - deck, y, site.z0 + 0.12, site.z1 - 0.12, kit.grate);
    // Yellow guard rails along both long edges, segmented posts and top rails.
    for (const x of [x0 + inset, x1 - inset]) {
      box(railW, 0.72, railW, kit.safetyYellow, x, y + 0.36, site.z0 + 0.32);
      box(railW, 0.72, railW, kit.safetyYellow, x, y + 0.36, site.z1 - 0.32);
      for (let z = site.z0 + 0.5; z <= site.z1 - 0.5; z += 2.4) {
        box(railW, 0.68, railW, kit.safetyYellow, x, y + 0.34, z);
      }
      box(railW, railH, site.z1 - site.z0 - 0.54, kit.safetyYellow, x, railY, (site.z0 + site.z1) / 2);
    }
    // End rails keep the raised catwalk visually legible from the north entrance.
    for (const z of [site.z0 + 0.32, site.z1 - 0.32]) {
      box(x1 - x0 - 0.3, railH, railW, kit.safetyYellow, (x0 + x1) / 2, railY, z);
    }
  }
}

function buildBaseDoors(ctx, site) {
  // West single service door; east double blast door. Frames are visual only.
  const single = [14.5, 16.3];
  const double = [17.1, 20.3];
  frameOpening(ctx, 'west', site.x0, single[0], single[1], 2.35);
  frameOpening(ctx, 'east', site.x1, double[0], double[1], 2.55);
  const leaf = ctx.kit.metal;
  const center = (double[0] + double[1]) / 2;
  const seam = ctx.box(0.08, 2.38, 0.06, ctx.kit.safetyYellow, site.x1 - 0.08, B_Y + 1.19, center);
  if (seam) seam.castShadow = false;
  // Yellow threshold bars signal the two leaves without filling the opening.
  for (const z of [double[0] + 0.08, double[1] - 0.08]) {
    ctx.box(0.05, 2.18, 0.05, leaf, site.x1 - 0.1, B_Y + 1.09, z);
  }
}

function buildRampShutter(ctx) {
  const { kit, box, group } = ctx;
  const ramp = RAMPS.filter((r) => r.kind === 'hazard').sort((a, b) => b.z1 - a.z1)[0] || RAMPS[0];
  if (!ramp) return;
  // 卷帘位于第二段坡的南端上方，保留通行宽度且不登记碰撞。
  const z = ramp.z1 + 0.18;
  const x0 = ramp.x0 + 0.35;
  const x1 = ramp.x1 - 0.35;
  if (x1 - x0 < 2) return;
  const doorH = 2.7;
  const rollY = B_Y + doorH;
  box(0.08, doorH, 0.08, kit.metal, x0, B_Y + doorH / 2, z);
  box(0.08, doorH, 0.08, kit.metal, x1, B_Y + doorH / 2, z);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, x1 - x0, 10), kit.metal);
  roll.rotation.z = Math.PI / 2;
  roll.position.set((x0 + x1) / 2, rollY, z);
  roll.castShadow = true;
  roll.receiveShadow = true;
  group.add(roll);
  box(x1 - x0 - 0.12, 0.3, 0.04, kit.safetyYellow, (x0 + x1) / 2, rollY - 0.22, z);
}

function buildRampRails(ctx) {
  const { box, solid, kit } = ctx;
  // 铁板西门外，缓坡东缘临空。栏杆沿坡面升降，在北端汇合平台前结束。
  const west = WEST_RAMP;
  const span = west.z1 - west.z0;
  const rise = west.from - west.to;
  const x = west.x1 - 0.08;
  solid(x - 0.05, x + 0.05, west.z0, west.z1, west.to, west.from + 2.05);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    box(0.08, 1.05, 0.08, kit.safetyYellow, x, west.to + rise * t + 0.525, west.z0 + span * t);
  }
  for (const h of [0.5, 1.02]) {
    const rail = box(0.08, 0.08, Math.hypot(span, rise), kit.safetyYellow,
      x, west.to + rise / 2 + h, west.z0 + span / 2);
    rail.rotation.x = -Math.atan2(rise, span);
  }
  const ramps = RAMPS.filter((r) => r.kind === 'hazard').sort((a, b) => a.z0 - b.z0);
  for (const ramp of ramps) {
    const length = ramp.z1 - ramp.z0;
    if (length < 2) continue;
    const slope = Math.atan2(ramp.from - ramp.to, length);
    const xEdges = [ramp.x0 + 0.12, ramp.x1 - 0.12];
    const postStep = 2.6;
    for (const x of xEdges) {
      for (let z = ramp.z0 + 0.25; z < ramp.z1; z += postStep) {
        const t = (z - ramp.z0) / length;
        const surfaceY = ramp.from + (ramp.to - ramp.from) * t;
        box(0.08, 0.86, 0.08, kit.safetyYellow, x, surfaceY + 0.43, z);
      }
      const t = 0.5;
      const surfaceY = ramp.from + (ramp.to - ramp.from) * t;
      const rail = box(0.08, 0.08, length, kit.safetyYellow, x, surfaceY + 0.82, (ramp.z0 + ramp.z1) / 2);
      if (rail) rail.rotation.x = slope;
    }
  }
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
  if (site) {
    buildGreenWalls(ctx, site);
    buildBWalkways(ctx, site);
    buildColumns(ctx, site);
    buildBigBox(ctx, site);
    buildBaseDoors(ctx, site);
  }
  buildRampRails(ctx);
  buildRampShutter(ctx);
  buildLights(ctx);
}
