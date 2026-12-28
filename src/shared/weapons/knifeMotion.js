import * as THREE from 'three';

// 爪子刀（Karambit）：弧形刀身、弧形握柄、柄尾安全指环，反握。
// 局部 +Z 从握柄指向刀身根部；刀身与握柄都朝 -Y 弯成钩，内弧（朝圆心）是刃口、外弧是刀背。
// 反握时食指穿过指环，刀身从小指一侧伸出，因此手的小指方向对齐局部 +Z。

const BLADE_RADIUS = 0.09;
const BLADE_SWEEP = 1.35;
const HANDLE_RADIUS = 0.16;
const HANDLE_SWEEP = 0.62;
const RING_OFFSET = 0.017;

// 圆心在 (y=-radius, z=0)：theta=0 位于原点、朝 +Z；theta 增大朝 -Y 弯。
function arcPoint(radius, theta) {
  return {
    y: -radius + radius * Math.cos(theta),
    z: radius * Math.sin(theta),
    ry: Math.cos(theta),
    rz: Math.sin(theta),
  };
}

function ringAt(point, section) {
  return {
    center: { x: 0, y: point.y, z: point.z },
    points: section.map(({ x, r }) => ({ x, y: point.y + point.ry * r, z: point.z + point.rz * r })),
  };
}

// 沿截面环逐段连成硬边几何：每个三角形都按"法线背离截面中心"定绕序，端盖按背离相邻截面定。
function sweepGeometry(rings) {
  const positions = [];
  const tri = (a, b, c, ref) => {
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (a.x + b.x + c.x) / 3 - ref.x;
    const my = (a.y + b.y + c.y) / 3 - ref.y;
    const mz = (a.z + b.z + c.z) / 3 - ref.z;
    if (nx * mx + ny * my + nz * mz < 0) positions.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
    else positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let i = 0; i < rings.length - 1; i += 1) {
    const from = rings[i];
    const to = rings[i + 1];
    const ref = {
      x: (from.center.x + to.center.x) / 2,
      y: (from.center.y + to.center.y) / 2,
      z: (from.center.z + to.center.z) / 2,
    };
    const count = from.points.length;
    for (let k = 0; k < count; k += 1) {
      const next = (k + 1) % count;
      tri(from.points[k], from.points[next], to.points[next], ref);
      tri(from.points[k], to.points[next], to.points[k], ref);
    }
  }
  const cap = (ring, ref) => {
    for (let k = 1; k < ring.points.length - 1; k += 1) {
      tri(ring.points[0], ring.points[k], ring.points[k + 1], ref);
    }
  };
  cap(rings[0], rings[1].center);
  cap(rings[rings.length - 1], rings[rings.length - 2].center);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

// 刀身截面：外弧是刀背（厚），内弧是刃口（收成一条线），从根部向刀尖逐渐收窄。
function bladeRings(pick) {
  const rings = [];
  const steps = 12;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const spine = 0.015 * (1 - u ** 1.6) + 0.0004;
    const edge = 0.02 * (1 - u ** 1.25) + 0.0004;
    const thick = 0.0026 * (1 - 0.65 * u) + 0.0002;
    rings.push(ringAt(arcPoint(BLADE_RADIUS, u * BLADE_SWEEP), pick(spine, edge, thick)));
  }
  return rings;
}

// 刀体：刀背到开刃线之间，用深色钢。
export function karambitBladeGeo() {
  return sweepGeometry(bladeRings((spine, edge, thick) => [
    { x: 0, r: spine },
    { x: thick, r: spine * 0.3 },
    { x: thick * 0.5, r: -edge * 0.5 },
    { x: -thick * 0.5, r: -edge * 0.5 },
    { x: -thick, r: spine * 0.3 },
  ]));
}

// 刃口：开刃线到内弧刃尖的一条窄带。和刀体共用边界顶点但材质更亮，
// 这样无论背景是亮是暗，弯钩内侧都有一道能看清的刃线。
export function karambitEdgeGeo() {
  return sweepGeometry(bladeRings((spine, edge, thick) => [
    { x: thick * 0.5, r: -edge * 0.5 },
    { x: 0, r: -edge },
    { x: -thick * 0.5, r: -edge * 0.5 },
  ]));
}

// 握柄：与刀身同侧弯曲的椭圆截面，中段略鼓，握持处贴着掌心。
export function karambitHandleGeo() {
  const rings = [];
  const steps = 8;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const swell = 1 + 0.12 * Math.sin(u * Math.PI);
    const tx = 0.0095 * swell;
    const tr = 0.0135 * swell;
    const section = [];
    for (let k = 0; k < 8; k += 1) {
      const angle = (k / 8) * Math.PI * 2;
      section.push({ x: tx * Math.cos(angle), r: tr * Math.sin(angle) });
    }
    rings.push(ringAt(arcPoint(HANDLE_RADIUS, -u * HANDLE_SWEEP), section));
  }
  return sweepGeometry(rings);
}

