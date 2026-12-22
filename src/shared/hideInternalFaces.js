import * as THREE from 'three';

/** 大面按格子判断覆盖，保留露在建筑外面的边缘。 */
export const FACE_TILE = 4;
/** 沿法线探出一点，贴面相邻的盒子会把这张面吃掉。 */
export const OCCLUDE_EPS = 0.08;
const CONTACT_EPS = 1e-5;
const CELL_SIZE = 8;
const cell = (x) => Math.floor(x / CELL_SIZE);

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

function isPlainBox(mesh) {
  return mesh?.geometry?.type === 'BoxGeometry'
    && mesh.scale.x === 1 && mesh.scale.y === 1 && mesh.scale.z === 1
    && Math.abs(mesh.rotation.x) < 1e-4
    && Math.abs(mesh.rotation.y) < 1e-4
    && Math.abs(mesh.rotation.z) < 1e-4;
}

/**
 * 删掉轴对齐盒子里完全埋进另一只盒子的三角面。
 * 外观只留并集体的外皮，碰撞仍用原来的 AABB 登记，不读这些网格。
 */
export function stripInternalBoxFaces(meshes, { tile = FACE_TILE, eps = OCCLUDE_EPS, uvPerM = 0.48 } = {}) {
  // 能完全覆盖三角形的盒子必然包含其包围盒的最小角。查询时只需检查这一格。
  const columns = new Map();
  for (const mesh of meshes) {
    if (!isPlainBox(mesh) || !mesh.visible) continue;
    const mat = mesh.material;
    if (Array.isArray(mat) || !mat.visible || mat.transparent || mat.opacity < 1 || mat.alphaTest > 0) continue;
    const { width: w, height: h, depth: d } = mesh.geometry.parameters;
    const x = mesh.position.x;
    const y = mesh.position.y;
    const z = mesh.position.z;
    const box = {
      mesh,
      minX: x - w / 2 - CONTACT_EPS,
      maxX: x + w / 2 + CONTACT_EPS,
      minY: y - h / 2 - CONTACT_EPS,
      maxY: y + h / 2 + CONTACT_EPS,
      minZ: z - d / 2 - CONTACT_EPS,
      maxZ: z + d / 2 + CONTACT_EPS,
    };
    for (let ix = cell(box.minX); ix <= cell(box.maxX); ix++) {
      if (!columns.has(ix)) columns.set(ix, new Map());
      const column = columns.get(ix);
      for (let iz = cell(box.minZ); iz <= cell(box.maxZ); iz++) {
        if (!column.has(iz)) column.set(iz, []);
        column.get(iz).push(box);
      }
    }
  }

  const bounds = new THREE.Box3();
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  function fullyCoveredTriangle(self, pos, nrm, start) {
    // 三个顶点和外移后的三个顶点必须由同一实体覆盖。只测中心会挖掉柱子旁的地板。
    bounds.makeEmpty();
    normal.fromBufferAttribute(nrm, start);
    for (let j = 0; j < 3; j += 1) {
      point.fromBufferAttribute(pos, start + j).add(self.position);
      bounds.expandByPoint(point);
      bounds.expandByPoint(point.addScaledVector(normal, eps));
    }
    const { min, max } = bounds;
    const candidates = columns.get(cell(min.x))?.get(cell(min.z));
    if (!candidates) return false;
    for (const box of candidates) {
      if (box.mesh === self) continue;
      if (min.x >= box.minX && max.x <= box.maxX
        && min.y >= box.minY && max.y <= box.maxY
        && min.z >= box.minZ && max.z <= box.maxZ) return true;
    }
    return false;
  }

  for (const mesh of meshes) {
    if (!isPlainBox(mesh)) continue;
    const geo = mesh.geometry;
    const { width: w, height: h, depth: d } = geo.parameters;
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
    for (let i = 0; i + 2 < pos.count; i += 3) {
      if (fullyCoveredTriangle(mesh, pos, nrm, i)) continue;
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
