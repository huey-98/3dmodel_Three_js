// 一次开火的结果分派：miss / wall / enemy 三态。
// 消费方必须显式判断 kind，不能用 Boolean(result) 判断是否命中——miss 也是对象。

// 玩家射线打地图时的过滤条件：贴墙的近端、必须带回命中面、法线朝向射线来的一侧。
export const WALL_OPTIONS = { near: 0.05, requireFace: true, flipNormal: true };

export function missShot() {
  return { kind: 'miss' };
}

export function wallShot(hit) {
  return { kind: 'wall', point: hit.point, normal: hit.normal };
}

export function enemyShot(hit, { killed = false, damage = 0 } = {}) {
  return { kind: 'enemy', point: hit.point, normal: hit.normal, killed, damage };
}

// 墙和敌人各取最近命中；等距时按原逻辑由墙挡住。
export function shotHitKind({ wall, target }) {
  if (target && (!wall || target.distance < wall.distance)) return 'enemy';
  if (wall) return 'wall';
  return 'miss';
}

// 只查地图的结算：自由试枪、以及任何不接战斗的页面走这里。地图只查一次。
export function traceWorldShot(traceWorld, origin, direction, reach, options = WALL_OPTIONS) {
  if (!traceWorld) return missShot();
  const hit = traceWorld(origin, direction, reach, options);
  return hit ? wallShot(hit) : missShot();
}

// 接了战斗时的一次开火：地图查一次、敌人命中盒查一次，最近者胜出。
// 返回原始的 wall / target 命中信息，交给调用方结算伤害与特效。
export function pickShotTarget({
  traceWorld, pickTarget, origin, direction, reach, options = WALL_OPTIONS,
}) {
  const wall = traceWorld ? traceWorld(origin, direction, reach, options) : null;
  const target = pickTarget ? pickTarget(origin, direction, reach) : null;
  return { wall, target, kind: shotHitKind({ wall, target }) };
}
