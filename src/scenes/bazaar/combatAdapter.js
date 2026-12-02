import { createWorldTrace } from '../../shared/worldTrace.js';
import { GRAVITY, groundAt, slideMove } from './physics.js';

// 把荒漠迷城的地图能力包成战斗可用的 arena：地面、水平移动、地图射线与重力。
// 玩家移动、镜头和地图几何仍归本场景，战斗只通过这组方法询问。

// 敌人不进屋子：封闭的房间（小卖部、西楼二楼）当禁入区，开放的棚子可以进。
// 用移动半径外扩一点，避免贴着门槛卡住。
function insideClosedRoom(world, x, z, r) {
  for (const room of world.rooms) {
    if (room.open) continue;
    if (x > room.minX - r && x < room.maxX + r
      && z > room.minZ - r && z < room.maxZ + r) return true;
  }
  return false;
}

export function createBazaarCombatArena(world) {
  const traceWorld = createWorldTrace(world.group);

  return {
    gravity: GRAVITY,

    // 保留本图脚底语义：没有平台时地面是 0，不是 -Infinity。
    groundAt(x, z, r, feetY) {
      return groundAt(world, x, z, r, feetY);
    },

    // 原地改 X/Z，返回是否移动。先按整步查禁入区，再交给本图物理贴墙滑。
    tryMove(position, dx, dz, r) {
      if (!Number.isFinite(dx) || !Number.isFinite(dz)) return false;
      if (insideClosedRoom(world, position.x + dx, position.z + dz, r)) return false;
      return slideMove(world, position, dx, dz, r);
    },

    traceWorld,

    // 本图有地面兜底，正常地图位置不会越界；只有异常坐标才算越界。
    isOutOfBounds(position) {
      return !Number.isFinite(position.y) || position.y < -50;
    },
  };
}
