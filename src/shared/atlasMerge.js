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

/** 2D 图集单格边长。源 Canvas 更大时缩小。 */
export const ATLAS_TILE = 256;
/** 静态不透明图集按根节点局部 XZ 切块，让视锥能裁掉屏幕外的块。 */
export const ATLAS_CHUNK = 48;
const MAX_BONES = 16;
const WHITE = '__white__';

const _rel = new THREE.Matrix4();
const _invRoot = new THREE.Matrix4();

function relativeMatrix(mesh, root) {
  return _rel.copy(_invRoot.copy(root.matrixWorld).invert()).multiply(mesh.matrixWorld);
}

function fill1(count, value) {
  const data = new Float32Array(count);
  data.fill(value);
  return new THREE.BufferAttribute(data, 1);
}

function fill3(count, x, y, z) {
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    data[i * 3] = x;
    data[i * 3 + 1] = y;
    data[i * 3 + 2] = z;
  }
  return new THREE.BufferAttribute(data, 3);
}

function fill4(count, x, y, z, w) {
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    data[i * 4] = x;
    data[i * 4 + 1] = y;
    data[i * 4 + 2] = z;
    data[i * 4 + 3] = w;
  }
  return new THREE.BufferAttribute(data, 4);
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
  if (!tex?.image || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  // 新画布保持透明。先填白会把镂空和半透明像素合成不透明背景。
  // DataTexture.flipY 为 false；CanvasTexture 上传时会翻 Y。这里预先翻过来对齐 UV。
  ctx.translate(0, size);
  ctx.scale(1, -1);
  try {
    ctx.drawImage(tex.image, 0, 0, size, size);
  } catch {
    return null;
  }
  return ctx.getImageData(0, 0, size, size).data;
}

/** 把多张贴图打进一张 2D DataTexture。llvmpipe 上 sampler2D 比纹理数组便宜。 */
export function buildAtlasTexture(textures, tileSize = ATLAS_TILE) {
  const list = textures.length ? textures : [null];
  const count = list.length;
  const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / cols));
  const width = cols * tileSize;
  const height = rows * tileSize;
  const data = new Uint8Array(width * height * 4);
  data.fill(255);
  for (let i = 0; i < count; i += 1) {
    const tile = copyLayer(list[i], tileSize);
    if (!tile) continue; // 无贴图或无法读取时沿用白格，让顶点颜色生效。
    const col = i % cols;
    const row = Math.floor(i / cols);
    for (let y = 0; y < tileSize; y += 1) {
      const dst = ((row * tileSize + y) * width + col * tileSize) * 4;
      const src = y * tileSize * 4;
      data.set(tile.subarray(src, src + tileSize * 4), dst);
    }
  }
  const tex = new THREE.DataTexture(data, width, height);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  // 不生成 mip：minFilter 只做 2×2 线性。llvmpipe 上 mip+各向异性比这贵一截，
  // 画布贴图对比度低，关掉后墙地格线仍清楚。片元用 texture()，不再求梯度。
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.flipY = false;
  tex.needsUpdate = true;
  tex.userData.atlasLayout = { cols, rows, tileSize, count };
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

