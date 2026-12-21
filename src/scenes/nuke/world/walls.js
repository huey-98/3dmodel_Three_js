// 墙体：按 WALLS 的高度段出体积。有 bottom 或 top 时只挡那一段，否则全高。
import { WALLS, FLOORS, WALL_H, VOID_Y, MEZZ_Y } from '../layout.js';
import { maxTopNear } from './floors.js';

/** 夹层矮栏碰撞顶相对底面抬高量：高于起跳高度 + STEP_UP，避免从踏面翻过 */
const RAIL_SOLID_ABOVE = 2.05;

function buildRail(ctx, x0, x1, z0, z1, y0) {
  const { kit, volume, solid } = ctx;
  const mat = kit.safetyYellow;
  solid(x0, x1, z0, z1, y0, y0 + RAIL_SOLID_ABOVE);
  const alongX = (x1 - x0) >= (z1 - z0);
  if (alongX) {
    const z = (z0 + z1) / 2;
    volume(x0, x1, y0 + 0.42, y0 + 0.5, z - 0.025, z + 0.025, mat);
    volume(x0, x1, y0 + 0.92, y0 + 1.0, z - 0.025, z + 0.025, mat);
    for (let x = x0 + 0.2; x < x1 - 0.05; x += 1.25) {
      volume(x, x + 0.06, y0 + 0.02, y0 + 1.05, z - 0.03, z + 0.03, mat);
    }
  } else {
    const x = (x0 + x1) / 2;
    volume(x - 0.025, x + 0.025, y0 + 0.42, y0 + 0.5, z0, z1, mat);
    volume(x - 0.025, x + 0.025, y0 + 0.92, y0 + 1.0, z0, z1, mat);
    for (let z = z0 + 0.2; z < z1 - 0.05; z += 1.25) {
      volume(x - 0.03, x + 0.03, y0 + 0.02, y0 + 1.05, z, z + 0.06, mat);
    }
  }
}

export function buildWalls(ctx) {
  const { kit, volume, solid } = ctx;
  const matFor = (kind) => (
    kind === 'concrete' || kind === 'metal' || kind === 'hazard' || kind === 'panel' || kind === 'duct' || kind === 'service' || kind === 'glass'
      || kind === 'aWall' ? kit[kind]
      : kit.panel
  );
  for (const w of WALLS) {
    const x0 = Math.min(w.x0, w.x1);
    const x1 = Math.max(w.x0, w.x1);
    const z0 = Math.min(w.z0, w.z1);
    const z1 = Math.max(w.z0, w.z1);
    if (w.kind === 'rail') {
      buildRail(ctx, x0, x1, z0, z1, w.bottom ?? 0);
      continue;
    }
    const top = w.top ?? maxTopNear(FLOORS, x0, x1, z0, z1, 1.6) + WALL_H;
    const bottom = w.bottom ?? VOID_Y;
    volume(x0, x1, bottom, top, z0, z1, matFor(w.kind));
    let solidTop = top;
    if (
      w.kind === 'metal'
      && bottom >= MEZZ_Y - 0.05
      && (top - bottom) <= 1.35
    ) {
      solidTop = bottom + RAIL_SOLID_ABOVE;
    }
    if (w.bottom != null || w.top != null) solid(x0, x1, z0, z1, bottom, solidTop);
    else solid(x0, x1, z0, z1);
  }
}
