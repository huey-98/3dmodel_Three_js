import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { atlasMergeStatic, bakePalmBones, bakeVertexAnimated } from './atlasMerge.js';

/** 阴影代理所在层。主相机仍只看第 0 层，所以代理不会进入彩色 pass。 */
export const SHADOW_PROXY_LAYER = 1;
/** 运行时阴影贴图边长。场景里仍写 2048，enableShadowProxyOn 会压到这个值。 */
export const SHADOW_MAP_SIZE = 512;
/** 把场景给的正交阴影范围往里收，让 512 贴图盖在可玩区域而不是空白远景。 */
const SHADOW_FRUSTUM_SCALE = 0.78;
const SHADOW_FAR_SCALE = 0.82;

function materialKey(mat) {
  if (!mat) return 'none';
  const color = mat.color && mat.color.getHexString ? mat.color.getHexString() : '';
  const emissive = mat.emissive && mat.emissive.getHexString ? mat.emissive.getHexString() : '';
  return [
    mat.type,
    mat.map ? mat.map.uuid : '',
    mat.alphaMap ? mat.alphaMap.uuid : '',
    mat.lightMap ? mat.lightMap.uuid : '',
    mat.aoMap ? mat.aoMap.uuid : '',
    mat.emissiveMap ? mat.emissiveMap.uuid : '',
    color,
    emissive,
    mat.roughness ?? '',
    mat.metalness ?? '',
    mat.opacity ?? '',
    mat.transparent ? 1 : 0,
    mat.alphaTest ?? '',
    mat.side ?? '',
    mat.emissiveIntensity ?? '',
    mat.vertexColors ? 1 : 0,
    mat.wireframe ? 1 : 0,
    mat.blending ?? '',
    mat.depthWrite === false ? 0 : 1,
    mat.depthTest === false ? 0 : 1,
    mat.fog === false ? 0 : 1,
    mat.flatShading ? 1 : 0,
    mat.polygonOffset ? 1 : 0,
    mat.polygonOffsetFactor ?? '',
    mat.polygonOffsetUnits ?? '',
  ].join('|');
}

function batchKey(mesh) {
  const mat = mesh.material;
  if (!mat || Array.isArray(mat)) return null;
  return [
    materialKey(mat),
    mesh.receiveShadow ? 1 : 0,
    mesh.renderOrder || 0,
    mesh.layers.mask,
  ].join('::');
}

const _rel = new THREE.Matrix4();
const _invRoot = new THREE.Matrix4();

function relativeMatrix(mesh, root) {
  return _rel.copy(_invRoot.copy(root.matrixWorld).invert()).multiply(mesh.matrixWorld);
}

function cloneForMerge(mesh, root) {
  const src = mesh.geometry;
  const cloned = src.index ? src.toNonIndexed() : src.clone();
  cloned.applyMatrix4(relativeMatrix(mesh, root));
  if (!cloned.getAttribute('normal')) cloned.computeVertexNormals();
  if (!cloned.getAttribute('uv')) {
    const n = cloned.getAttribute('position').count;
    cloned.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  for (const name of Object.keys(cloned.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') cloned.deleteAttribute(name);
  }
  cloned.morphAttributes = {};
  cloned.morphTargetsRelative = false;
  return cloned;
}

function positionOnly(geometry) {
  const slim = new THREE.BufferGeometry();
  slim.setAttribute('position', geometry.getAttribute('position').clone());
  geometry.dispose();
  return slim;
}

export function shouldSkip(mesh, skip) {
  if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh) return true;
  if (mesh.userData.noMerge) return true;
  if (!mesh.geometry || !mesh.geometry.attributes.position) return true;
  if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length) return true;
  if (skip.has(mesh) || skip.has(mesh.geometry)) return true;
  for (let p = mesh.parent; p; p = p.parent) {
    if (skip.has(p) || p.userData.dynamicTransform) return true;
  }
  return false;
}

export function skipFromAnimated(animated) {
  const skip = new Set();
  for (const item of animated || []) {
    if (item.obj) {
      item.obj.userData.dynamicTransform = true;
      item.obj.traverse((obj) => {
        skip.add(obj);
        if (obj.geometry) skip.add(obj.geometry);
      });
    }
    if (item.geo) skip.add(item.geo);
  }
  return skip;
}

/**
 * 把根节点下外观相同的静态网格合并成更少的 Mesh。
 * 几何在根节点局部空间合并，所以带缩放的世界（荒漠迷城 MAP_SCALE）不会被乘两次。
 */
