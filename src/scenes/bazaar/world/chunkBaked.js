import * as THREE from 'three';

// 图集合并后整张地图共用几个包围球，主相机无法按街区裁掉东半。
// 按局部 X 切开静态图集网格和阴影代理；篷布/布帘仍是一张会改顶点的网格。
const CUT_X = 18;

function splitGeometry(geometry, cutX) {
  const pos = geometry.getAttribute('position');
  if (!pos || pos.count < 6) return null;
  const triCount = (pos.count / 3) | 0;
  const assign = new Uint8Array(triCount);
  let n0 = 0;
  let n1 = 0;
  for (let t = 0; t < triCount; t += 1) {
    const i0 = t * 3;
    const cx = (pos.getX(i0) + pos.getX(i0 + 1) + pos.getX(i0 + 2)) / 3;
    if (cx < cutX) {
      assign[t] = 0;
      n0 += 1;
    } else {
      assign[t] = 1;
      n1 += 1;
    }
  }
  if (!n0 || !n1) return null;

  const names = Object.keys(geometry.attributes);
  const out = [new THREE.BufferGeometry(), new THREE.BufferGeometry()];
  const counts = [n0 * 3, n1 * 3];
  for (const name of names) {
    const src = geometry.getAttribute(name);
    const size = src.itemSize;
    const a = new Float32Array(counts[0] * size);
    const b = new Float32Array(counts[1] * size);
    const dst = [a, b];
    const cursor = [0, 0];
    for (let t = 0; t < triCount; t += 1) {
      const bin = assign[t];
      let w = cursor[bin];
      const start = t * 3 * size;
      const dstArr = dst[bin];
      for (let k = 0; k < size * 3; k += 1) dstArr[w + k] = src.array[start + k];
      cursor[bin] = w + size * 3;
    }
    out[0].setAttribute(name, new THREE.BufferAttribute(a, size));
    out[1].setAttribute(name, new THREE.BufferAttribute(b, size));
  }
  for (const geo of out) {
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
  }
  return out;
}

function cloneMesh(src, geometry, suffix) {
  const mesh = new THREE.Mesh(geometry, src.material);
  mesh.name = src.name ? `${src.name}:${suffix}` : suffix;
  mesh.castShadow = src.castShadow;
  mesh.receiveShadow = src.receiveShadow;
  mesh.renderOrder = src.renderOrder;
  mesh.frustumCulled = true;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(src.matrix);
  mesh.matrixWorldNeedsUpdate = true;
  mesh.layers.mask = src.layers.mask;
  mesh.userData = { ...src.userData };
  if (src.customDepthMaterial) mesh.customDepthMaterial = src.customDepthMaterial;
  return mesh;
}

export function chunkBakedWorld(root, animated, cutX = CUT_X) {
  const skip = new Set();
  for (const item of animated || []) {
    if (item.geo) skip.add(item.geo);
  }
  const meshes = [];
  root.traverse((obj) => {
    if (!obj.isMesh || obj.isSkinnedMesh) return;
    if (skip.has(obj.geometry)) return;
    if (obj.userData.atlasMesh || obj.name === 'shadowProxy') meshes.push(obj);
  });
  for (const mesh of meshes) {
    const parts = splitGeometry(mesh.geometry, cutX);
    if (!parts) continue;
    const parent = mesh.parent;
    const west = cloneMesh(mesh, parts[0], 'west');
    const east = cloneMesh(mesh, parts[1], 'east');
    mesh.geometry.dispose();
    mesh.removeFromParent();
    parent.add(west, east);
  }
}
