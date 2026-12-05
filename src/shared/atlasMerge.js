import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function shouldSkip(mesh, skip) {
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

/** 纹理数组单层边长。源 Canvas 更大时缩小，凭 mipmap 和顶点色保外观。 */
export const ATLAS_LAYER = 512;
const MAX_BONES = 16;
const WHITE = '__white__';

let dummy = null;
function dummyMap() {
  if (dummy) return dummy;
  dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  dummy.colorSpace = THREE.SRGBColorSpace;
  dummy.needsUpdate = true;
  return dummy;
}

function relativeMatrix(mesh, root) {
  return new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
}

function fill1(count, value) {
  const data = new Float32Array(count);
  data.fill(value);
  return new THREE.Float32BufferAttribute(data, 1);
}

function fill3(count, x, y, z) {
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    data[i * 3] = x;
    data[i * 3 + 1] = y;
    data[i * 3 + 2] = z;
  }
  return new THREE.Float32BufferAttribute(data, 3);
}

function fill4(count, x, y, z, w) {
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    data[i * 4] = x;
    data[i * 4 + 1] = y;
    data[i * 4 + 2] = z;
    data[i * 4 + 3] = w;
  }
  return new THREE.Float32BufferAttribute(data, 4);
}

/** 把不同贴图/颜色压进少数几条绘制管线：标准不透明、镂空、半透明、Basic 远景。 */
export function pipelineKey(mesh, forceKey) {
  if (forceKey) return forceKey;
  const mat = mesh.material;
  if (!mat || Array.isArray(mat)) return null;
  const kind = mat.isMeshBasicMaterial ? 'basic' : 'std';
  const mode = (mat.alphaTest || 0) > 0 ? 'cutout' : (mat.transparent ? 'blend' : 'opaque');
  return `${kind}|${mode}`;
}

function collectMeshes(root, skip, extraFilter) {
  const meshes = [];
  root.traverse((obj) => {
    if (shouldSkip(obj, skip)) return;
    if (Array.isArray(obj.material) || !obj.material) return;
    if (extraFilter && !extraFilter(obj)) return;
    meshes.push(obj);
  });
  return meshes;
}

function copyLayer(tex, size) {
  const data = new Uint8Array(size * size * 4);
  data.fill(255);
  if (!tex || !tex.image || typeof document === 'undefined') return data;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return data;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  // DataArrayTexture.flipY 为 false；CanvasTexture 上传时会翻 Y。这里预先翻过来对齐 UV。
  ctx.translate(0, size);
  ctx.scale(1, -1);
  try {
    ctx.drawImage(tex.image, 0, 0, size, size);
  } catch {
    ctx.restore();
    return data;
  }
  ctx.restore();
  data.set(ctx.getImageData(0, 0, size, size).data);
  return data;
}

