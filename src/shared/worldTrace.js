import * as THREE from 'three';

// 地图几何射线：只查传入的 target（通常是地图根 group），不混入敌人、枪模和特效。
// 各图的命中阈值原本散在玩家射击、敌人射击和视线检测里，这里用 options 保留原差异：
//   near        最近有效距离（玩家 0.05，敌人 0.4）
//   endMargin   终点前的余量（视线检测排除最后 0.02 米，避免打到目标本身）
//   requireFace 必须带回命中面（玩家弹孔需要面法线）
//   flipNormal  法线翻到朝向射线来的一侧
export function createWorldTrace(target) {
  const raycaster = new THREE.Raycaster();

  return function traceWorld(origin, direction, reach, options = {}) {
    if (!target || !(reach > 0)) return null;
    const {
      near = 0,
      endMargin = 0,
      requireFace = false,
      flipNormal = false,
    } = options;

    raycaster.set(origin, direction);
    raycaster.far = reach;
    const hits = raycaster.intersectObject(target, true);

    for (const hit of hits) {
      if (!hit.object.visible) continue;
      if (hit.distance <= near) continue;
      if (endMargin > 0 && hit.distance >= reach - endMargin) continue;
      if (requireFace && !hit.face) continue;
      const normal = hit.face
        ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
        : direction.clone().negate();
      if (flipNormal && normal.dot(direction) > 0) normal.negate();
      return { distance: hit.distance, point: hit.point.clone(), normal };
    }
    return null;
  };
}