function patchAtlas(material, atlasTex, { skinned = false } = {}) {
  // 不透明世界无需 alpha 测试。移除 discard 让 GPU 可以在采样前做深度剔除。
  const opaqueWorld = material.isMeshBasicMaterial && !material.transparent && !material.alphaTest;
  const layout = atlasTex.userData.atlasLayout || { cols: 1, rows: 1, tileSize: ATLAS_TILE };
  const key = `atlas2d-${material.type}-${material.transparent ? 1 : 0}-${material.alphaTest > 0 ? 1 : 0}-${skinned ? MAX_BONES : 0}-${layout.cols}x${layout.rows}-tex`;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.atlasTiles = { value: new THREE.Vector2(layout.cols, layout.rows) };
    shader.uniforms.atlasInset = { value: 0.5 / layout.tileSize };
    if (skinned) {
      shader.uniforms.boneMatrices = material.userData.boneUniform;
    }

    let vertex = shader.vertexShader;
    vertex = vertex.replace(
      '#include <common>',
      `#include <common>
uniform vec2 atlasTiles;
attribute float texLayer;
attribute float texWrap;
${opaqueWorld ? '' : 'attribute vec4 matProps;'}
attribute vec3 atlasEmissive;
varying vec2 vAtlasBase;
varying float vTexWrap;
${opaqueWorld ? '' : 'varying vec4 vMatProps;'}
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
{
  float layer = floor(texLayer + 0.5);
  // 行列共用一次取整，避免某些 GPU 的浮点 mod 把整行起点算成末列。
  float row = floor(layer / atlasTiles.x + 1e-4);
  vAtlasBase = vec2(layer - row * atlasTiles.x, row) / atlasTiles;
}
vTexWrap = texWrap;
${opaqueWorld ? '' : 'vMatProps = matProps;'}
vAtlasEmissive = atlasEmissive;`,
    );
    shader.vertexShader = vertex;

    let fragment = shader.fragmentShader;
    fragment = fragment.replace(
      '#include <common>',
      `#include <common>
uniform vec2 atlasTiles;
uniform float atlasInset;
varying vec2 vAtlasBase;
varying float vTexWrap;
${opaqueWorld ? '' : 'varying vec4 vMatProps;'}
varying vec3 vAtlasEmissive;`,
    );
    // MeshBasic 没有 emissivemap_fragment；自发光加在漫反射上，灯具和点光烘焙才看得见。
    const unlitEmissive = material.isMeshBasicMaterial
      ? '  diffuseColor.rgb += vAtlasEmissive;\n'
      : '';
    fragment = fragment.replace(
      '#include <map_fragment>',
      `{
  vec2 atlasUv = mix(clamp(vMapUv, 0.0, 1.0), fract(vMapUv), vTexWrap);
  vec2 local = atlasUv * (1.0 - 2.0 * atlasInset) + atlasInset;
  // 格号在顶点取整。图集已关 mip，minFilter 只做线性，不必再按梯度取样。
  vec2 uv = vAtlasBase + local / atlasTiles;
  vec4 sampledDiffuseColor = texture(map, uv);
  diffuseColor *= sampledDiffuseColor;
  ${opaqueWorld ? '' : 'diffuseColor.a *= vMatProps.z;'}
${unlitEmissive}}`,
    );
    if (fragment.includes('#include <roughnessmap_fragment>')) {
      fragment = fragment.replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = vMatProps.x;
float metalnessFactor = vMatProps.y;`,
      );
      fragment = fragment.replace('#include <metalnessmap_fragment>', '');
    }
    fragment = fragment.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance = vAtlasEmissive;',
    );
    fragment = fragment.replace(
      '#include <alphatest_fragment>',
      opaqueWorld ? '' : 'if (vMatProps.w > 0.0 && diffuseColor.a < vMatProps.w) discard;',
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

function createPipelineMaterial(key, atlasTex, { skinned = false, boneUniform = null } = {}) {
  const [kind, mode] = key.split('|');
  const isBasic = kind === 'basic';
  const cutout = mode === 'cutout';
  const blend = mode === 'blend';
  const params = {
    color: 0xffffff,
    map: atlasTex,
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
  // 大块静态不透明走无光照 MeshBasic。镂空/半透明/蒙皮保持 Standard。
  const unlitWorld = !isBasic && !skinned && mode === 'opaque';
  const material = (isBasic || unlitWorld)
    ? new THREE.MeshBasicMaterial(params)
    : new THREE.MeshStandardMaterial({
      ...params,
      roughness: 1,
      metalness: 0,
      emissive: 0x000000,
    });
  // 世界 MeshBasic 的反照率已经在 0–1。ACES 片元几乎看不出差别，但 llvmpipe 上矩阵和
  // RRT 除法按像素要钱。角色 / 镂空 / 半透明仍走 Standard 的 ACES。
  if (material.isMeshBasicMaterial) material.toneMapped = false;
  if (skinned && boneUniform) material.userData.boneUniform = boneUniform;
  patchAtlas(material, atlasTex, { skinned });
  return material;
}

/** 只切开会挡住近景的墙地。远景 MeshBasic 合成一张，避免再按格子拆出十几次绘制。 */
function chunkablePipeline(pipeKey) {
  return pipeKey === 'std|opaque';
}

function readVert(geometry, index) {
  const vert = {};
  for (const name of Object.keys(geometry.attributes)) {
    const attr = geometry.getAttribute(name);
    vert[name] = attr.array.slice(index * attr.itemSize, index * attr.itemSize + attr.itemSize);
  }
  return vert;
}

function lerpVert(a, b, t) {
  const vert = {};
  for (const name of Object.keys(a)) {
    vert[name] = a[name].map((value, i) => value + (b[name][i] - value) * t);
  }
  return vert;
}

function xzSpan(a, b, c) {
  const xs = [a.position[0], b.position[0], c.position[0]];
  const zs = [a.position[2], b.position[2], c.position[2]];
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
}

function xzLen2(a, b) {
  const dx = a.position[0] - b.position[0];
  const dz = a.position[2] - b.position[2];
  return dx * dx + dz * dz;
}

/** 大面（整块地面、远景台地）先细分成不超过切块边长的三角形，再按格子切开。 */
export function tessellateXZ(geometry, maxSpan) {
  const pos = geometry.getAttribute('position');
  if (!pos || maxSpan <= 0) return geometry;
  const names = Object.keys(geometry.attributes);
  if (!names.includes('position')) return geometry;
  const queue = [];
  for (let i = 0; i + 2 < pos.count; i += 3) {
    queue.push([readVert(geometry, i), readVert(geometry, i + 1), readVert(geometry, i + 2)]);
  }
  const out = [];
  let guard = 0;
  while (queue.length && guard < 80000) {
    guard += 1;
    const [a, b, c] = queue.pop();
    if (xzSpan(a, b, c) <= maxSpan) {
      out.push(a, b, c);
      continue;
    }
    const eab = xzLen2(a, b);
    const ebc = xzLen2(b, c);
    const eca = xzLen2(c, a);
    if (eab >= ebc && eab >= eca) {
      const mid = lerpVert(a, b, 0.5);
      queue.push([a, mid, c], [mid, b, c]);
    } else if (ebc >= eca) {
      const mid = lerpVert(b, c, 0.5);
      queue.push([a, b, mid], [a, mid, c]);
    } else {
      const mid = lerpVert(c, a, 0.5);
      queue.push([a, b, mid], [b, c, mid]);
    }
  }
  const counts = Object.fromEntries(names.map((name) => [name, []]));
  for (const vert of out) {
    for (const name of names) counts[name].push(...vert[name]);
  }
  const rebuilt = new THREE.BufferGeometry();
  for (const name of names) {
    const item = geometry.getAttribute(name).itemSize;
    rebuilt.setAttribute(name, new THREE.Float32BufferAttribute(counts[name], item));
  }
  geometry.dispose();
  return rebuilt;
}

/** 按三角形质心把合批几何切到 XZ 格子里，每块有紧包围球，才能被视锥裁掉。 */
export function splitGeometryByChunk(geometry, size) {
  const pos = geometry.getAttribute('position');
  if (!pos || size <= 0) return [geometry];
  const names = Object.keys(geometry.attributes);
  const cells = new Map();
  const count = pos.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const mx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const mz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const key = `${Math.floor(mx / size)}|${Math.floor(mz / size)}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = [];
      cells.set(key, cell);
    }
    cell.push(i, i + 1, i + 2);
  }
  if (cells.size <= 1) return [geometry];

  const parts = [];
  for (const verts of cells.values()) {
    const geo = new THREE.BufferGeometry();
    for (const name of names) {
      const attr = geometry.getAttribute(name);
      const item = attr.itemSize;
      const data = new Float32Array(verts.length * item);
      for (let v = 0; v < verts.length; v += 1) {
        const src = verts[v] * item;
        const dst = v * item;
        for (let k = 0; k < item; k += 1) data[dst + k] = attr.array[src + k];
      }
      geo.setAttribute(name, new THREE.BufferAttribute(data, item));
    }
    parts.push(geo);
  }
  geometry.dispose();
  return parts;
}

