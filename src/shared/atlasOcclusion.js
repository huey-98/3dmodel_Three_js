const _cacheByRoot = new WeakMap();

function rayAabb(ox, oy, oz, dx, dy, dz, maxT, box) {
  let tmin = 0;
  let tmax = maxT;
  const minX = box.minX;
  const maxX = box.maxX;
  const minZ = box.minZ;
  const maxZ = box.maxZ;
  if (dx !== 0) {
    const inv = 1 / dx;
    let t0 = (minX - ox) * inv;
    let t1 = (maxX - ox) * inv;
    if (t0 > t1) [t0, t1] = [t1, t0];
    if (t0 > tmin) tmin = t0;
    if (t1 < tmax) tmax = t1;
    if (tmin > tmax) return -1;
  } else if (ox < minX || ox > maxX) return -1;
  if (dz !== 0) {
    const inv = 1 / dz;
    let t0 = (minZ - oz) * inv;
    let t1 = (maxZ - oz) * inv;
    if (t0 > t1) [t0, t1] = [t1, t0];
    if (t0 > tmin) tmin = t0;
    if (t1 < tmax) tmax = t1;
    if (tmin > tmax) return -1;
  } else if (oz < minZ || oz > maxZ) return -1;
  const minY = Number.isFinite(box.bottom) ? box.bottom : -1e6;
  const maxY = Number.isFinite(box.top) ? box.top : 1e6;
  if (dy !== 0) {
    const inv = 1 / dy;
    let t0 = (minY - oy) * inv;
    let t1 = (maxY - oy) * inv;
    if (t0 > t1) [t0, t1] = [t1, t0];
    if (t0 > tmin) tmin = t0;
    if (t1 < tmax) tmax = t1;
    if (tmin > tmax) return -1;
  } else if (oy < minY || oy > maxY) return -1;
  return tmin >= 0 ? tmin : (tmax >= 0 ? 0 : -1);
}

function blockedRay(ox, oy, oz, px, py, pz, solids) {
  const dx = px - ox;
  const dy = py - oy;
  const dz = pz - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.4) return false;
  const inv = 1 / dist;
  const maxT = dist - 0.2;
  const vx = dx * inv;
  const vy = dy * inv;
  const vz = dz * inv;
  for (const box of solids) {
    const t = rayAabb(ox, oy, oz, vx, vy, vz, maxT, box);
    if (t >= 0 && t < maxT) return true;
  }
  return false;
}

function pointInSolid(x, y, z, solids) {
  for (const box of solids) {
    if (x < box.minX || x > box.maxX || z < box.minZ || z > box.maxZ) continue;
    const minY = Number.isFinite(box.bottom) ? box.bottom : -1e6;
    const maxY = Number.isFinite(box.top) ? box.top : 1e6;
    if (y >= minY && y <= maxY) return true;
  }
  return false;
}

function snapshotSolids(solids) {
  const values = new Array(solids.length * 6);
  for (let i = 0; i < solids.length; i += 1) {
    const box = solids[i];
    const offset = i * 6;
    values[offset] = box.minX;
    values[offset + 1] = box.maxX;
    values[offset + 2] = box.minZ;
    values[offset + 3] = box.maxZ;
    values[offset + 4] = box.bottom;
    values[offset + 5] = box.top;
  }
  return values;
}

function sameSolids(snapshot, solids) {
  if (snapshot.length !== solids.length * 6) return false;
  for (let i = 0; i < solids.length; i += 1) {
    const box = solids[i];
    const offset = i * 6;
    if (snapshot[offset] !== box.minX || snapshot[offset + 1] !== box.maxX
      || snapshot[offset + 2] !== box.minZ || snapshot[offset + 3] !== box.maxZ
      || snapshot[offset + 4] !== box.bottom || snapshot[offset + 5] !== box.top) return false;
  }
  return true;
}

function collectMeshes(root, includeUp, solids) {
  const meshes = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.atlasMesh) return;
    const name = obj.name || '';
    const isDown = name.includes('|d');
    const isUp = name.includes('|u');
    if ((!isDown && !(includeUp && isUp)) || !obj.geometry.boundingBox) return;
    const bb = obj.geometry.boundingBox;
    const min = bb.min;
    const max = bb.max;
    const points = new Float64Array([
      min.x, min.y, min.z, max.x, min.y, min.z,
      min.x, max.y, min.z, max.x, max.y, min.z,
      min.x, min.y, max.z, max.x, min.y, max.z,
      min.x, max.y, max.z, max.x, max.y, max.z,
      (min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2,
    ]);
    let insideMask = 0;
    for (let i = 0; i < points.length; i += 3) {
      if (pointInSolid(points[i], points[i + 1], points[i + 2], solids)) insideMask |= (1 << (i / 3));
    }
    meshes.push({ obj, isDown, minX: min.x, maxX: max.x, minY: min.y, maxY: max.y, minZ: min.z, maxZ: max.z, points, insideMask, visible: true });
  });
  return meshes;
}

/**
 * 仅供对照测试。九点采样可能误隐藏整片可见墙地，不能用于地图渲染。
 * 默认只处理名字带 |d 的地下墙地切块。`includeUp` 时也处理 |u。
 * 远景、镂空、半透明不动。镜头在切块包围盒里则保留。
 * solids 与场景树按静态世界生命周期处理；solids 数值变化会使缓存失效。
 */
export function cullOccludedAtlas(root, camera, solids, { includeUp = false } = {}) {
  if (!root || !camera || !solids?.length) return 0;
  let cache = _cacheByRoot.get(root);
  if (!cache || cache.solidsRef !== solids || cache.includeUp !== includeUp || !sameSolids(cache.solidsSnapshot, solids)) {
    cache = {
      solidsRef: solids,
      solidsSnapshot: snapshotSolids(solids),
      includeUp,
      meshes: collectMeshes(root, includeUp, solids),
      cameraX: NaN, cameraY: NaN, cameraZ: NaN,
      hidden: 0,
    };
    _cacheByRoot.set(root, cache);
  }
  const ox = camera.position.x;
  const oy = camera.position.y;
  const oz = camera.position.z;
  if (ox === cache.cameraX && oy === cache.cameraY && oz === cache.cameraZ) {
    for (const entry of cache.meshes) entry.obj.visible = entry.visible;
    return cache.hidden;
  }
  cache.cameraX = ox;
  cache.cameraY = oy;
  cache.cameraZ = oz;
  let hidden = 0;
  for (const entry of cache.meshes) {
    const { obj, isDown, points, insideMask } = entry;
    if (ox >= entry.minX && ox <= entry.maxX && oy >= entry.minY && oy <= entry.maxY && oz >= entry.minZ && oz <= entry.maxZ) {
      entry.visible = true;
      obj.visible = true;
      continue;
    }
    let occluded = true;
    let tested = 0;
    for (let i = 0; i < points.length; i += 3) {
      if (insideMask & (1 << (i / 3))) continue;
      const px = points[i];
      const py = points[i + 1];
      const pz = points[i + 2];
      tested += 1;
      if (!blockedRay(ox, oy, oz, px, py, pz, solids)) {
        occluded = false;
        break;
      }
    }
    if (!isDown && tested === 0) occluded = false;
    entry.visible = !occluded;
    obj.visible = entry.visible;
    if (occluded) hidden += 1;
  }
  cache.hidden = hidden;
  return hidden;
}