export function mergeStaticMeshes(root, { skip = new Set(), direct = false } = {}) {
  if (!root) return { sourceMeshes: 0, mergedMeshes: 0, keptMeshes: 0, batches: 0 };

  root.updateMatrixWorld(true);

  const buckets = new Map();
  const visit = (obj) => {
    if (shouldSkip(obj, skip)) return;
    const key = batchKey(obj);
    if (!key) return;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: obj.material,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        renderOrder: obj.renderOrder,
        layers: obj.layers.mask,
        items: [],
      };
      buckets.set(key, bucket);
    }
    bucket.items.push(obj);
  };
  if (direct) {
    for (const child of root.children) visit(child);
  } else {
    root.traverse(visit);
  }

  let mergedMeshes = 0;
  let sourceMeshes = 0;
  let keptMeshes = 0;

  for (const bucket of buckets.values()) {
    if (bucket.items.length < 2) {
      keptMeshes += bucket.items.length;
      continue;
    }

    const clones = [];
    for (const mesh of bucket.items) clones.push(cloneForMerge(mesh, root));
    const merged = mergeGeometries(clones, false);
    for (const geo of clones) geo.dispose();
    if (!merged) {
      keptMeshes += bucket.items.length;
      continue;
    }

    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.renderOrder = bucket.renderOrder;
    mesh.layers.mask = bucket.layers;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.identity();
    mesh.matrixWorldNeedsUpdate = true;

    for (const item of bucket.items) item.removeFromParent();
    root.add(mesh);
    sourceMeshes += bucket.items.length;
    mergedMeshes += 1;
  }

  return {
    sourceMeshes,
    mergedMeshes,
    keptMeshes,
    batches: buckets.size,
  };
}

/**
 * 把静态投射阴影的网格合成一个代理，放到阴影层。
 * 原网格不再投射，彩色 pass 的绘制调用不会再被阴影 pass 翻倍。
 */
export function buildShadowProxy(root, { skip = new Set() } = {}) {
  if (!root) return null;
  root.updateMatrixWorld(true);

  const casters = [];
  root.traverse((obj) => {
    if (shouldSkip(obj, skip)) return;
    if (!obj.castShadow) return;
    casters.push(obj);
  });
  if (casters.length < 2) return null;

  const clones = casters.map((mesh) => positionOnly(cloneForMerge(mesh, root)));
  const merged = mergeGeometries(clones, false);
  for (const geo of clones) geo.dispose();
  if (!merged) return null;

  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  const material = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const proxy = new THREE.Mesh(merged, material);
  proxy.name = 'shadowProxy';
  proxy.castShadow = true;
  proxy.receiveShadow = false;
  proxy.frustumCulled = true;
  proxy.matrixAutoUpdate = false;
  proxy.matrix.identity();
  proxy.layers.set(SHADOW_PROXY_LAYER);
  proxy.userData.noMerge = true;
  root.add(proxy);
  for (const mesh of casters) mesh.castShadow = false;
  return proxy;
}

/**
 * 让定向光的阴影相机同时看到第 0 层（角色）和第 1 层（静态代理）。
 * 同时把阴影贴图从场景默认的 2048 收到 SHADOW_MAP_SIZE，并收紧正交范围。
 * 渲染器上的阴影贴图 pass 由 playSettings 关掉。默认按 min(devicePixelRatio, 2) 渲染。
 */
export function enableShadowProxyOn(light) {
  if (!light || !light.shadow || !light.shadow.camera) return;
  const cam = light.shadow.camera;
  cam.layers.enable(0);
  cam.layers.enable(SHADOW_PROXY_LAYER);

  if (light.shadow.mapSize.x > SHADOW_MAP_SIZE || light.shadow.mapSize.y > SHADOW_MAP_SIZE) {
    light.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    if (light.shadow.map) {
      light.shadow.map.dispose();
      light.shadow.map = null;
    }
  }

  if (cam.isOrthographicCamera) {
    cam.left *= SHADOW_FRUSTUM_SCALE;
    cam.right *= SHADOW_FRUSTUM_SCALE;
    cam.top *= SHADOW_FRUSTUM_SCALE;
    cam.bottom *= SHADOW_FRUSTUM_SCALE;
    cam.far = cam.near + (cam.far - cam.near) * SHADOW_FAR_SCALE;
    cam.updateProjectionMatrix();
  }
}

/** 冻结静态物体的本地矩阵；userData.dynamicTransform 的物体每帧仍会改旋转/位移。 */
export function freezeStaticMatrices(root) {
  if (!root) return;
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj.userData.dynamicTransform) return;
    obj.matrixAutoUpdate = false;
  });
}

/** 世界组装完成后调用：阴影代理、纹理数组合批、树冠/角色外的顶点动画合批、冻结矩阵。 */
export function bakeStaticWorld(root, animated, { chunkSize, ySplitAt, ySplitPlane } = {}) {
  const skip = skipFromAnimated(animated);
  // 先做阴影代理，才能按「原来会不会投影」取样。树冠和篷布按静止姿态打进代理，彩色 pass 里再单独处理动画。
  const shadow = buildShadowProxy(root, { skip: new Set() });
  const merge = atlasMergeStatic(root, {
    skip,
    ...(chunkSize !== undefined ? { chunkSize } : {}),
    ...(ySplitAt !== undefined ? { ySplitAt } : {}),
    ...(ySplitPlane ? { ySplitPlane: true } : {}),
  });
  const palms = bakePalmBones(root, animated);
  const waving = bakeVertexAnimated(root, animated);
  freezeStaticMatrices(root);
  if (palms) root.userData.palmSkin = palms;
  return { merge, shadow, palms, waving };
}
