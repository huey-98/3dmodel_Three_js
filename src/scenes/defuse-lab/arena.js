import * as THREE from 'three';
import { bakeStaticWorld } from '@shared/mergeStaticMeshes.js';
import { createWorldTrace } from '@shared/worldTrace.js';

export const LAB_GROUND_Y = 0;
export const LAB_SITES = {
  A: { minX: -3, maxX: 3, minZ: -14.5, maxZ: -9.5 },
  B: { minX: -3, maxX: 3, minZ: 9.5, maxZ: 14.5 },
};
export const LAB_TEAM_SPAWNS = {
  attack: [
    { x: -19.5, y: LAB_GROUND_Y, z: -2.4, yaw: Math.PI / 2 },
    { x: -19.5, y: LAB_GROUND_Y, z: 0, yaw: Math.PI / 2 },
    { x: -19.5, y: LAB_GROUND_Y, z: 2.4, yaw: Math.PI / 2 },
  ],
  defense: [
    { x: 17.5, y: LAB_GROUND_Y, z: -2.4, yaw: -Math.PI / 2 },
    { x: 17.5, y: LAB_GROUND_Y, z: 0, yaw: -Math.PI / 2 },
    { x: 17.5, y: LAB_GROUND_Y, z: 2.4, yaw: -Math.PI / 2 },
  ],
};
export const LAB_SPAWNS = {
  attack: LAB_TEAM_SPAWNS.attack[1],
  defense: LAB_TEAM_SPAWNS.defense[1],
};
export const LAB_SITE = LAB_SITES.A;
export const LAB_MID_POST = { x: -3.2, z: 0 };
export const LAB_MID_GATE = { x: -5.8, z: 0 };
const WEST_FORK = { x: -17, z: 0 };
const MID_APPROACH = { x: -11.2, z: 0 };
const MID_BYPASS = {
  A: [WEST_FORK, { x: -15.8, z: -2.4 }, { x: -13.65, z: -2.4 }, MID_APPROACH],
  B: [WEST_FORK, { x: -15.8, z: 2.4 }, { x: -13.65, z: 2.4 }, MID_APPROACH],
};
const MID_TO_SITE = {
  A: [{ x: -3.2, z: -5.6 }, { x: 0, z: -9 }],
  B: [{ x: -3.2, z: 5.6 }, { x: 0, z: 9 }],
};
export const LAB_ROUTES = {
  attack: {
    A: [WEST_FORK, { x: -11.7, z: -9.6 }, { x: -8.4, z: -12 }, { x: -4.3, z: -12 }],
    B: [WEST_FORK, { x: -11.7, z: 9.6 }, { x: -8.4, z: 12 }, { x: -4.3, z: 12 }],
  },
  // 西侧中门把 T 主通道直接接入中转，绕过目标点外门形成独立副线。
  attackMid: {
    A: [...MID_BYPASS.A, LAB_MID_GATE, LAB_MID_POST, ...MID_TO_SITE.A],
    B: [...MID_BYPASS.B, LAB_MID_GATE, LAB_MID_POST, ...MID_TO_SITE.B],
  },
  retake: {
    A: [{ x: 12.5, z: 0 }, { x: 11.2, z: -9.6 }, { x: 8.2, z: -12 }, { x: 4.3, z: -12 }],
    B: [{ x: 12.5, z: 0 }, { x: 11.2, z: 9.6 }, { x: 8.2, z: 12 }, { x: 4.3, z: 12 }],
  },
  rotate: [...MID_TO_SITE.A].reverse().concat(LAB_MID_POST, MID_TO_SITE.B),
};
export const LAB_SITE_APPROACHES = {
  A: [{ x: -4.3, z: -10.6 }, { x: -0.9, z: -8 }, { x: 4.3, z: -13.2 }, { x: 2.4, z: -15.3 }],
  B: [{ x: -4.3, z: 10.6 }, { x: -0.9, z: 8 }, { x: 4.3, z: 13.2 }, { x: 2.4, z: 15.3 }],
};

const FLOOR = { minX: -24, maxX: 24, minZ: -17, maxZ: 17 };
const WALL_HEIGHT = 3.1;
const WALL_COLOR = 0x788594;
const COVER_COLOR = 0x9a8062;