function geometryFromTris(template, tris) {
  const names = Object.keys(template.attributes);
  const rebuilt = new THREE.BufferGeometry();
  for (const name of names) {
    const item = template.getAttribute(name).itemSize;
    const data = new Float32Array(tris.length * 3 * item);
    let offset = 0;
    for (const tri of tris) {
      for (const vert of tri) {
        data.set(vert[name], offset);
        offset += item;
      }
    }
    rebuilt.setAttribute(name, new THREE.BufferAttribute(data, item));
  }
  return rebuilt;
}

function intersectAtY(p, q, y) {
  const dy = q.position[1] - p.position[1];
  const t = Math.abs(dy) < 1e-8 ? 0 : (y - p.position[1]) / dy;
  return lerpVert(p, q, Math.min(1, Math.max(0, t)));
}

function clipTriAtY(a, b, c, y) {
  const sa = a.position[1] >= y;
  const sb = b.position[1] >= y;
  const sc = c.position[1] >= y;
  const n = (sa ? 1 : 0) + (sb ? 1 : 0) + (sc ? 1 : 0);
  if (n === 3) return { above: [[a, b, c]], below: [] };
  if (n === 0) return { above: [], below: [[a, b, c]] };
  const verts = [a, b, c];
  const sides = [sa, sb, sc];
  if (n === 1) {
    const i = sides[0] ? 0 : sides[1] ? 1 : 2;
    const A = verts[i];
    const B = verts[(i + 1) % 3];
    const C = verts[(i + 2) % 3];
    const ab = intersectAtY(A, B, y);
    const ac = intersectAtY(A, C, y);
    return { above: [[A, ab, ac]], below: [[ab, B, C], [ab, C, ac]] };
  }
  const i = sides[0] ? (sides[1] ? 2 : 1) : 0;
  const A = verts[i];
  const B = verts[(i + 1) % 3];
  const C = verts[(i + 2) % 3];
  const ab = intersectAtY(A, B, y);
  const ac = intersectAtY(A, C, y);
  return { below: [[A, ab, ac]], above: [[ab, B, C], [ab, C, ac]] };
}

