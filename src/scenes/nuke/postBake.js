// 核子危机在 bakeStaticWorld 之后的本地后处理。不改共享合批。
// 1) 把点光的漫反射打进图集自发光，再从场景里拿掉点光，标准材质着色器不再循环六盏灯。
// 2) 只切开远景 Basic 图集，恢复冷却塔等的视锥裁剪；厂区和阴影代理仍各是一整块。
import * as THREE from 'three';

const RECIPROCAL_PI = 1 / Math.PI;

function distanceAttenuation(dist, cutoff, decay) {
  let falloff = 1 / Math.max(dist ** decay, 0.01);
  if (cutoff > 0) {
    const t = Math.min(Math.max(1 - (dist / cutoff) ** 4, 0), 1);
    falloff *= t * t;
  }
  return falloff;
}

function atlasMeshes(root) {
  const meshes = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.atlasMesh) return;
    if (obj.isSkinnedMesh) return;
    meshes.push(obj);
  });
  return meshes;
}

/** 静态点光改成顶点自发光后移出场景，外观接近原来的室内补光。 */
export function bakePointLightsIntoAtlas(root) {
  const lights = [];
  root.traverse((obj) => {
    if (obj.isPointLight) lights.push(obj);
  });
  if (!lights.length) return 0;

  root.updateMatrixWorld(true);
  const worldPos = new THREE.Vector3();
  const worldNrm = new THREE.Vector3();
  const lightPos = new THREE.Vector3();
  const toLight = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();

  for (const mesh of atlasMeshes(root)) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const nrm = geo.getAttribute('normal');
    const col = geo.getAttribute('color');
    const em = geo.getAttribute('atlasEmissive');
    const props = geo.getAttribute('matProps');
    if (!pos || !em) continue;

    mesh.updateWorldMatrix(true, false);
    normalMatrix.getNormalMatrix(mesh.matrixWorld);

    for (let i = 0; i < pos.count; i += 1) {
      worldPos.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (nrm) worldNrm.fromBufferAttribute(nrm, i).applyMatrix3(normalMatrix).normalize();
      else worldNrm.set(0, 1, 0);

      let extraR = 0;
      let extraG = 0;
      let extraB = 0;
      const albedoR = col ? col.getX(i) : 1;
      const albedoG = col ? col.getY(i) : 1;
      const albedoB = col ? col.getZ(i) : 1;
      const metal = props ? props.getY(i) : 0;
      const diffuse = 1 - metal;

      for (const light of lights) {
        light.getWorldPosition(lightPos);
        toLight.subVectors(lightPos, worldPos);
        const dist = toLight.length();
        if (dist < 1e-5) continue;
        if (light.distance > 0 && dist >= light.distance) continue;
        const atten = distanceAttenuation(dist, light.distance, light.decay);
        if (atten <= 0) continue;
        const nDotL = Math.max(0, worldNrm.dot(toLight.multiplyScalar(1 / dist)));
        if (nDotL <= 0) continue;
        const scale = light.intensity * atten * nDotL * diffuse * RECIPROCAL_PI;
        extraR += albedoR * light.color.r * scale;
        extraG += albedoG * light.color.g * scale;
        extraB += albedoB * light.color.b * scale;
      }

      em.setXYZ(i, em.getX(i) + extraR, em.getY(i) + extraG, em.getZ(i) + extraB);
    }
    em.needsUpdate = true;
  }

  for (const light of lights) light.removeFromParent();
  return lights.length;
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

/** 只切开远景 Basic 图集。主厂区一块网格仍在视锥里，切开只会增加调用。 */
export function chunkAtlasMeshes(root, cellSize = 48) {
  const meshes = atlasMeshes(root).filter((mesh) => mesh.material && mesh.material.isMeshBasicMaterial);
  let chunks = 0;
  for (const mesh of meshes) chunks += splitOne(mesh, root, cellSize);
  return chunks;
}