function wall(minX, maxX, minZ, maxZ) {
  return { minX, maxX, minZ, maxZ, height: WALL_HEIGHT, color: WALL_COLOR };
}

const SOLIDS = [
  wall(-24, 24, -17, -16.5), wall(-24, 24, 16.5, 17),
  wall(-24, -23.5, -17, 17), wall(23.5, 24, -17, 17),
  // 两侧长墙把出生区和中转通道隔开；西墙中门连 T 与中转，东墙仍封闭以保护 CT 出生区。
  wall(-11, -4.7, -8.8, -2.1), wall(-11, -4.7, 2.1, 8.8), wall(6.25, 10.5, -8.8, 8.8),
  wall(-8.8, -8.05, -16.5, -13.7), wall(-8.8, -8.05, -10.4, -8.8), wall(-8.8, -8.05, 8.8, 10.4), wall(-8.8, -8.05, 13.7, 16.5),
  wall(7.8, 8.55, -16.5, -13.7), wall(7.8, 8.55, -10.4, 10.4), wall(7.8, 8.55, 13.7, 16.5),
  // 中转的折角隔开两个包点的正面视线，西侧保留可双向通行的联络道。
  wall(-0.8, 6.25, -4.1, 4.1),
  // 中门前的掩体打断出生区直视，同时给两侧留绕行空间。
  { minX: -15.2, maxX: -14.2, minZ: -1.75, maxZ: 1.75, height: 1.85, color: COVER_COLOR },
  // 每个包点外沿留掩体，点内保持平地。
  { minX: -4.9, maxX: -2.65, minZ: -16, maxZ: -15.05, height: 1.7, color: COVER_COLOR },
  { minX: -4.9, maxX: -2.65, minZ: 15.05, maxZ: 16, height: 1.7, color: COVER_COLOR },
  { minX: 3.4, maxX: 5.3, minZ: -9.05, maxZ: -8.25, height: 1.55, color: COVER_COLOR },
  { minX: 3.4, maxX: 5.3, minZ: 8.25, maxZ: 9.05, height: 1.55, color: COVER_COLOR },
];

const SITE_COLORS = { A: 0x38b79b, B: 0x52a9dd };
const ROTATE_COLOR = 0xf2bc71;
const RETAKE_COLOR = 0xb3a7f1;
const GRID = 0.5;