export function buildArrayTexture(textures, size = ATLAS_LAYER) {
  const list = textures.length ? textures : [null];
  const depth = list.length;
  const data = new Uint8Array(size * size * 4 * depth);
  const layerBytes = size * size * 4;
  for (let i = 0; i < depth; i += 1) {
    data.set(copyLayer(list[i], size), i * layerBytes);
  }
  const tex = new THREE.DataArrayTexture(data, size, size, depth);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function mapKey(mat) {
  return mat && mat.map ? mat.map.uuid : WHITE;
}

function collectMaps(meshes) {
  const unique = new Map();
  unique.set(WHITE, null);
  for (const mesh of meshes) {
    const mat = mesh.material;
    if (mat && mat.map && !unique.has(mat.map.uuid)) unique.set(mat.map.uuid, mat.map);
  }
  const keys = [...unique.keys()];
  const textures = keys.map((key) => unique.get(key));
  const indexOf = new Map(keys.map((key, i) => [key, i]));
  return { textures, indexOf };
}

function cloneForAtlas(mesh, root, layer, boneIndex) {
  const mat = mesh.material;
  const src = mesh.geometry;
  const cloned = src.index ? src.toNonIndexed() : src.clone();
  cloned.applyMatrix4(relativeMatrix(mesh, root));
  if (!cloned.getAttribute('normal')) cloned.computeVertexNormals();
  if (!cloned.getAttribute('uv')) {
    const n = cloned.getAttribute('position').count;
    cloned.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  const uv = cloned.getAttribute('uv');
  const map = mat.map;
  let wrap = 1;
  if (map) {
    const rx = map.repeat?.x ?? 1;
    const ry = map.repeat?.y ?? 1;
    const ox = map.offset?.x ?? 0;
    const oy = map.offset?.y ?? 0;
    wrap = map.wrapS === THREE.ClampToEdgeWrapping ? 0 : 1;
    if (rx !== 1 || ry !== 1 || ox !== 0 || oy !== 0) {
      for (let i = 0; i < uv.count; i += 1) {
        uv.setXY(i, uv.getX(i) * rx + ox, uv.getY(i) * ry + oy);
      }
    }
  }
  for (const name of Object.keys(cloned.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') cloned.deleteAttribute(name);
  }
  cloned.morphAttributes = {};
  cloned.morphTargetsRelative = false;

  const n = cloned.getAttribute('position').count;
  const color = mat.color || new THREE.Color(1, 1, 1);
  const emissive = mat.emissive || new THREE.Color(0, 0, 0);
  const eInt = mat.emissiveIntensity ?? 1;
  cloned.setAttribute('color', fill3(n, color.r, color.g, color.b));
  cloned.setAttribute('texLayer', fill1(n, layer));
  cloned.setAttribute('texWrap', fill1(n, wrap));
  cloned.setAttribute(
    'matProps',
    fill4(n, mat.roughness ?? 1, mat.metalness ?? 0, mat.opacity ?? 1, mat.alphaTest ?? 0),
  );
  cloned.setAttribute('atlasEmissive', fill3(n, emissive.r * eInt, emissive.g * eInt, emissive.b * eInt));
  if (boneIndex != null) cloned.setAttribute('boneIndex', fill1(n, boneIndex));
  return cloned;
}

function patchAtlas(material, arrayTex, { skinned = false } = {}) {
  const key = `atlas-${material.type}-${material.transparent ? 1 : 0}-${material.alphaTest > 0 ? 1 : 0}-${skinned ? MAX_BONES : 0}`;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.mapArray = { value: arrayTex };
    if (skinned) {
      shader.uniforms.boneMatrices = material.userData.boneUniform;
    }

    let vertex = shader.vertexShader;
    vertex = vertex.replace(
      '#include <common>',
      `#include <common>
attribute float texLayer;
attribute float texWrap;
attribute vec4 matProps;
attribute vec3 atlasEmissive;
varying float vTexLayer;
varying float vTexWrap;
varying vec4 vMatProps;
varying vec3 vAtlasEmissive;
${skinned ? `attribute float boneIndex;
uniform mat4 boneMatrices[${MAX_BONES}];` : ''}`,
    );
    if (skinned) {
      vertex = vertex.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
{
  int bi = int(boneIndex + 0.5);
  mat4 bone = boneMatrices[bi];
  objectNormal = mat3(bone) * objectNormal;
}`,
      );
    }
    vertex = vertex.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
${skinned ? `{
  int bi = int(boneIndex + 0.5);
  transformed = (boneMatrices[bi] * vec4(transformed, 1.0)).xyz;
}` : ''}
vTexLayer = texLayer;
vTexWrap = texWrap;
vMatProps = matProps;
vAtlasEmissive = atlasEmissive;`,
    );
    shader.vertexShader = vertex;

    let fragment = shader.fragmentShader;
    fragment = fragment.replace(
      '#include <common>',
      `#include <common>
uniform sampler2DArray mapArray;
varying float vTexLayer;
varying float vTexWrap;
varying vec4 vMatProps;
varying vec3 vAtlasEmissive;`,
    );
    fragment = fragment.replace('#include <map_pars_fragment>', '');
    fragment = fragment.replace(
      '#include <map_fragment>',
      `{
  vec2 atlasUv = mix(clamp(vMapUv, 0.0, 1.0), fract(vMapUv), vTexWrap);
  vec4 sampledDiffuseColor = texture(mapArray, vec3(atlasUv, vTexLayer + 0.1));
  diffuseColor *= sampledDiffuseColor;
  diffuseColor.a *= vMatProps.z;
}`,
    );
    fragment = fragment.replace(
      '#include <roughnessmap_fragment>',
      `float roughnessFactor = vMatProps.x;
float metalnessFactor = vMatProps.y;`,
    );
    fragment = fragment.replace('#include <metalnessmap_fragment>', '');
    fragment = fragment.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance = vAtlasEmissive;',
    );
    fragment = fragment.replace(
      '#include <alphatest_fragment>',
      'if (vMatProps.w > 0.0 && diffuseColor.a < vMatProps.w) discard;',
    );
    shader.fragmentShader = fragment;
  };
}

function patchDepthSkin(material) {
  material.customProgramCacheKey = () => `atlas-depth-${MAX_BONES}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.boneMatrices = material.userData.boneUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float boneIndex;
uniform mat4 boneMatrices[${MAX_BONES}];`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
transformed = (boneMatrices[int(boneIndex + 0.5)] * vec4(transformed, 1.0)).xyz;`,
      );
  };
}

function createPipelineMaterial(key, arrayTex, { skinned = false, boneUniform = null } = {}) {
  const [kind, mode] = key.split('|');
  const isBasic = kind === 'basic';
  const cutout = mode === 'cutout' || skinned;
  const blend = mode === 'blend';
  const params = {
    color: 0xffffff,
    map: dummyMap(),
    vertexColors: true,
    fog: true,
    side: cutout ? THREE.DoubleSide : THREE.FrontSide,
    transparent: blend,
    opacity: 1,
    alphaTest: cutout ? 0.01 : 0,
    depthWrite: !blend,
    polygonOffset: cutout || blend,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  };
  const material = isBasic
    ? new THREE.MeshBasicMaterial(params)
    : new THREE.MeshStandardMaterial({
      ...params,
      roughness: 1,
      metalness: 0,
      emissive: 0x000000,
    });
  if (skinned && boneUniform) material.userData.boneUniform = boneUniform;
  patchAtlas(material, arrayTex, { skinned });
  return material;
}

function makeMergedMesh(merged, material, { receiveShadow, skinned = false, boneUniform = null }) {
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = false;
  mesh.receiveShadow = receiveShadow;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.identity();
  mesh.matrixWorldNeedsUpdate = true;
  mesh.userData.noMerge = true;
  mesh.userData.atlasMesh = true;
  if (skinned) {
    mesh.castShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
    });
    mesh.customDepthMaterial.userData.boneUniform = boneUniform;
    patchDepthSkin(mesh.customDepthMaterial);
  }
  return mesh;
}

/**
 * 把给定网格按管线合并进 root。返回每条管线的合并网格和顶点区间（供顶点动画重映射）。
 */
export function atlasMergeMeshes(root, meshes, {
  forceKey = null,
  skinned = false,
  boneOf = null,
  receiveShadow = true,
} = {}) {
  if (!meshes.length) return { meshes: [], ranges: [] };

  root.updateMatrixWorld(true);
  const { textures, indexOf } = collectMaps(meshes);
  const arrayTex = buildArrayTexture(textures);

  const bones = [];
  const boneIndexOf = new Map();
  const bindInverse = [];
  let boneUniform = null;
  if (skinned) {
    boneUniform = { value: new Float32Array(MAX_BONES * 16) };
    const ident = new THREE.Matrix4();
    for (let i = 0; i < MAX_BONES; i += 1) ident.toArray(boneUniform.value, i * 16);
  }

  function indexBone(mesh) {
    if (!skinned) return null;
    const bone = boneOf ? boneOf(mesh) : (mesh.parent || root);
    if (boneIndexOf.has(bone)) return boneIndexOf.get(bone);
    if (bones.length >= MAX_BONES) return 0;
    const index = bones.length;
    bones.push(bone);
    boneIndexOf.set(bone, index);
    const local = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(bone.matrixWorld);
    bindInverse.push(local.invert());
    return index;
  }

  const buckets = new Map();
  for (const mesh of meshes) {
    const key = pipelineKey(mesh, forceKey);
    if (!key) continue;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { key, items: [] };
      buckets.set(key, bucket);
    }
    bucket.items.push(mesh);
  }

  const outMeshes = [];
  const ranges = [];

  for (const bucket of buckets.values()) {
    const clones = [];
    for (const mesh of bucket.items) {
      const layer = indexOf.get(mapKey(mesh.material)) ?? 0;
      const cloned = cloneForAtlas(mesh, root, layer, indexBone(mesh));
      ranges.push({
        source: mesh,
        key: bucket.key,
        start: clones.reduce((sum, geo) => sum + geo.getAttribute('position').count, 0),
        count: cloned.getAttribute('position').count,
        base: Float32Array.from(cloned.getAttribute('position').array),
      });
      clones.push(cloned);
    }
    const merged = mergeGeometries(clones, false);
    for (const geo of clones) geo.dispose();
    if (!merged) continue;
    const material = createPipelineMaterial(bucket.key, arrayTex, { skinned, boneUniform });
    const recv = receiveShadow && !bucket.key.startsWith('basic');
    const mesh = makeMergedMesh(merged, material, { receiveShadow: recv, skinned, boneUniform });
    mesh.name = `atlas:${bucket.key}`;
    for (const item of bucket.items) item.removeFromParent();
    root.add(mesh);
    outMeshes.push(mesh);
  }

  let update = null;
  if (skinned) {
    const tmp = new THREE.Matrix4();
    const invRoot = new THREE.Matrix4();
    update = () => {
      root.updateWorldMatrix(true, false);
      invRoot.copy(root.matrixWorld).invert();
      for (let i = 0; i < bones.length; i += 1) {
        bones[i].updateWorldMatrix(true, false);
        tmp.multiplyMatrices(invRoot, bones[i].matrixWorld).multiply(bindInverse[i]);
        tmp.toArray(boneUniform.value, i * 16);
      }
    };
    update();
  }

  return {
    meshes: outMeshes,
    ranges,
    bones,
    update,
    batches: buckets.size,
    sourceMeshes: meshes.length,
  };
}

export function atlasMergeStatic(root, { skip = new Set(), forceKey = null } = {}) {
  if (!root) return { sourceMeshes: 0, mergedMeshes: 0, batches: 0 };
  const meshes = collectMeshes(root, skip);
  if (meshes.length < 1) return { sourceMeshes: 0, mergedMeshes: 0, batches: 0 };
  const result = atlasMergeMeshes(root, meshes, { forceKey, receiveShadow: true });
  return {
    sourceMeshes: result.sourceMeshes,
    mergedMeshes: result.meshes.length,
    batches: result.batches,
  };
}

/** 角色：每个关节网格绑一根骨骼，整个人合成一张图集网格。 */
export function bakeRiggedCharacter(root) {
  if (!root) return null;
  const meshes = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || obj.userData.noMerge) return;
    if (Array.isArray(obj.material) || !obj.material) return;
    meshes.push(obj);
  });
  if (!meshes.length) return null;
  const result = atlasMergeMeshes(root, meshes, {
    forceKey: 'std|cutout',
    skinned: true,
    boneOf: (mesh) => mesh.parent || root,
    receiveShadow: false,
  });
  return result.update ? { update: result.update, mesh: result.meshes[0], bones: result.bones } : null;
}

/** 两棵棕榈树冠共用一个蒙皮网格，树冠 Group 当骨骼。 */
export function bakePalmBones(root, animated) {
  const items = (animated || []).filter((item) => item.obj);
  if (!items.length) return null;
  const meshes = [];
  for (const item of items) {
    item.obj.traverse((obj) => {
      if (obj.isMesh && obj.geometry) meshes.push(obj);
    });
  }
  if (!meshes.length) return null;
  const crowns = items.map((item) => item.obj);
  const result = atlasMergeMeshes(root, meshes, {
    forceKey: 'std|cutout',
    skinned: true,
    boneOf: (mesh) => {
      for (let p = mesh; p; p = p.parent) {
        if (crowns.includes(p)) return p;
      }
      return mesh.parent || root;
    },
    receiveShadow: true,
  });
  if (result.meshes[0]) result.meshes[0].castShadow = false;
  return result.update ? { update: result.update, mesh: result.meshes[0] } : null;
}

/**
 * 篷布/布帘仍逐顶点摆动，但打进同一张图集网格。
 * 改写 animated 项的 geo/base/offset，调用方的 update 按区间写 Y。
 */
export function bakeVertexAnimated(root, animated) {
  const items = (animated || []).filter((item) => item.geo);
  if (!items.length) return null;
  const meshOf = new Map();
  root.traverse((obj) => {
    if (obj.isMesh && obj.geometry) meshOf.set(obj.geometry, obj);
  });
  const bound = [];
  const meshes = [];
  for (const item of items) {
    const mesh = meshOf.get(item.geo);
    if (!mesh) continue;
    meshes.push(mesh);
    bound.push({ item, mesh });
  }
  if (!meshes.length) return null;

  const expanded = bound.map(({ item, mesh }) => {
    let weights = item.weights;
    const geo = mesh.geometry;
    if (weights && geo.index) {
      const idx = geo.index.array;
      const out = new Float32Array(idx.length);
      for (let i = 0; i < idx.length; i += 1) out[i] = weights[idx[i]] ?? 0;
      weights = out;
    }
    return { item, mesh, weights };
  });

  const result = atlasMergeMeshes(root, meshes, {
    forceKey: 'std|cutout',
    receiveShadow: true,
  });
  const bySource = new Map(result.ranges.map((range) => [range.source, range]));
  for (const entry of expanded) {
    const range = bySource.get(entry.mesh);
    if (!range || !result.meshes[0]) continue;
    entry.item.geo = result.meshes[0].geometry;
    entry.item.base = range.base;
    entry.item.offset = range.start;
    entry.item.count = range.count;
    if (entry.weights) entry.item.weights = entry.weights;
  }
  if (result.meshes[0]) result.meshes[0].castShadow = false;
  return result.meshes[0] || null;
}
