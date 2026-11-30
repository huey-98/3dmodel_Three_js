// 墙体：按 WALLS 的高度段出体积。有 bottom 或 top 时只挡那一段，否则全高。
import { WALLS, FLOORS, WALL_H, VOID_Y } from '../layout.js';
import { maxTopNear } from './floors.js';

export function buildWalls(ctx) {
  const { kit, volume, solid } = ctx;
  const matFor = (kind) => (
    kind === 'concrete' || kind === 'metal' || kind === 'hazard' || kind === 'panel'
      ? kit[kind]
      : kit.panel
  );
  for (const w of WALLS) {
    const x0 = Math.min(w.x0, w.x1);
    const x1 = Math.max(w.x0, w.x1);
    const z0 = Math.min(w.z0, w.z1);
    const z1 = Math.max(w.z0, w.z1);
    const top = w.top ?? maxTopNear(FLOORS, x0, x1, z0, z1, 1.6) + WALL_H;
    const bottom = w.bottom ?? VOID_Y;
    volume(x0, x1, bottom, top, z0, z1, matFor(w.kind));
    if (w.bottom != null || w.top != null) solid(x0, x1, z0, z1, bottom, top);
    else solid(x0, x1, z0, z1);
  }
}
