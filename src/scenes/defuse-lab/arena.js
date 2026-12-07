import * as THREE from 'three';
import { bakeStaticWorld } from '@shared/mergeStaticMeshes.js';
import { createWorldTrace } from '@shared/worldTrace.js';

export const LAB_GROUND_Y = 0;
export const LAB_SITE = { minX: 6, maxX: 11, minZ: -2.5, maxZ: 2.5 };
export const LAB_SPAWNS = {
  attack: { x: -11, y: LAB_GROUND_Y, z: 1, yaw: Math.atan2(8, 5.5) },
  defense: { x: 11, y: LAB_GROUND_Y, z: -6.6, yaw: Math.atan2(-2.5, 6.6) },
};

const FLOOR = { minX: -15, maxX: 15, minZ: -10, maxZ: 10 };
const WALL_THICKNESS = 0.5;
const WALL_HEIGHT = 3.2;
const WALL_COLOR = 0x657589;
const SOLIDS = [
  { ...FLOOR, maxZ: FLOOR.minZ + WALL_THICKNESS, height: WALL_HEIGHT, color: WALL_COLOR },
  { ...FLOOR, minZ: FLOOR.maxZ - WALL_THICKNESS, height: WALL_HEIGHT, color: WALL_COLOR },
  { ...FLOOR, maxX: FLOOR.minX + WALL_THICKNESS, height: WALL_HEIGHT, color: WALL_COLOR },
  { ...FLOOR, minX: FLOOR.maxX - WALL_THICKNESS, height: WALL_HEIGHT, color: WALL_COLOR },
  { minX: -0.45, maxX: 0.45, minZ: -6.5, maxZ: 4.5, height: WALL_HEIGHT, color: 0x8895a3 },
  { minX: -6.7, maxX: -4.7, minZ: -4.3, maxZ: -1.8, height: 1.75, color: 0x9d7655 },
  { minX: 3.2, maxX: 5.4, minZ: 1.2, maxZ: 3.4, height: 2.05, color: 0x7d7566 },
];

export function createLabArena(scene) {
  const world = new THREE.Group();
  world.name = 'defuse-lab-arena';

  function addBox({ minX, maxX, minZ, maxZ }, minY, height, color, castShadow = false) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(maxX - minX, height, maxZ - minZ),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.set((minX + maxX) / 2, minY + height / 2, (minZ + maxZ) / 2);
    mesh.castShadow = castShadow;
    world.add(mesh);
  }

  function addPatch({ minX, maxX, minZ, maxZ }, y, color) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(maxX - minX, maxZ - minZ),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((minX + maxX) / 2, y, (minZ + maxZ) / 2);
    world.add(mesh);
  }

  addBox(FLOOR, LAB_GROUND_Y - 0.22, 0.22, 0x303b49);
  for (const solid of SOLIDS) {
    addBox(solid, LAB_GROUND_Y, solid.height, solid.color, true);
    addPatch(solid, LAB_GROUND_Y + solid.height + 0.006, 0xaab6c3);
  }

  const { minX, maxX, minZ, maxZ } = LAB_SITE;
  const stripe = 0.12;
  const surfaceY = LAB_GROUND_Y + 0.008;
  const stripeY = surfaceY + 0.008;
  const stripeColor = 0x73e2c2;
  addPatch(LAB_SITE, surfaceY, 0x227769);
  addPatch({ ...LAB_SITE, maxZ: minZ + stripe }, stripeY, stripeColor);
  addPatch({ ...LAB_SITE, minZ: maxZ - stripe }, stripeY, stripeColor);
  addPatch({ minX, maxX: minX + stripe, minZ: minZ + stripe, maxZ: maxZ - stripe }, stripeY, stripeColor);
  addPatch({ minX: maxX - stripe, maxX, minZ: minZ + stripe, maxZ: maxZ - stripe }, stripeY, stripeColor);

  for (const [side, color] of [['attack', 0xc28d65], ['defense', 0x718fce]]) {
    const { x, z } = LAB_SPAWNS[side];
    addPatch({ minX: x - 0.75, maxX: x + 0.75, minZ: z - 0.75, maxZ: z + 0.75 }, surfaceY, color);
  }

  bakeStaticWorld(world);
  scene.add(world);
  const traceWorld = createWorldTrace(world);

  function canOccupy(x, z, radius = 0.34) {
    if (x - radius < FLOOR.minX || x + radius > FLOOR.maxX ||
        z - radius < FLOOR.minZ || z + radius > FLOOR.maxZ) return false;
    return !SOLIDS.some(({ minX, maxX, minZ, maxZ }) =>
      x + radius > minX && x - radius < maxX && z + radius > minZ && z - radius < maxZ,
    );
  }

  // 高度 AABB 射线：与地形遮挡同源（SOLIDS），只用于视线/弹道，不掺入角色和特效。
  // direction 必须是单位向量；返回第一个命中的距离，没有命中（或 maxDistance 非法）时返回 maxDistance。
  // 从实体内部出发时返回 0，调用方按“立即被挡住”处理。
  function traceDistance(origin, direction, maxDistance) {
    if (!origin || !direction || !(maxDistance > 0)) return maxDistance;
    const ox = origin.x;
    const oy = origin.y;
    const oz = origin.z;
    const dx = direction.x;
    const dy = direction.y;
    const dz = direction.z;
    if (![ox, oy, oz, dx, dy, dz].every(Number.isFinite)) return maxDistance;

    let best = maxDistance;
    for (const solid of SOLIDS) {
      const t = slabEntry(ox, oy, oz, dx, dy, dz, solid);
      if (t !== null && t < best) best = t;
    }
    return best;
  }

  return { canOccupy, traceDistance, traceWorld };
}

const PARALLEL_EPSILON = 1e-9;

// 射线与一个高度 AABB 的最近交点参数 t；平行轴在区间外时直接判定不命中。
function slabEntry(ox, oy, oz, dx, dy, dz, solid) {
  let tMin = -Infinity;
  let tMax = Infinity;

  const clip = (origin, dir, min, max) => {
    if (Math.abs(dir) < PARALLEL_EPSILON) {
      return origin >= min && origin <= max;
    }
    let t1 = (min - origin) / dir;
    let t2 = (max - origin) / dir;
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    return tMin <= tMax;
  };

  if (!clip(ox, dx, solid.minX, solid.maxX)) return null;
  if (!clip(oy, dy, LAB_GROUND_Y, LAB_GROUND_Y + solid.height)) return null;
  if (!clip(oz, dz, solid.minZ, solid.maxZ)) return null;
  if (tMax < 0) return null;
  return tMin >= 0 ? tMin : 0;
}
