// 警家高台。西梯与东门对齐，南坡接车库以东的车道。
import * as THREE from 'three';
import { CT_Y, CT_STAIR, CT_RAMP } from '../layout.js';

function buildFence({ kit, box, volume, solid, group }) {
  const west = 32.6, east = CT_RAMP.x1, north = 12.5;
  const cap = CT_Y + 1.48;
  volume(west, east, 0, cap, north - 0.32, north, kit.hallTile);
  volume(west, east, cap, cap + 0.08, north - 0.35, north + 0.04, kit.trim);
  solid(west, east, north - 0.32, north, 0, cap + 2);
  const wire = new THREE.Mesh(new THREE.PlaneGeometry(east - west, 2), kit.fence);
  wire.position.set((west + east) / 2, cap + 1, north - 0.14);
  group.add(wire);
  for (let i = 0; i <= 6; i++) {
    const x = west + i * (east - west) / 6;
    box(0.084, 2.06, 0.084, kit.metal, x, cap + 1.03, north - 0.14);
    box(0.16, 0.16, 0.16, kit.beam, x, cap + 0.12, north - 0.14);
  }
  box(east - west, 0.08, 0.08, kit.metal, wire.position.x, cap + 2, north - 0.14);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.64), kit.voltage);
  sign.position.set(42.3, CT_Y + 1.02, north + 0.012);
  group.add(sign);
}

// 坡道和平台沿边都用双横杆。按两端高度生成斜杆和对应的分段碰撞。
function railing({ kit, box, solid }, x, z, dx, dz, startY, endY = startY) {
  const run = Math.hypot(dx, dz);
  const rise = endY - startY;
  const n = Math.ceil(run / 1.55);
  for (const h of [0.48, 0.98]) {
    const length = Math.hypot(run, rise);
    const bar = box(dx ? length : 0.05, 0.05, dz ? length : 0.05, kit.metal,
      x + dx / 2, startY + rise / 2 + h, z + dz / 2);
    if (dx) bar.rotation.z = Math.atan2(rise, run);
    else bar.rotation.x = -Math.atan2(rise, run);
  }
  for (let i = 0; i <= n; i++) {
    const px = x + dx * i / n, pz = z + dz * i / n, y = startY + rise * i / n;
    box(0.055, 1.04, 0.055, kit.metal, px, y + 0.49, pz);
    box(0.135, 0.07, 0.135, kit.beam, px, y + 0.035, pz);
    if (i < n) solid(px - 0.04, px + dx / n + 0.04, pz - 0.04, pz + dz / n + 0.04,
      0, Math.max(y, y + rise / n) + 1);
  }
}

export function buildCtYard(ctx) {
  const { kit, volume, box } = ctx;
  const { x0, x1, z0, z1 } = CT_STAIR;
  const { x1: east, z0: south, z1: foot } = CT_RAMP;
  buildFence(ctx);
  for (const [a, b] of [[12.5, z0], [z1, south]]) {
    volume(x1, x1 + 0.21, CT_Y, CT_Y + 0.12, a, b, kit.beam);
    railing(ctx, x1 + 0.1, a, 0, b - a, CT_Y + 0.12);
    volume(x1 + 0.45, x1 + 0.55, CT_Y, CT_Y + 0.012, a, b, kit.linePaint);
  }
  for (const z of [z0, z1]) railing(ctx, x0, z, x1 - x0, 0, 0, CT_Y);
  railing(ctx, east, 12.5, 0, south - 12.5, CT_Y);
  for (const x of [x1, east]) railing(ctx, x, south, 0, foot - south, CT_Y, 0);

  // 黄线留出梯口，南侧斜线标出禁止停车区。
  const paint = CT_Y + 0.008;
  box(east - x1 - 0.5, 0.012, 0.1, kit.linePaint, (x1 + east + 0.5) / 2, paint, 13.16);
  box(5.1, 0.012, 0.1, kit.linePaint, x1 + 3.05, paint, 18.35);
  for (let i = 0; i < 6; i++) {
    box(0.11, 0.012, 1.55, kit.linePaint, x1 + 1.08 + i * 0.79, paint, 18.96).rotation.y = Math.PI / 4;
  }
}
