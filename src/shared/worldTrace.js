import * as THREE from 'three';

const TRIANGLES_PER_BLOCK = 24;
const meshRaycast = THREE.Mesh.prototype.raycast;

function supportsTraceBlocks(mesh) {
  const geometry = mesh.geometry;
  const position = geometry?.attributes.position;
  return Boolean(mesh.userData.staticAtlas && mesh.raycast === meshRaycast && !mesh.isSkinnedMesh
    && geometry && !geometry.index && position && !position.isInterleavedBufferAttribute
    && position.count >= 300 && position.count % 3 === 0
    && mesh.material && !Array.isArray(mesh.material) && !mesh.morphTargetInfluences
    && geometry.drawRange.start === 0 && geometry.drawRange.count === Infinity);
}

// 仅为静态合批的普通非索引网格建立局部包围盒。代理共享只读顶点属性，
// drawRange 属于代理几何，不修改渲染用的几何体。
function makeTraceBlocks(mesh) {
  if (!supportsTraceBlocks(mesh)) return null;
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;

  const blocks = [];
  const point = new THREE.Vector3();
  for (let start = 0; start < position.count; start += TRIANGLES_PER_BLOCK * 3) {
    const count = Math.min(TRIANGLES_PER_BLOCK * 3, position.count - start);
    const box = new THREE.Box3();
    for (let i = start; i < start + count; i++) box.expandByPoint(point.fromBufferAttribute(position, i));
    const magnitude = Math.max(1, box.min.length(), box.max.length());
    box.expandByScalar(magnitude * 1e-12);
    blocks.push({ box, start, count });
  }
  const proxyGeometry = new THREE.BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) proxyGeometry.setAttribute(name, geometry.attributes[name]);
  proxyGeometry.boundingSphere = geometry.boundingSphere;
  const proxy = new THREE.Mesh(proxyGeometry, mesh.material);
  proxy.matrixWorld = mesh.matrixWorld;
  return { geometry, position, version: position.version, blocks, proxy };
}

// 地图几何射线：只查传入的 target（通常是地图根 group），不混入敌人、枪模和特效。
// 各图的命中阈值原本散在玩家射击、敌人射击和视线检测里，这里用 options 保留原差异：
//   near        最近有效距离（玩家 0.05，敌人 0.4）
//   endMargin   终点前的余量（视线检测排除最后 0.02 米，避免打到目标本身）
//   requireFace 必须带回命中面（玩家弹孔需要面法线）
//   flipNormal  法线翻到朝向射线来的一侧
export function createWorldTrace(target) {
  const raycaster = new THREE.Raycaster();
  const blocksByMesh = new WeakMap();
  const localRay = new THREE.Ray();
  const inverse = new THREE.Matrix4();
  target?.traverse((object) => {
    if (object.userData.staticAtlas) {
      const entry = makeTraceBlocks(object);
      if (entry) blocksByMesh.set(object, entry);
    }
  });

  function intersect(object, hits) {
    let propagate = true;
    if (object.layers.test(raycaster.layers)) {
      const entry = blocksByMesh.get(object);
      // 变更过的几何、材质类型或自定义 raycast 交给 Three.js 原实现。
      if (entry && object.geometry === entry.geometry
        && object.geometry.attributes.position === entry.position && entry.position.version === entry.version
        && supportsTraceBlocks(object)
        && object.matrixWorld.determinant() !== 0) {
        localRay.copy(raycaster.ray).applyMatrix4(inverse.copy(object.matrixWorld).invert());
        const { proxy, blocks } = entry;
        proxy.material = object.material;
        proxy.matrixWorld = object.matrixWorld;
        const candidates = object.geometry.boundingBox && !localRay.intersectsBox(object.geometry.boundingBox) ? [] : blocks;
        for (const block of candidates) {
          if (!localRay.intersectsBox(block.box)) continue;
          proxy.geometry.setDrawRange(block.start, block.count);
          const first = hits.length;
          meshRaycast.call(proxy, raycaster, hits);
          for (let i = first; i < hits.length; i++) hits[i].object = object;
        }
      } else {
        if (object.raycast(raycaster, hits) === false) propagate = false;
      }
    }
    if (propagate) for (const child of object.children) intersect(child, hits);
  }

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
    const hits = [];
    intersect(target, hits);
    hits.sort((a, b) => a.distance - b.distance);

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