export function createLabArena(scene) {
  const world = new THREE.Group();
  world.name = 'defuse-lab-arena';
  const signage = new THREE.Group();
  signage.name = 'defuse-lab-signage';

  function addBox(bounds, minY, height, color) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.maxX - bounds.minX, height, bounds.maxZ - bounds.minZ),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.set((bounds.minX + bounds.maxX) / 2, minY + height / 2, (bounds.minZ + bounds.maxZ) / 2);
    mesh.castShadow = true;
    world.add(mesh);
  }

  function addPatch(bounds, y, color) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((bounds.minX + bounds.maxX) / 2, y, (bounds.minZ + bounds.maxZ) / 2);
    world.add(mesh);
  }

  function addLabel(text, x, z, yaw, color) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#101820';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = '#f2f5f7';
    ctx.font = 'bold 72px Microsoft YaHei, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: texture }));
    sign.position.set(x, 2.45, z);
    sign.rotation.y = yaw;
    signage.add(sign);
  }

  const arrow = new THREE.Shape();
  arrow.moveTo(-0.18, -0.48);
  arrow.lineTo(0.18, -0.48);
  arrow.lineTo(0.18, 0.04);
  arrow.lineTo(0.42, 0.04);
  arrow.lineTo(0, 0.5);
  arrow.lineTo(-0.42, 0.04);
  arrow.lineTo(-0.18, 0.04);
  arrow.closePath();
  const arrowGeometry = new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2);

  function markRoute(points, material, twoWay = false) {
    function mark(x, z, dx, dz) {
      const marker = new THREE.Mesh(arrowGeometry, material);
      marker.position.set(x, 0.013, z);
      marker.rotation.y = Math.atan2(-dx, -dz);
      signage.add(marker);
    }
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1];
      const to = points[i];
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const dx = (to.x - from.x) / length;
      const dz = (to.z - from.z) / length;
      const marks = Math.max(1, Math.floor(length / 2.7));
      for (let j = 0; j < marks; j++) {
        const offset = length * (j + 0.5) / marks;
        const x = from.x + dx * offset;
        const z = from.z + dz * offset;
        const lateral = twoWay ? 0.48 : 0;
        mark(x - dz * lateral, z + dx * lateral, dx, dz);
        if (twoWay) mark(x + dz * lateral, z - dx * lateral, -dx, -dz);
      }
    }
  }

  addBox(FLOOR, -0.22, 0.22, 0x303b49);
  addPatch(FLOOR, 0.006, 0x384553);
  for (const solid of SOLIDS) {
    addBox(solid, LAB_GROUND_Y, solid.height, solid.color);
    addPatch(solid, LAB_GROUND_Y + solid.height + 0.006, 0xaab6c3);
  }
  for (const [name, bounds] of Object.entries(LAB_SITES)) {
    const stripe = 0.14;
    const baseY = 0.015;
    const lineY = 0.027;
    const color = SITE_COLORS[name];
    addPatch(bounds, baseY, name === 'A' ? 0x245b55 : 0x27546b);
    addPatch({ ...bounds, maxZ: bounds.minZ + stripe }, lineY, color);
    addPatch({ ...bounds, minZ: bounds.maxZ - stripe }, lineY, color);
    addPatch({ minX: bounds.minX, maxX: bounds.minX + stripe, minZ: bounds.minZ + stripe, maxZ: bounds.maxZ - stripe }, lineY, color);
    addPatch({ minX: bounds.maxX - stripe, maxX: bounds.maxX, minZ: bounds.minZ + stripe, maxZ: bounds.maxZ - stripe }, lineY, color);
    const z = (bounds.minZ + bounds.maxZ) / 2;
    addLabel(`${name} 点`, -4.2, z, -Math.PI / 2, color);
    addLabel(`${name} 点`, 4.2, z, Math.PI / 2, color);
    markRoute(LAB_ROUTES.attack[name], new THREE.MeshBasicMaterial({ color }));
  }
  for (const [side, color] of [['attack', 0xc28d65], ['defense', 0x718fce]]) {
    for (const { x, z } of LAB_TEAM_SPAWNS[side]) {
      addPatch({ minX: x - 0.85, maxX: x + 0.85, minZ: z - 0.85, maxZ: z + 0.85 }, 0.018, color);
    }
  }

  const violetArrows = new THREE.MeshBasicMaterial({ color: RETAKE_COLOR });
  markRoute(LAB_ROUTES.retake.A, violetArrows);
  markRoute(LAB_ROUTES.retake.B, violetArrows);
  const middleArrows = new THREE.MeshBasicMaterial({ color: ROTATE_COLOR });
  markRoute(MID_BYPASS.A, middleArrows);
  markRoute(MID_BYPASS.B, middleArrows);
  markRoute([MID_APPROACH, LAB_MID_POST], middleArrows);
  markRoute(LAB_ROUTES.rotate, middleArrows, true);
  addLabel('← A 通', -15.24, -3.55, -Math.PI / 2, SITE_COLORS.A);
  addLabel('B 通 →', -15.24, 3.55, -Math.PI / 2, SITE_COLORS.B);
  addLabel('中门', -15.24, 0, -Math.PI / 2, ROTATE_COLOR);
  addLabel('A 点', -3.2, -5.8, 0, SITE_COLORS.A);
  addLabel('B 点', -3.2, 5.8, Math.PI, SITE_COLORS.B);
  addLabel('A 回防 →', 12.3, -2.5, Math.PI / 2, RETAKE_COLOR);
  addLabel('← B 回防', 12.3, 2.5, Math.PI / 2, RETAKE_COLOR);
  addLabel('中转 · B 点', -1.4, -8.2, Math.PI, ROTATE_COLOR);
  addLabel('中转 · A 点', -1.4, 8.2, 0, ROTATE_COLOR);

  bakeStaticWorld(world);
  bakeStaticWorld(signage);
  scene.add(world, signage);
  const traceWorld = createWorldTrace(world);

  function canOccupy(x, z, radius = 0.34) {
    const outsideFloor = x - radius < FLOOR.minX || x + radius > FLOOR.maxX ||
      z - radius < FLOOR.minZ || z + radius > FLOOR.maxZ;
    if (!Number.isFinite(x) || !Number.isFinite(z) || outsideFloor) return false;
    return !SOLIDS.some(({ minX, maxX, minZ, maxZ }) => {
      const overlapsX = x + radius > minX && x - radius < maxX;
      const overlapsZ = z + radius > minZ && z - radius < maxZ;
      return overlapsX && overlapsZ;
    });
  }

  function traceDistance(origin, direction, maxDistance) {
    if (!origin || !direction || !(maxDistance > 0)) return maxDistance;
    const { x: ox, y: oy, z: oz } = origin;
    const { x: dx, y: dy, z: dz } = direction;
    const values = [ox, oy, oz, dx, dy, dz];
    if (!values.every(Number.isFinite)) return maxDistance;
    let best = maxDistance;
    for (const solid of SOLIDS) {
      const t = slabEntry(ox, oy, oz, dx, dy, dz, solid);
      if (t !== null && t < best) {
        best = t;
      }
    }
    return best;
  }

  function lineClear(a, b, radius) {
    return !SOLIDS.some((solid) => crossesExpandedSolid(a, b, radius, solid));
  }

  function findPath(from, to, radius = 0.34) {
    if (!from || !to || ![from.x, from.z, to.x, to.z, radius].every(Number.isFinite) || radius < 0) return null;
    if (!canOccupy(from.x, from.z, radius) || !canOccupy(to.x, to.z, radius)) return null;
    if (lineClear(from, to, radius)) return [{ x: to.x, z: to.z }];

    const minCol = Math.ceil((FLOOR.minX + radius) / GRID);
    const maxCol = Math.floor((FLOOR.maxX - radius) / GRID);
    const minRow = Math.ceil((FLOOR.minZ + radius) / GRID);
    const maxRow = Math.floor((FLOOR.maxZ - radius) / GRID);
    const key = (c, r) => `${c},${r}`;
    const point = ({ c, r }) => ({ x: c * GRID, z: r * GRID });
    const nearestAnchor = (position) => {
      const centerC = Math.round(position.x / GRID);
      const centerR = Math.round(position.z / GRID);
      const candidates = [];
      for (let dc = -4; dc <= 4; dc++) {
        for (let dr = -4; dr <= 4; dr++) {
          const cell = { c: centerC + dc, r: centerR + dr };
          if (cell.c < minCol || cell.c > maxCol || cell.r < minRow || cell.r > maxRow) continue;
          const anchor = point(cell);
          const distance = Math.hypot(anchor.x - position.x, anchor.z - position.z);
          if (distance > GRID * 4 || !canOccupy(anchor.x, anchor.z, radius) || !lineClear(position, anchor, radius)) continue;
          candidates.push({ ...cell, distance });
        }
      }
      candidates.sort((a, b) => a.distance - b.distance);
      return candidates[0] || null;
    };

    const start = nearestAnchor(from);
    const goal = nearestAnchor(to);
    if (!start || !goal) return null;
    const startPoint = point(start);
    const goalPoint = point(goal);
    const open = [start];
    const cameFrom = new Map();
    const startKey = key(start.c, start.r);
    const goalKey = key(goal.c, goal.r);
    const g = new Map([[startKey, 0]]);
    const f = new Map([[startKey, Math.hypot(start.c - goal.c, start.r - goal.r)]]);
    const closed = new Set();
    const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let found = null;

    while (open.length) {
      let bestIndex = 0;
      for (let i = 1; i < open.length; i++) {
        if (f.get(key(open[i].c, open[i].r)) < f.get(key(open[bestIndex].c, open[bestIndex].r))) bestIndex = i;
      }
      const current = open.splice(bestIndex, 1)[0];
      const currentKey = key(current.c, current.r);
      if (currentKey === goalKey) {
        found = current;
        break;
      }
      closed.add(currentKey);

      for (const [dc, dr] of neighbors) {
        const next = { c: current.c + dc, r: current.r + dr };
        if (next.c < minCol || next.c > maxCol || next.r < minRow || next.r > maxRow) continue;
        const nextKey = key(next.c, next.r);
        if (closed.has(nextKey) || !lineClear(point(current), point(next), radius)) continue;
        const nextG = g.get(currentKey) + (dc && dr ? Math.SQRT2 : 1);
        if (nextG >= (g.get(nextKey) ?? Infinity)) continue;
        cameFrom.set(nextKey, current);
        g.set(nextKey, nextG);
        f.set(nextKey, nextG + Math.hypot(next.c - goal.c, next.r - goal.r));
        if (!open.some((cell) => cell.c === next.c && cell.r === next.r)) {
          open.push(next);
        }
      }
    }
    if (!found) return null;

    const cells = [];
    for (let cell = found; cell; cell = cameFrom.get(key(cell.c, cell.r))) cells.push(point(cell));
    cells.reverse();

    const route = [];
    let anchor = from;
    let cellIndex = 0;
    while (cellIndex < cells.length) {
      let furthestVisible = cellIndex;
      for (let candidate = cellIndex; candidate < cells.length; candidate++) {
        if (!lineClear(anchor, cells[candidate], radius)) break;
        furthestVisible = candidate;
      }
      const waypoint = cells[furthestVisible];
      if (Math.hypot(waypoint.x - anchor.x, waypoint.z - anchor.z) > 0.05) route.push(waypoint);
      anchor = waypoint;
      cellIndex = furthestVisible + 1;
    }

    if (!lineClear(anchor, goalPoint, radius) || !lineClear(goalPoint, to, radius)) return null;
    if (Math.hypot(goalPoint.x - anchor.x, goalPoint.z - anchor.z) > 0.05) route.push(goalPoint);
    route.push({ x: to.x, z: to.z });
    return route;
  }

  return { canOccupy, traceWorld, traceDistance, findPath };
}