/**
 * 沿 y 平面切开三角形：全部在平面下的进 below，跨面的切开。
 * 让上下层各自有紧凑的包围盒，便于视锥裁剪。
 */
export function splitGeometryByYPlane(geometry, y) {
  const pos = geometry.getAttribute('position');
  if (!pos || pos.count < 3) return { below: null, above: geometry };
  let anyAbove = false;
  let anyBelow = false;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) >= y) anyAbove = true;
    else anyBelow = true;
  }
  if (!anyAbove) return { below: geometry, above: null };
  if (!anyBelow) return { below: null, above: geometry };

  const above = [];
  const below = [];
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const clipped = clipTriAtY(
      readVert(geometry, i),
      readVert(geometry, i + 1),
      readVert(geometry, i + 2),
      y,
    );
    above.push(...clipped.above);
    below.push(...clipped.below);
  }
  const outBelow = below.length ? geometryFromTris(geometry, below) : null;
  const outAbove = above.length ? geometryFromTris(geometry, above) : null;
  geometry.dispose();
  return { below: outBelow, above: outAbove };
}

function makeMergedMesh(merged, material, { receiveShadow, skinned = false, boneUniform = null }) {
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = false;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = true;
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
  chunkSize = 0,
  ySplitAt = null,
  ySplitPlane = false,
  collectRanges = false,
  atlasCache,
} = {}) {
  if (!meshes.length) return { meshes: [], ranges: [] };

  root.updateMatrixWorld(true);
  const { textures, indexOf } = collectMaps(meshes);
  // 格号由贴图顺序决定。相同角色共享像素数据，骨骼 uniform 仍由每个实例独立创建。
  const cacheKey = atlasCache && [...indexOf.keys()].join('|');
  let atlasTex = atlasCache?.get(cacheKey);
  if (!atlasTex) {
    atlasTex = buildAtlasTexture(textures);
    atlasCache?.set(cacheKey, atlasTex);
  }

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

  const _center = new THREE.Vector3();
  function chunkXZ(geometry, size) {
    geometry.computeBoundingBox();
    geometry.boundingBox.getCenter(_center);
    return `${Math.floor(_center.x / size)}|${Math.floor(_center.z / size)}`;
  }
  function chunkFromBox(geometry, size, splitY) {
    const xz = chunkXZ(geometry, size);
    if (splitY == null) return xz;
    return `${xz}|${_center.y >= splitY ? 'u' : 'd'}`;
  }

  const prepared = [];
  const sources = new Set();
  for (const mesh of meshes) {
    const pipe = pipelineKey(mesh, forceKey);
    if (!pipe) continue;
    const layer = indexOf.get(mapKey(mesh.material)) ?? 0;
    let cloned = cloneForAtlas(mesh, root, layer, indexBone(mesh));
    sources.add(mesh);
    const doChunk = !skinned && chunkSize > 0 && chunkablePipeline(pipe);
    if (!doChunk) {
      prepared.push({ pipe, chunk: 'all', cloned, source: mesh });
      continue;
    }
    cloned.computeBoundingBox();
    const bb = cloned.boundingBox;
    const span = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    const canTessellate = pipe === 'std|opaque' && span > chunkSize && cloned.getAttribute('position').count <= 72;
    if (ySplitPlane) {
      // 炙热沙城：大面仍只在顶点数 ≤72 时细分；已经 4 米切过的地面按三角形质心进格，
      // 再沿 y 平面切开，避免整块粘在中心格、地下包围盒戳到地面以上。
      if (canTessellate) cloned = tessellateXZ(cloned, chunkSize);
      const xzParts = splitGeometryByChunk(cloned, chunkSize);
      for (const part of xzParts) {
        if (ySplitAt == null) {
          prepared.push({ pipe, chunk: chunkXZ(part, chunkSize), cloned: part, source: mesh });
          continue;
        }
        const { below, above } = splitGeometryByYPlane(part, ySplitAt);
        if (below) {
          prepared.push({
            pipe,
            chunk: `${chunkXZ(below, chunkSize)}|d`,
            cloned: below,
            source: mesh,
          });
        }
        if (above) {
          prepared.push({
            pipe,
            chunk: `${chunkXZ(above, chunkSize)}|u`,
            cloned: above,
            source: mesh,
          });
        }
      }
      continue;
    }
    // 只细分标准不透明的大面。MeshBasic 台地按包围盒中心进格，避免切成上百块。
    if (canTessellate) {
      cloned = tessellateXZ(cloned, chunkSize);
      const parts = splitGeometryByChunk(cloned, chunkSize);
      for (const part of parts) {
        prepared.push({ pipe, chunk: chunkFromBox(part, chunkSize, ySplitAt), cloned: part, source: mesh });
      }
    } else {
      prepared.push({ pipe, chunk: chunkFromBox(cloned, chunkSize, ySplitAt), cloned, source: mesh });
    }
  }

  const buckets = new Map();
  for (const item of prepared) {
    const key = `${item.pipe}#${item.chunk}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { key: item.pipe, chunk: item.chunk, items: [] };
      buckets.set(key, bucket);
    }
    bucket.items.push(item);
  }

  const outMeshes = [];
  const ranges = [];
  const pipelineMats = new Map();

  function materialFor(pipeKey) {
    let material = pipelineMats.get(pipeKey);
    if (!material) {
      material = createPipelineMaterial(pipeKey, atlasTex, { skinned, boneUniform });
      pipelineMats.set(pipeKey, material);
    }
    return material;
  }

  for (const bucket of buckets.values()) {
    let start = 0;
    const clones = [];
    for (const item of bucket.items) {
      if (collectRanges) {
        const position = item.cloned.getAttribute('position');
        // mergeGeometries 会生成独立缓冲，原位置数组正好可作为动画基准。
        ranges.push({ source: item.source, key: bucket.key, start, count: position.count, base: position.array });
        start += position.count;
      }
      clones.push(item.cloned);
    }
    const merged = mergeGeometries(clones, false);
    for (const geo of clones) geo.dispose();
    if (!merged) continue;
    const material = materialFor(bucket.key);
    const recv = receiveShadow
      && !bucket.key.startsWith('basic')
      && (skinned || bucket.key !== 'std|opaque');
    const mesh = makeMergedMesh(merged, material, { receiveShadow: recv, skinned, boneUniform });
    mesh.name = bucket.chunk === 'all' ? `atlas:${bucket.key}` : `atlas:${bucket.key}:${bucket.chunk}`;
    root.add(mesh);
    outMeshes.push(mesh);
  }
  for (const mesh of sources) mesh.removeFromParent();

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

export function atlasMergeStatic(root, {
  skip = new Set(),
  forceKey = null,
  chunkSize = ATLAS_CHUNK,
  ySplitAt = null,
  ySplitPlane = false,
} = {}) {
  if (!root) return { sourceMeshes: 0, mergedMeshes: 0, batches: 0 };
  const meshes = collectMeshes(root, skip);
  if (meshes.length < 1) return { sourceMeshes: 0, mergedMeshes: 0, batches: 0 };
  const result = atlasMergeMeshes(root, meshes, {
    forceKey,
    receiveShadow: true,
    chunkSize,
    ySplitAt,
    ySplitPlane,
  });
  for (const mesh of result.meshes) mesh.userData.staticAtlas = true;
  return {
    sourceMeshes: result.sourceMeshes,
    mergedMeshes: result.meshes.length,
    batches: result.batches,
  };
}

/** 角色：每个关节网格绑一根骨骼，整个人合成一张不透明 FrontSide 图集网格。 */
export function bakeRiggedCharacter(root, { atlasCache } = {}) {
  if (!root) return null;
  const meshes = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || obj.userData.noMerge) return;
    if (Array.isArray(obj.material) || !obj.material) return;
    meshes.push(obj);
  });
  if (!meshes.length) return null;
  const result = atlasMergeMeshes(root, meshes, {
    forceKey: 'std|opaque',
    skinned: true,
    boneOf: (mesh) => mesh.parent || root,
    receiveShadow: false,
    atlasCache,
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
    collectRanges: true,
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
