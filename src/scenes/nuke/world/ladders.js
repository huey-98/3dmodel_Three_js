// 垂直爬梯：两根立柱加横档。axis 决定梯梁沿 X 还是 Z，横条始终跨在两梁之间。
// 碰撞不挡人，抓住体积交给 physics.ladderAt。
import { LADDERS } from '../layout.js';

export function buildLadders(ctx) {
  const { box, kit, ladders } = ctx;
  for (const lad of LADDERS) {
    const half = 0.27;
    const y0 = lad.bottom;
    const y1 = lad.top + 0.9;
    const h = y1 - y0;
    const mid = y0 + h / 2;
    const alongZ = lad.axis === 'z';
    if (alongZ) {
      const railX = lad.railX ?? lad.x;
      const rail = kit[lad.railMaterial ?? 'metal'];
      // 梯梁沿 Z 分开，横条也沿 Z，站在西侧平台时正对横条面。
      box(0.055, h, 0.055, rail, railX, mid, lad.z - half);
      box(0.055, h, 0.055, rail, railX, mid, lad.z + half);
      box(0.07, 0.08, 0.07, kit.safetyYellow, railX, y1 - 0.04, lad.z - half);
      box(0.07, 0.08, 0.07, kit.safetyYellow, railX, y1 - 0.04, lad.z + half);
      for (let y = y0 + 0.28; y <= lad.top + 0.04; y += 0.28) {
        box(0.04, 0.03, half * 2, kit.metal, railX, y, lad.z);
      }
    } else {
      box(0.055, h, 0.055, kit.metal, lad.x - half, mid, lad.z);
      box(0.055, h, 0.055, kit.metal, lad.x + half, mid, lad.z);
      box(0.07, 0.08, 0.07, kit.safetyYellow, lad.x - half, y1 - 0.04, lad.z);
      box(0.07, 0.08, 0.07, kit.safetyYellow, lad.x + half, y1 - 0.04, lad.z);
      for (let y = y0 + 0.28; y <= lad.top + 0.04; y += 0.28) {
        box(half * 2, 0.03, 0.04, kit.metal, lad.x, y, lad.z);
      }
    }
    ladders.push({
      minX: lad.x0, maxX: lad.x1,
      minZ: lad.z0, maxZ: lad.z1,
      x: lad.x,
      z: lad.z,
      axis: lad.axis ?? 'x',
      bottom: lad.bottom,
      top: lad.top,
      exitX: lad.exitX,
      exitZ: lad.exitZ,
      yaw: lad.yaw,
    });
  }
}
