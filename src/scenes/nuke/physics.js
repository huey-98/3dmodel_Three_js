// 核子危机的碰撞与地面高度。逻辑与炙热沙城相同，区域数据来自本场景。
// groundAt 只认不高于脚底 + 台阶余量的地面，站在楼板上不会被更高的楼板抬走；
// blockedAt 里 solid 默认全高，带 bottom/top 的只在对应高度段挡人；
// platform 只在“高于脚底 + 余量、且底面低于膝盖”时挡人，
// 这样架空天桥、楼上地板、洞顶都不会拦住楼下通道，而实心板（deep）侧壁全程挡人。

import { STEP_UP, EYE_HEIGHT } from './constants.js';
import { ZONES, A_WALL_TOP } from './layout.js';

const QUERY_CELL = 8;

function cellKey(cx, cz) {
  return `${cx},${cz}`;
}

function buildCells(items, size) {
  const map = new Map();
  for (const item of items) {
    const x0 = Math.floor(item.minX / size);
    const x1 = Math.floor(item.maxX / size);
    const z0 = Math.floor(item.minZ / size);
    const z1 = Math.floor(item.maxZ / size);
    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cz = z0; cz <= z1; cz += 1) {
        const key = cellKey(cx, cz);
        let arr = map.get(key);
        if (!arr) {
          arr = [];
          map.set(key, arr);
        }
        arr.push(item);
      }
    }
  }
  return map;
}

/** 把碰撞盒打进格子，地面和阻挡只查落点附近。 */
export function indexWorld(world) {
  world._cellSize = QUERY_CELL;
  world._platCells = buildCells(world.platforms, QUERY_CELL);
  world._solidCells = buildCells(world.solids, QUERY_CELL);
}

function forNearby(map, size, x, z, r, fn) {
  if (!map) return;
  const x0 = Math.floor((x - r) / size);
  const x1 = Math.floor((x + r) / size);
  const z0 = Math.floor((z - r) / size);
  const z1 = Math.floor((z + r) / size);
  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cz = z0; cz <= z1; cz += 1) {
      const arr = map.get(cellKey(cx, cz));
      if (!arr) continue;
      for (const item of arr) fn(item);
    }
  }
}

export function boxOverlaps(x, z, box, r) {
  return x > box.minX - r && x < box.maxX + r
    && z > box.minZ - r && z < box.maxZ + r;
}

// 脚底在 feet 时，(x,z) 处可站立的最高地面；没有则返回 -Infinity（继续下坠）。
export function groundAt(world, x, z, r, feet) {
  let y = -Infinity;
  const limit = feet + STEP_UP + 0.06;
  const visit = (plat) => {
    if (plat.top > limit) return;
    if (!boxOverlaps(x, z, plat, r)) return;
    if (plat.top > y) y = plat.top;
  };
  if (world._platCells) forNearby(world._platCells, world._cellSize, x, z, r, visit);
  else for (const plat of world.platforms) visit(plat);
  return y;
}

export function blockedAt(world, x, z, r, feet) {
  let hit = false;
  const visitSolid = (solid) => {
    if (hit) return;
    if (solid.top <= feet + STEP_UP) return;        // 顶面在脚下：从上面跨过
    if (solid.bottom >= feet + EYE_HEIGHT) return;  // 底面高过头顶：从下面穿过
    if (boxOverlaps(x, z, solid, r)) hit = true;
  };
  const visitPlat = (plat) => {
    if (hit) return;
    if (plat.noBlock) return;                    // 楼梯踏面只管落脚，不做水平阻挡
    if (plat.top <= feet + STEP_UP) return;      // 可以踩上去的高度不算墙
    if (plat.bottom >= feet + 0.55) return;      // 底面在膝盖以上：从下方穿过没问题
    if (boxOverlaps(x, z, plat, r)) hit = true;
  };
  if (world._solidCells) forNearby(world._solidCells, world._cellSize, x, z, r, visitSolid);
  else for (const solid of world.solids) visitSolid(solid);
  if (hit) return true;
  if (world._platCells) forNearby(world._platCells, world._cellSize, x, z, r, visitPlat);
  else for (const plat of world.platforms) visitPlat(plat);
  return hit;
}

// 水平移动一次：先试整步，再试只改 X、只改 Z，贴着墙滑过去。
export function slideMove(world, position, dx, dz, r, feet = position.y) {
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return false;
  if (!blockedAt(world, position.x + dx, position.z + dz, r, feet)) {
    position.x += dx;
    position.z += dz;
    return true;
  }
  let moved = false;
  if (!blockedAt(world, position.x + dx, position.z, r, feet)) {
    position.x += dx;
    moved = true;
  }
  if (!blockedAt(world, position.x, position.z + dz, r, feet)) {
    position.z += dz;
    moved = true;
  }
  return moved;
}

// 着地移动按短步前进并跟随相邻踏面；重力仍由调用方每帧只计算一次。
export function walkGround(world, position, dx, dz, r, feet) {
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance) || distance === 0) return feet;
  const count = Math.ceil(distance / 0.1);
  let y = feet;
  for (let i = 0; i < count; i += 1) {
    const stepX = dx / count;
    const stepZ = dz / count;
    if (!slideMove(world, position, stepX, stepZ, r, y)) break;
    const floor = groundAt(world, position.x, position.z, r, y);
    // groundAt 已限制上升高度；较低楼层不吸附，继续交给帧更新下落。
    if (Number.isFinite(floor) && y - floor <= STEP_UP + 0.06) y = floor;
  }
  return y;
}