// 指环圆心：握柄末端沿切线再往外一点。环所在平面就是刀身平面（局部 YZ）。
export function karambitRingCenter() {
  const theta = -HANDLE_SWEEP;
  const end = arcPoint(HANDLE_RADIUS, theta);
  return {
    y: end.y + RING_OFFSET * Math.sin(theta),
    z: end.z - RING_OFFSET * Math.cos(theta),
  };
}

// 静止姿态：参照 CS2 的持刀截图——右手握刀在画面中间偏右，刀身朝右伸出、刀尖上扬成钩；
// 左手张开放在画面左下方。
// roll 的取法：aimQuat 先用 up × dir 定出无滚转的基，再绕 dir 转 roll；
// 要让弯钩（局部 -Y）朝某个方向，就把 roll 取成让 -Y 落到目标方向上的那个角度。
// 这里弯钩朝上（刀背在下、刃口在上），所以 roll 取 π；再加 0.45 让刀面朝镜头倾一点，
// 指环就不会明显翘在拳头上方。改朝向时一起重算。
export const KNIFE_IDLE = {
  x: 0.2, y: -0.156, z: -0.436, dx: 0.85, dy: -0.35, dz: -0.45, roll: Math.PI + 0.45, curl: 0.86, wrist: 0,
};

// 左键轻击：手从右向左横扫，刀身划过画面中心后收回。整段保持刀背朝下、刃口朝上。
export const KNIFE_SLASH = [
  { t: 0, x: 0.2, y: -0.156, z: -0.436, dx: 0.85, dy: -0.35, dz: -0.45, roll: Math.PI + 0.45, curl: 0.86, wrist: 0, ease: 'smooth' },
  { t: 0.07, x: 0.26, y: -0.12, z: -0.4, dx: 0.75, dy: 0.1, dz: -0.6, roll: Math.PI + 0.45, curl: 0.9, wrist: -0.02, ease: 'in' },
  { t: 0.2, x: 0.08, y: -0.14, z: -0.46, dx: -0.3, dy: -0.1, dz: -0.9, roll: Math.PI + 0.45, curl: 0.92, wrist: 0.03, ease: 'smooth' },
  { t: 0.29, x: -0.06, y: -0.18, z: -0.44, dx: -0.85, dy: -0.15, dz: -0.4, roll: Math.PI + 0.45, curl: 0.88, wrist: 0.012, ease: 'out' },
  { t: 0.48, x: 0.2, y: -0.156, z: -0.436, dx: 0.85, dy: -0.35, dz: -0.45, roll: Math.PI + 0.45, curl: 0.86, wrist: 0, ease: 'smooth' },
];

// 右键重击：手先收到右下，再朝准星方向推出去，略微过冲后收回。
export const KNIFE_STAB = [
  { t: 0, x: 0.2, y: -0.156, z: -0.436, dx: 0.85, dy: -0.35, dz: -0.45, roll: Math.PI + 0.45, curl: 0.86, wrist: 0, ease: 'smooth' },
  { t: 0.15, x: 0.26, y: -0.2, z: -0.38, dx: 0.8, dy: -0.3, dz: -0.5, roll: Math.PI + 0.45, curl: 0.92, wrist: -0.03, ease: 'in' },
  { t: 0.3, x: 0.1, y: -0.12, z: -0.5, dx: 0.55, dy: -0.2, dz: -0.8, roll: Math.PI + 0.45, curl: 0.95, wrist: 0.035, ease: 'smooth' },
  { t: 0.4, x: 0.16, y: -0.14, z: -0.46, dx: 0.7, dy: -0.28, dz: -0.65, roll: Math.PI + 0.45, curl: 0.9, wrist: 0.016, ease: 'out' },
  { t: 0.62, x: 0.2, y: -0.156, z: -0.436, dx: 0.85, dy: -0.35, dz: -0.45, roll: Math.PI + 0.45, curl: 0.86, wrist: 0, ease: 'smooth' },
];

export function sampleKnife(elapsed, keys = KNIFE_SLASH) {
  let i = 0;
  while (i < keys.length - 2 && elapsed >= keys[i + 1].t) i += 1;
  const a = keys[i];
  const b = keys[i + 1];
  const span = b.t - a.t;
  let u = span <= 1e-5 ? 1 : (elapsed - a.t) / span;
  if (u < 0) u = 0;
  else if (u > 1) u = 1;
  if (a.ease === 'in') u = u * u;
  else if (a.ease === 'out') u = 1 - (1 - u) * (1 - u);
  else u = u * u * (3 - 2 * u);
  const mix = (key) => a[key] + (b[key] - a[key]) * u;
  return {
    x: mix('x'),
    y: mix('y'),
    z: mix('z'),
    dx: mix('dx'),
    dy: mix('dy'),
    dz: mix('dz'),
    roll: mix('roll'),
    curl: mix('curl'),
    wrist: mix('wrist'),
  };
}