const PARALLEL_EPSILON = 1e-9;

// 与角色 AABB 使用同一净空。只擦到边线或角点时，整段仍可通行。
function crossesExpandedSolid(from, to, radius, solid) {
  const minX = solid.minX - radius;
  const maxX = solid.maxX + radius;
  const minZ = solid.minZ - radius;
  const maxZ = solid.maxZ + radius;
  if (Math.max(from.x, to.x) <= minX || Math.min(from.x, to.x) >= maxX ||
      Math.max(from.z, to.z) <= minZ || Math.min(from.z, to.z) >= maxZ) return false;

  let entry = 0;
  let exit = 1;
  const clip = (origin, delta, min, max) => {
    if (Math.abs(delta) < PARALLEL_EPSILON) return origin > min && origin < max;
    const t1 = (min - origin) / delta;
    const t2 = (max - origin) / delta;
    entry = Math.max(entry, Math.min(t1, t2));
    exit = Math.min(exit, Math.max(t1, t2));
    return entry < exit;
  };
  return clip(from.x, to.x - from.x, minX, maxX) && clip(from.z, to.z - from.z, minZ, maxZ);
}

function slabEntry(ox, oy, oz, dx, dy, dz, solid) {
  let tMin = -Infinity;
  let tMax = Infinity;
  const clip = (origin, dir, min, max) => {
    if (Math.abs(dir) < PARALLEL_EPSILON) return origin >= min && origin <= max;
    let a = (min - origin) / dir;
    let b = (max - origin) / dir;
    if (a > b) [a, b] = [b, a];
    tMin = Math.max(tMin, a);
    tMax = Math.min(tMax, b);
    return tMin <= tMax;
  };
  const intersectsX = clip(ox, dx, solid.minX, solid.maxX);
  const intersectsY = intersectsX && clip(oy, dy, LAB_GROUND_Y, LAB_GROUND_Y + solid.height);
  const intersectsZ = intersectsY && clip(oz, dz, solid.minZ, solid.maxZ);
  if (!intersectsZ) return null;
  if (tMax < 0) return null;
  return tMin >= 0 ? tMin : 0;
}
