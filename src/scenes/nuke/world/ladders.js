// 垂直爬梯：两根立柱加横档。碰撞不挡人，抓住体积交给 physics.ladderAt。
import { LADDERS } from '../layout.js';

export function buildLadders(ctx) {
  const { box, kit, ladders } = ctx;
  for (const lad of LADDERS) {
    const half = 0.27;
    const y0 = lad.bottom;
    const y1 = lad.top + 0.9;
    const h = y1 - y0;
    const mid = y0 + h / 2;
    const z = lad.z;
    box(0.055, h, 0.055, kit.metal, lad.x - half, mid, z);
    box(0.055, h, 0.055, kit.metal, lad.x + half, mid, z);
    box(0.07, 0.08, 0.07, kit.safetyYellow, lad.x - half, y1 - 0.04, z);
    box(0.07, 0.08, 0.07, kit.safetyYellow, lad.x + half, y1 - 0.04, z);
    for (let y = y0 + 0.28; y <= lad.top + 0.04; y += 0.28) {
      box(half * 2, 0.03, 0.04, kit.metal, lad.x, y, z);
    }
    ladders.push({
      minX: lad.x0, maxX: lad.x1,
      minZ: lad.z0, maxZ: lad.z1,
      z: lad.z,
      bottom: lad.bottom,
      top: lad.top,
      exitX: lad.exitX,
      exitZ: lad.exitZ,
      yaw: lad.yaw,
    });
  }
}