// 当前在哪个点位：区域要同时框住平面点和脚底高度，取面积最小者。
export function zoneAt(x, z, feet) {
  let best = null;
  let bestArea = Infinity;
  for (const zone of ZONES) {
    if (x < zone.x0 || x > zone.x1 || z < zone.z0 || z > zone.z1) continue;
    if (Number.isFinite(feet) && (feet < zone.y0 || feet > zone.y1)) continue;
    const area = (zone.x1 - zone.x0) * (zone.z1 - zone.z0);
    if (area < bestArea) {
      best = zone;
      bestArea = area;
    }
  }
  return best ? best.name : '厂区外圈';
}

export function ceilingAt(room, position) {
  if (!room) return Infinity;
  if (room.decks) {
    const { x, y, z } = position;
    for (const deck of room.decks) {
      if (y < deck.bottom && x >= deck.x0 && x <= deck.x1 && z >= deck.z0 && z <= deck.z1) return deck.bottom;
    }
  }
  if (!room.ceiling) return room.maxY;
  const { axis, start, slope } = room.ceiling;
  return start + slope * (position[axis] - (axis === 'x' ? room.minX : room.minZ));
}

// 第三人称镜头不穿楼：从目标沿 dir 还能在盒子内走多远。
export function maxRayInside(origin, dir, box) {
  let tExit = Infinity;
  // 相机向上穿过检修桥底面时截短射线，桥边没有墙，横向视线仍能通过。
  if (box.decks && dir.y > 1e-8) {
    for (const deck of box.decks) {
      const t = (deck.bottom - origin.y) / dir.y;
      if (t <= 0) continue;
      const x = origin.x + dir.x * t;
      const z = origin.z + dir.z * t;
      if (x >= deck.x0 && x <= deck.x1 && z >= deck.z0 && z <= deck.z1) tExit = Math.min(tExit, t);
    }
  }
  // 楼梯顶棚和台阶平行，朝坡下看时也要检查相机到斜顶的距离。
  if (box.ceiling) {
    const { axis, slope } = box.ceiling;
    const height = ceilingAt(box, origin);
    const towardRoof = dir.y - slope * dir[axis];
    if (towardRoof > 1e-8) tExit = (height - origin.y) / towardRoof;
  }
  const axes = [
    ['x', box.minX, box.maxX],
    ['y', box.minY, box.maxY],
    ['z', box.minZ, box.maxZ],
  ];
  for (const [axis, min, max] of axes) {
    const o = origin[axis];
    const d = dir[axis];
    if (Math.abs(d) < 1e-8) {
      if (o < min || o > max) return 0;
      continue;
    }
    tExit = Math.min(tExit, Math.max((min - o) / d, (max - o) / d));
  }
  return Number.isFinite(tExit) ? Math.max(0, tExit) : 0;
}

// 东楼和 A 厅只在相接的房间和门洞之间延续射线。楼板底、门楣或实墙仍会截断镜头。
export function cameraReach(world, origin, dir, room, limit) {
  let distance = maxRayInside(origin, dir, room);
  while (room.connected && distance < limit) {
    const t = distance + 0.001;
    const next = roomAt(world, origin.x + dir.x * t, origin.z + dir.z * t, origin.y + dir.y * t);
    if (!next?.connected || next === room) break;
    const end = maxRayInside(origin, dir, next);
    if (end <= t) break;
    distance = end;
    room = next;
  }
  return distance;
}

// 西南屋面是开放区域，主楼南墙仍会截断第三人称镜头。
export function roofCameraReach(origin, dir, limit) {
  const wall = [
    [origin.x, dir.x, 6, 20],
    [origin.y, dir.y, 0, A_WALL_TOP],
    [origin.z, dir.z, 32, 32.6],
  ];
  let enter = 0;
  let exit = limit;
  for (const [position, direction, min, max] of wall) {
    if (Math.abs(direction) < 1e-8) {
      if (position < min || position > max) return limit;
      continue;
    }
    const a = (min - position) / direction;
    const b = (max - position) / direction;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (enter > exit) return limit;
  }
  return Math.max(0.001, enter - 0.12);
}

// 水平落在爬梯抓住体积里，且脚底还在梯身高度内。
export function ladderAt(world, x, z, feet) {
  const ladders = world.ladders;
  if (!ladders) return null;
  for (const lad of ladders) {
    if (feet < lad.bottom - 0.35 || feet > lad.top + 0.25) continue;
    if (x > lad.minX && x < lad.maxX && z > lad.minZ && z < lad.maxZ) return lad;
  }
  return null;
}

// 脚底正踩在楼梯踏面上时返回该踏面，用来把水平输入约束到楼梯方向。
export function stairAt(world, x, z, feet) {
  const list = world.stairPlatforms || world.platforms;
  for (const plat of list) {
    if (!plat.stair) continue;
    // 相邻两级共用踏步边缘，站在接缝上仍按楼梯方向移动。
    if (x < plat.minX || x >= plat.maxX || z < plat.minZ || z >= plat.maxZ) continue;
    if (Math.abs(feet - plat.top) > 0.6) continue;
    return plat;
  }
  return null;
}

export function roomAt(world, x, z, y) {
  for (const room of world.rooms) {
    if (x >= room.minX && x <= room.maxX && z >= room.minZ && z <= room.maxZ
      && y >= room.minY && y <= room.maxY) return room;
  }
  return null;
}
