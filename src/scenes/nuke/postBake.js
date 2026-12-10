// 核子危机在 bakeStaticWorld 之后可用的本地后处理。不改共享合批。
// 点光烘焙在 @shared/bakePointLights.js。图集默认已把墙地按 48 米切开，
// 远景 MeshBasic 合成一张以减少绘制；本文件仍提供按格子切开 atlas:basic| 的助手。
import * as THREE from 'three';
import { bakePointLightsIntoAtlas } from '../../shared/bakePointLights.js';

export { bakePointLightsIntoAtlas };

function atlasMeshes(root) {
  const meshes = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.atlasMesh) return;
    if (obj.isSkinnedMesh) return;
    meshes.push(obj);
  });
  return meshes;
}

function cellKey(x, z, cellSize) {
  return `${Math.floor(x / cellSize)}|${Math.floor(z / cellSize)}`;
}

function copyMeshSettings(src, dst) {
  dst.castShadow = src.castShadow;
  dst.receiveShadow = src.receiveShadow;
  dst.renderOrder = src.renderOrder;
  dst.layers.mask = src.layers.mask;
  dst.frustumCulled = true;
  dst.matrixAutoUpdate = false;
  dst.matrix.copy(src.matrix);
  dst.matrixWorldNeedsUpdate = true;
  dst.userData.noMerge = true;
  dst.userData.atlasMesh = src.userData.atlasMesh;
}

function geometryFromIndices(src, indices) {
  const next = new THREE.BufferGeometry();
  const n = indices.length;
  for (const name of Object.keys(src.attributes)) {
    const attr = src.getAttribute(name);
    const item = attr.itemSize;
    const Ctor = attr.array.constructor;
    const arr = new Ctor(n * item);
    const from = attr.array;
    for (let i = 0; i < n; i += 1) {
      const srcIndex = indices[i] * item;
      const dstIndex = i * item;
      for (let k = 0; k < item; k += 1) arr[dstIndex + k] = from[srcIndex + k];
    }
    const nextAttr = new THREE.BufferAttribute(arr, item);
    nextAttr.normalized = attr.normalized;
    next.setAttribute(name, nextAttr);
  }
  next.computeBoundingBox();
  next.computeBoundingSphere();
  return next;
}

function splitOne(mesh, root, cellSize) {
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position');
  if (!pos || pos.count < 6) return 0;
  const index = geo.index;
  const triCount = index ? index.count / 3 : pos.count / 3;
  const bins = new Map();

  for (let t = 0; t < triCount; t += 1) {
    let i0;
    let i1;
    let i2;
    if (index) {
      i0 = index.getX(t * 3);
      i1 = index.getX(t * 3 + 1);
      i2 = index.getX(t * 3 + 2);
    } else {
      i0 = t * 3;
      i1 = t * 3 + 1;
      i2 = t * 3 + 2;
    }
    const cx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3;
    const cz = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;
    const key = cellKey(cx, cz, cellSize);
    let bin = bins.get(key);
    if (!bin) {
      bin = [];
      bins.set(key, bin);
    }
    bin.push(i0, i1, i2);
  }

  if (bins.size <= 1) return 0;

  for (const [key, indices] of bins) {
    const child = new THREE.Mesh(geometryFromIndices(geo, indices), mesh.material);
    child.name = `${mesh.name}:${key}`;
    copyMeshSettings(mesh, child);
    root.add(child);
  }
  mesh.removeFromParent();
  geo.dispose();
  return bins.size;
}

/** 只切开远景 `atlas:basic|` 图集。厂区 `std|opaque` 已按图集切块，默认世界组装不再二次切远景。 */
export function chunkAtlasMeshes(root, cellSize = 48) {
  const meshes = atlasMeshes(root).filter((mesh) => (
    mesh.material
    && mesh.material.isMeshBasicMaterial
    && String(mesh.name).startsWith('atlas:basic|')
  ));
  let chunks = 0;
  for (const mesh of meshes) chunks += splitOne(mesh, root, cellSize);
  return chunks;
}
