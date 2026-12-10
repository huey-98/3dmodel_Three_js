import * as THREE from 'three';

/** 大面切成这么大的格子再测遮挡，避免整面中心在楼里就把露在外面的边也删掉。 */
export const FACE_TILE = 4;
/** 沿法线探出一点，贴面相邻的盒子会把这张面吃掉。 */
export const OCCLUDE_EPS = 0.08;
/** 与 helpers.js 的贴图世界尺度一致。 */
export const UV_PER_M = 0.5;

function applyBoxUv(geo, w, h, d, uvPerM) {
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const uv = geo.attributes.uv;
  const index = geo.index;
  if (!uv || !index || !geo.groups.length) return;
  for (let g = 0; g < geo.groups.length; g += 1) {
    const group = geo.groups[g];
    const su = faces[g][0] * uvPerM;
    const sv = faces[g][1] * uvPerM;
    const seen = new Set();
    for (let i = 0; i < group.count; i += 1) {
      const vi = index.getX(group.start + i);
      if (seen.has(vi)) continue;
      seen.add(vi);
      uv.setXY(vi, uv.getX(vi) * su, uv.getY(vi) * sv);
    }
  }
  uv.needsUpdate = true;
}

function sliceNonIndexed(geometry, verts) {
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) {
    const attr = geometry.getAttribute(name);
    const data = new Float32Array(verts.length * attr.itemSize);
    for (let i = 0; i < verts.length; i += 1) {
      const src = verts[i] * attr.itemSize;
      const dst = i * attr.itemSize;
      for (let k = 0; k < attr.itemSize; k += 1) data[dst + k] = attr.array[src + k];
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, attr.itemSize));
  }
  return out;
}

function axisAligned(mesh) {
  return Math.abs(mesh.rotation.x) < 1e-4
    && Math.abs(mesh.rotation.y) < 1e-4
    && Math.abs(mesh.rotation.z) < 1e-4;
}

/**
 * 删掉轴对齐盒子里完全埋进另一只盒子的三角面。
 * 外观只留并集体的外皮，碰撞仍用原来的 AABB 登记，不读这些网格。
 */
export function stripInternalBoxFaces(meshes, { tile = FACE_TILE, eps = OCCLUDE_EPS, uvPerM = UV_PER_M } = {}) {
  const occluders = [];
  for (const mesh of meshes) {
    const params = mesh?.geometry?.parameters;
    if (!params || !axisAligned(mesh)) continue;
    const { width: w, height: h, depth: d } = params;
    const x = mesh.position.x;
    const y = mesh.position.y;
    const z = mesh.position.z;
    occluders.push({
      mesh,
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  }

  function buried(x, y, z, self) {
    for (const box of occluders) {
      if (box.mesh === self) continue;
      if (x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY && z >= box.minZ && z <= box.maxZ) {
        return true;
      }
    }
    return false;
  }

  for (const mesh of meshes) {
    const geo = mesh.geometry;
    const params = geo?.parameters;
    if (!params || !axisAligned(mesh)) continue;
    const { width: w, height: h, depth: d } = params;
    const sx = Math.max(1, Math.ceil(w / tile - 1e-6));
    const sy = Math.max(1, Math.ceil(h / tile - 1e-6));
    const sz = Math.max(1, Math.ceil(d / tile - 1e-6));
    const needTiles = sx > 1 || sy > 1 || sz > 1;
    let src = geo;
    if (needTiles) {
      src = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
      applyBoxUv(src, w, h, d, uvPerM);
    }
    const nonIndexed = src.index ? src.toNonIndexed() : src.clone();
    if (src !== geo) src.dispose();
    if (!nonIndexed.getAttribute('normal')) nonIndexed.computeVertexNormals();
    const pos = nonIndexed.getAttribute('position');
    const nrm = nonIndexed.getAttribute('normal');
    const keep = [];
    const px = mesh.position.x;
    const py = mesh.position.y;
    const pz = mesh.position.z;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      let nx = (nrm.getX(i) + nrm.getX(i + 1) + nrm.getX(i + 2)) / 3;
      let ny = (nrm.getY(i) + nrm.getY(i + 1) + nrm.getY(i + 2)) / 3;
      let nz = (nrm.getZ(i) + nrm.getZ(i + 1) + nrm.getZ(i + 2)) / 3;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      if (buried(px + cx + nx * eps, py + cy + ny * eps, pz + cz + nz * eps, mesh)) continue;
      keep.push(i, i + 1, i + 2);
    }
    if (keep.length === pos.count) {
      nonIndexed.dispose();
      continue;
    }
    if (!keep.length) {
      mesh.visible = false;
      nonIndexed.dispose();
      continue;
    }
    mesh.geometry = sliceNonIndexed(nonIndexed, keep);
    nonIndexed.dispose();
  }
}
