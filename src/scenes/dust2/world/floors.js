// 多层地面系统：FLOORS 楼板、STAIRS 自动踏步、CEILS 顶棚、MASS 楼体。
import * as THREE from 'three';
import { FLOORS, STAIRS, RAMPS, CEILS, MASS, WALL_H, VOID_Y, SLAB, B1_Y, B2_Y, B2_CEIL_Y } from '../layout.js';

const KIND_MAT = { road: 'road', sand: 'dirt', cobble: 'cobble', cave: 'cave', wood: 'wood', apt: 'apt', asphalt: 'asphalt', paving: 'paving', court: 'court' };

export function maxTopNear(rects, x0, x1, z0, z1, pad = 1.4) {
  let best = -Infinity;
  for (const f of rects) {
    if (f.x1 < x0 - pad || f.x0 > x1 + pad) continue;
    if (f.z1 < z0 - pad || f.z0 > z1 + pad) continue;
    if (f.top > best) best = f.top;
  }
  return Number.isFinite(best) ? best : 0;
}

// 从 B1 西端向南进入，绕西北角转 90°，向西接入 B2。
function buildBStairTurn(ctx) {
  const { kit, group, platform, volume, solid } = ctx;
  const cx = -27, cz = 36, spanX = 8, spanZ = 4, steps = 20;
  const start = 0, end = Math.PI / 2;
  const point = (angle) => {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const scale = Math.min(spanX / Math.abs(dx), spanZ / Math.abs(dz));
    return [cx + dx * scale, cz + dz * scale];
  };
  for (let i = 0; i < steps; i++) {
    const a0 = start + (end - start) * i / steps;
    const a1 = start + (end - start) * (i + 1) / steps;
    const height = B1_Y + (B2_Y - B1_Y) * (i + 1) / steps;
    const shape = new THREE.Shape();
    shape.moveTo(cx, -cz);
    const p0 = point(a0), p1 = point(a1);
    shape.lineTo(p0[0], -p0[1]);
    const corner = Math.atan2(spanZ, spanX);
    if (a0 < corner && a1 > corner) shape.lineTo(cx + spanX, -(cz + spanZ));
    shape.lineTo(p1[0], -p1[1]);
    shape.closePath();
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: height - VOID_Y, bevelEnabled: false }), kit.cave);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = VOID_Y;
    group.add(mesh);
  }
  // 碰撞引擎使用 AABB；用小格按角度登记踏面高度，覆盖扇形踏步。
  const cell = 0.25;
  for (let x = cx; x < cx + spanX; x += cell) {
    for (let z = cz; z < cz + spanZ; z += cell) {
      const angle = Math.atan2(z + cell / 2 - cz, x + cell / 2 - cx);
      const i = Math.min(steps - 1, Math.floor((angle - start) / (end - start) * steps));
      const height = B1_Y + (B2_Y - B1_Y) * (i + 1) / steps;
      platform(x, x + cell, z, z + cell, height, VOID_Y);
    }
  }
  // 楼梯东侧为 B1 南墙，从西端落地进入，不从 B1 侧面抄近路。
  volume(-19, -18.65, B1_Y, B2_CEIL_Y, 36, 40, kit.caveWall);
  solid(-19, -18.65, 36, 40);
}

export function buildFloors(ctx) {
  const { kit, box, volume, solid, platform, rampMesh, group } = ctx;
  const matFor = (kind) => kit[KIND_MAT[kind] || 'dirt'] || kit.dirt;

  box(128, 0.3, 120, kit.dirt, 12, VOID_Y + 0.15, 47);

  for (const f of FLOORS) {
    const bottom = f.bottom ?? (f.deep ? VOID_Y : f.top - SLAB);
    volume(f.x0, f.x1, bottom, f.top, f.z0, f.z1, matFor(f.kind));
    platform(f.x0, f.x1, f.z0, f.z1, f.top, bottom);
  }

  buildBStairTurn(ctx);

  for (const s of STAIRS) {
    const along = s.dir.includes('x') ? 'x' : 'z';
    const len = along === 'x' ? s.x1 - s.x0 : s.z1 - s.z0;
    const rise = s.to - s.from;
    const n = Math.max(2, Math.ceil(Math.abs(rise) / (s.stepH || 0.34)));
    const stepD = len / n;
    const stepH = rise / n;
    const mat = s.kind === 'stone' ? kit.stone : (Math.min(s.from, s.to) < -1.5 ? kit.cave : kit.cobble);
    for (let i = 0; i < n; i++) {
      const t = s.from + stepH * (i + 1);
      const off = (along === 'x' ? (s.dir === 'x' ? s.x0 + i * stepD : s.x1 - (i + 1) * stepD) : 0);
      const x0 = along === 'x' ? off : s.x0;
      const x1 = along === 'x' ? off + stepD : s.x1;
      const z0 = along === 'z' ? (s.dir === 'z' ? s.z0 + i * stepD : s.z1 - (i + 1) * stepD) : s.z0;
      const z1 = along === 'z' ? z0 + stepD : s.z1;
      volume(x0, x1, VOID_Y, t, z0, z1, mat);
      platform(x0, x1, z0, z1, t, VOID_Y);
    }
  }

  // 平滑斜坡：细踏步登记物理（走感平滑），视觉只渲染一个楔体（无台阶）。
  for (const r of RAMPS) {
    const along = r.dir.includes('x') ? 'x' : 'z';
    const len = along === 'x' ? r.x1 - r.x0 : r.z1 - r.z0;
    const rise = r.to - r.from;
    const n = Math.max(2, Math.ceil(Math.abs(rise) / 0.12));
    const stepD = len / n;
    const stepH = rise / n;
    for (let i = 0; i < n; i++) {
      const t = r.from + stepH * (i + 1);
      const off = along === 'x' ? (r.dir === 'x' ? r.x0 + i * stepD : r.x1 - (i + 1) * stepD) : 0;
      const x0 = along === 'x' ? off : r.x0;
      const x1 = along === 'x' ? off + stepD : r.x1;
      const z0 = along === 'z' ? (r.dir === 'z' ? r.z0 + i * stepD : r.z1 - (i + 1) * stepD) : r.z0;
      const z1 = along === 'z' ? z0 + stepD : r.z1;
      platform(x0, x1, z0, z1, t, VOID_Y);
    }
    const mat = r.kind ? matFor(r.kind) : Math.min(r.from, r.to) < -1.5 ? kit.cave : kit.cobble;
    group.add(rampMesh(r, mat));
  }

  for (const c of CEILS) {
    volume(c.x0, c.x1, c.bottom, c.bottom + 0.6, c.z0, c.z1, matFor(c.kind));
  }

  for (const m of MASS) {
    const top = m.top ?? maxTopNear(FLOORS, m.x0, m.x1, m.z0, m.z1) + WALL_H;
    // bottom 用来做「架空的楼身」：楼体从 bottom 起算，下面的高度段留空给人走（如楼梯过梁）
    volume(m.x0, m.x1, m.bottom ?? VOID_Y, top, m.z0, m.z1, kit.mass);
    solid(m.x0, m.x1, m.z0, m.z1, m.bottom ?? -Infinity);
  }

}


