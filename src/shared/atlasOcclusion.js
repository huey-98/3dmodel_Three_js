const _corners = new Array(9);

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
    if (t0 > t1) {
      const tmp = t0;
      t0 = t1;
      t1 = tmp;
    }
    if (t0 > tmin) tmin = t0;
    if (t1 < tmax) tmax = t1;
    if (tmin > tmax) return -1;
  } else if (ox < minX || ox > maxX) return -1;
  if (dz !== 0) {
    const inv = 1 / dz;
    let t0 = (minZ - oz) * inv;
    let t1 = (maxZ - oz) * inv;
    if (t0 > t1) {
      const tmp = t0;
      t0 = t1;
      t1 = tmp;
    }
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
    if (t0 > t1) {
      const tmp = t0;
      t0 = t1;
      t1 = tmp;
    }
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

/**
 * 把完全被 solids 挡住的图集切块关掉。八个角和中心只要有一点能看见就保留。
 * 默认只处理名字带 |d 的地下墙地切块。`includeUp` 时也处理 |u。
 * 远景、镂空、半透明不动。镜头在切块包围盒里则保留。
 * |d：采样点全在实心里也关掉（地下室埋在楼体里）。
 * |u：采样点全在实心里则保留，避免把看得见的外墙当体积内部删掉。
 */
export function cullOccludedAtlas(root, camera, solids, { includeUp = false } = {}) {
  if (!root || !camera || !solids?.length) return 0;
  const ox = camera.position.x;
  const oy = camera.position.y;
  const oz = camera.position.z;
  let hidden = 0;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.atlasMesh) return;
    const name = obj.name || '';
    const isDown = name.includes('|d');
    const isUp = name.includes('|u');
    if (!isDown && !(includeUp && isUp)) return;
    const bb = obj.geometry.boundingBox;
    if (!bb) return;
    if (ox >= bb.min.x && ox <= bb.max.x && oy >= bb.min.y && oy <= bb.max.y && oz >= bb.min.z && oz <= bb.max.z) {
      obj.visible = true;
      return;
    }
    const cx = (bb.min.x + bb.max.x) / 2;
    const cy = (bb.min.y + bb.max.y) / 2;
    const cz = (bb.min.z + bb.max.z) / 2;
    _corners[0] = [bb.min.x, bb.min.y, bb.min.z];
    _corners[1] = [bb.max.x, bb.min.y, bb.min.z];
    _corners[2] = [bb.min.x, bb.max.y, bb.min.z];
    _corners[3] = [bb.max.x, bb.max.y, bb.min.z];
    _corners[4] = [bb.min.x, bb.min.y, bb.max.z];
    _corners[5] = [bb.max.x, bb.min.y, bb.max.z];
    _corners[6] = [bb.min.x, bb.max.y, bb.max.z];
    _corners[7] = [bb.max.x, bb.max.y, bb.max.z];
    _corners[8] = [cx, cy, cz];
    let occluded = true;
    let tested = 0;
    for (let i = 0; i < 9; i += 1) {
      const p = _corners[i];
      if (pointInSolid(p[0], p[1], p[2], solids)) continue;
      tested += 1;
      if (!blockedRay(ox, oy, oz, p[0], p[1], p[2], solids)) {
        occluded = false;
        break;
      }
    }
    if (!isDown && tested === 0) occluded = false;
    obj.visible = !occluded;
    if (occluded) hidden += 1;
  });
  return hidden;
}
