// 楼板、楼梯、斜坡、顶棚和封边楼体。踏步规则与炙热沙城相同，板底按核电站的夹层来留空。
import { FLOORS, STAIRS, CT_STAIR, HUT_STEPS, RAMPS, CEILS, MASS, WALL_H, VOID_Y, SLAB } from '../layout.js';

const KIND_MAT = {
  concrete: 'concrete',
  panel: 'panel',
  hallTile: 'hallTile',
  metal: 'metal',
  plate: 'plate',
  reactorFloor: 'reactorFloor',
  service: 'service',
  duct: 'duct',
  hazard: 'hazard',
  yard: 'yard',
  roof: 'roof',
  dark: 'dark',
  craneYellow: 'craneYellow',
  aFloor: 'aFloor',
};

export function maxTopNear(rects, x0, x1, z0, z1, pad = 1.4) {
  let best = -Infinity;
  for (const f of rects) {
    if (f.x1 < x0 - pad || f.x0 > x1 + pad) continue;
    if (f.z1 < z0 - pad || f.z0 > z1 + pad) continue;
    if (f.top > best) best = f.top;
  }
  return Number.isFinite(best) ? best : 0;
}

export function buildFloors(ctx) {
  const { kit, box, volume, solid, platform, rampMesh, group } = ctx;
  const matFor = (kind) => kit[KIND_MAT[kind] || 'concrete'] || kit.concrete;

  // 虚空托底，大约盖住 x[-40,52] z[-16,68]。只是视觉，不挡人。
  const pad = box(92, 0.4, 84, kit.concrete, 6, VOID_Y - 0.2, 26);
  if (pad) pad.castShadow = false;

  for (const f of FLOORS) {
    const bottom = f.bottom ?? (f.deep ? VOID_Y : f.top - SLAB);
    volume(f.x0, f.x1, bottom, f.top, f.z0, f.z1, matFor(f.kind));
    platform(f.x0, f.x1, f.z0, f.z1, f.top, bottom);
  }

  for (const s of [...STAIRS, CT_STAIR, ...HUT_STEPS]) {
    const along = s.dir.includes('x') ? 'x' : 'z';
    const len = along === 'x' ? s.x1 - s.x0 : s.z1 - s.z0;
    const rise = s.to - s.from;
    const n = Math.max(2, Math.ceil(Math.abs(rise) / (s.stepH || 0.34)));
    const stepD = len / n;
    const stepH = rise / n;
    const base = s.base ?? VOID_Y;
    const mat = matFor(s.kind);
    for (let i = 0; i < n; i++) {
      const t = s.from + stepH * (i + 1);
      const off = along === 'x' ? (s.dir === 'x' ? s.x0 + i * stepD : s.x1 - (i + 1) * stepD) : 0;
      const x0 = along === 'x' ? off : s.x0;
      const x1 = along === 'x' ? off + stepD : s.x1;
      const z0 = along === 'z' ? (s.dir === 'z' ? s.z0 + i * stepD : s.z1 - (i + 1) * stepD) : s.z0;
      const z1 = along === 'z' ? z0 + stepD : s.z1;
      volume(x0, x1, base, t, z0, z1, mat);
      // 踏面、立面分别贴边线，转角处也跟随真实踏步。
      const begin = along === 'x' ? x0 : z0;
      const edge = s.dir === along ? begin : begin + stepD;
      const center = along === 'x' ? (z0 + z1) / 2 : (x0 + x1) / 2;
      const width = along === 'x' ? z1 - z0 : x1 - x0;
      // 用较深的立面和浅色踏鼻让上下楼时都能看清每一级。
      const front = edge - Math.sign(stepH) * 0.006;
      const midY = t - stepH / 2;
      const lip = Math.max(t, t - stepH) - 0.022;
      if (along === 'x') {
        box(0.012, Math.abs(stepH), width, kit.stepFace, front, midY, center);
        box(0.018, 0.035, width, kit.beam, front, lip, center);
      } else {
        box(width, Math.abs(stepH), 0.012, kit.stepFace, center, midY, front);
        box(width, 0.035, 0.018, kit.beam, center, lip, front);
      }
      for (const side of [-1, 1]) {
        const line = center + side * (width / 2 - 0.34);
        if (along === 'x') {
          box(stepD, 0.012, 0.075, kit.linePaint, begin + stepD / 2, t + 0.005, line);
          box(0.024, Math.abs(stepH), 0.075, kit.linePaint, front, midY, line);
        } else {
          box(0.075, 0.012, stepD, kit.linePaint, line, t + 0.005, begin + stepD / 2);
          box(0.075, Math.abs(stepH), 0.024, kit.linePaint, line, midY, front);
        }
      }
      // 楼梯踏面只提供落脚高度：半径会碰到前方第二级台阶，若参与水平阻挡会把人挤向侧面。
      platform(x0, x1, z0, z1, t, Math.max(base, t - SLAB), true, along);
    }
  }

  // 细踏步只登记物理，画面是一块楔体。
  for (const r of RAMPS) {
    const along = r.dir.includes('x') ? 'x' : 'z';
    const len = along === 'x' ? r.x1 - r.x0 : r.z1 - r.z0;
    const rise = r.to - r.from;
    const n = Math.max(2, Math.ceil(Math.abs(rise) / 0.12));
    const stepD = len / n;
    const stepH = rise / n;
    const base = r.base ?? VOID_Y;
    for (let i = 0; i < n; i++) {
      const t = r.from + stepH * (i + 1);
      const off = along === 'x' ? (r.dir === 'x' ? r.x0 + i * stepD : r.x1 - (i + 1) * stepD) : 0;
      const x0 = along === 'x' ? off : r.x0;
      const x1 = along === 'x' ? off + stepD : r.x1;
      const z0 = along === 'z' ? (r.dir === 'z' ? r.z0 + i * stepD : r.z1 - (i + 1) * stepD) : r.z0;
      const z1 = along === 'z' ? z0 + stepD : r.z1;
      platform(x0, x1, z0, z1, t, base);
    }
    group.add(rampMesh(r, matFor(r.kind)));
  }

  for (const c of CEILS) {
    volume(c.x0, c.x1, c.bottom, c.bottom + 0.6, c.z0, c.z1, matFor(c.kind));
    // 可见顶板同时提供落脚顶面，避免从相邻 4.6 米屋面走上去直接踩穿。
    platform(c.x0, c.x1, c.z0, c.z1, c.bottom + 0.6, c.bottom);
  }

  for (const m of MASS) {
    const top = m.top ?? maxTopNear(FLOORS, m.x0, m.x1, m.z0, m.z1) + WALL_H;
    volume(m.x0, m.x1, VOID_Y, top, m.z0, m.z1, kit.mass);
    solid(m.x0, m.x1, m.z0, m.z1);
  }
}
