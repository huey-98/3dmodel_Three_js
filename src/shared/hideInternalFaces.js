import * as THREE from 'three';

/** 大面按格子判断覆盖，保留露在建筑外面的边缘。 */
export const FACE_TILE = 4;
/** 沿法线探出一点，贴面相邻的盒子会把这张面吃掉。 */
export const OCCLUDE_EPS = 0.08;
const CONTACT_EPS = 1e-5;
const CELL_SIZE = 8;
const cell = (x) => Math.floor(x / CELL_SIZE);
/** 共面判定：同一平面、同一朝向，且位置差在这个范围内。 */
const COPLANAR_EPS = 1e-4;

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

function isOpaqueBox(mesh) {
  if (!isPlainBox(mesh) || !mesh.visible) return false;
  const mat = mesh.material;
  return !!mat && !Array.isArray(mat) && mat.visible && !mat.transparent
    && mat.opacity >= 1 && !(mat.alphaTest > 0);
}

/** 记录原始盒子包围盒，供后续共面重叠裁剪使用（几何可能先被内面剥离替换）。 */
function collectBoxRecords(meshes) {
  const records = [];
  for (let i = 0; i < meshes.length; i += 1) {
    const mesh = meshes[i];
    if (!isOpaqueBox(mesh)) continue;
    const { width: w, height: h, depth: d } = mesh.geometry.parameters;
    const x = mesh.position.x;
    const y = mesh.position.y;
    const z = mesh.position.z;
    records.push({
      mesh,
      order: i,
      min: [x - w / 2, y - h / 2, z - d / 2],
      max: [x + w / 2, y + h / 2, z + d / 2],
    });
  }
  return records;
}

/** 建立共面面索引：同一平面、同一法线方向的盒子面。 */
function indexCoplanarFaces(records) {
  const faces = new Map();
  const keyFor = (axis, sign, plane) => `${axis}|${sign}|${Math.round(plane * 1000)}`;
  for (const record of records) {
    for (let axis = 0; axis < 3; axis += 1) {
      const a = (axis + 1) % 3;
      const b = (axis + 2) % 3;
      for (const sign of [1, -1]) {
        const plane = sign > 0 ? record.max[axis] : record.min[axis];
        const key = keyFor(axis, sign, plane);
        let list = faces.get(key);
        if (!list) {
          list = [];
          faces.set(key, list);
        }
        list.push({
          record,
          plane,
          rect: [record.min[a], record.max[a], record.min[b], record.max[b]],
        });
      }
    }
  }
  return { faces, keyFor };
}

// 2D 多边形顶点：[a, b, u, v]。裁剪时线性插值 UV。
function clipHalfPlane(poly, axis, bound, keepLess) {
  const out = [];
  const inside = (p) => (keepLess ? p[axis] <= bound + 1e-9 : p[axis] >= bound - 1e-9);
  for (let i = 0; i < poly.length; i += 1) {
    const cur = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const curIn = inside(cur);
    const prevIn = inside(prev);
    if (curIn !== prevIn) {
      const d = cur[axis] - prev[axis];
      const t = Math.abs(d) < 1e-12 ? 0 : (bound - prev[axis]) / d;
      out.push([
        prev[0] + (cur[0] - prev[0]) * t,
        prev[1] + (cur[1] - prev[1]) * t,
        prev[2] + (cur[2] - prev[2]) * t,
        prev[3] + (cur[3] - prev[3]) * t,
      ]);
    }
    if (curIn) out.push(cur);
  }
  return out;
}

function polyArea2(poly) {
  let area = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  return area / 2;
}

function separatedFromRect(minA, maxA, minB, maxB, rect) {
  return maxA <= rect[0] + 1e-9 || minA >= rect[1] - 1e-9
    || maxB <= rect[2] + 1e-9 || minB >= rect[3] - 1e-9;
}

function subtractRect(poly, rect) {
  const [a0, a1, b0, b1] = rect;
  const pieces = [];
  const push = (p) => {
    if (p.length >= 3 && Math.abs(polyArea2(p)) > 1e-9) pieces.push(p);
  };
  push(clipHalfPlane(poly, 0, a0, true));
  push(clipHalfPlane(poly, 0, a1, false));
  const middle = clipHalfPlane(clipHalfPlane(poly, 0, a0, false), 0, a1, true);
  if (middle.length >= 3) {
    push(clipHalfPlane(middle, 1, b0, true));
    push(clipHalfPlane(middle, 1, b1, false));
  }
  return pieces;
}

/**
 * 同一平面上、同向的重叠面只保留后创建的盒子。
 * 墙拐角、楼板与围墙外皮这类贴合面此前会各画一张共面三角形，深度相同时闪烁。
 */
function clipCoplanarOverlaps(records) {
  const { faces, keyFor } = indexCoplanarFaces(records);
  for (const record of records) {
    const mesh = record.mesh;
    if (!mesh.visible) continue;
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const nrm = geo.getAttribute('normal');
    const uvAttr = geo.getAttribute('uv');
    if (!pos || !nrm) continue;
    const index = geo.index;
    const triCount = index ? index.count / 3 : pos.count / 3;
    const origin = mesh.position;
    const outPos = [];
    const outNrm = [];
    const outUv = [];
    let changed = false;
    const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const world = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const triUv = [[0, 0], [0, 0], [0, 0]];
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    const n = new THREE.Vector3();

    const emitTriangle = (poly, axis, sign, planeLocal) => {
      // 扇形三角化；裁剪后的多边形保持凸性。
      for (let k = 1; k + 1 < poly.length; k += 1) {
        for (const vi of [0, k, k + 1]) {
          const v = poly[vi];
          const local = [0, 0, 0];
          local[axis] = planeLocal;
          local[(axis + 1) % 3] = v[0] - origin.getComponent((axis + 1) % 3);
          local[(axis + 2) % 3] = v[1] - origin.getComponent((axis + 2) % 3);
          outPos.push(local[0], local[1], local[2]);
          const n = [0, 0, 0];
          n[axis] = sign;
          outNrm.push(n[0], n[1], n[2]);
          outUv.push(v[2], v[3]);
        }
      }
    };

    for (let t = 0; t < triCount; t += 1) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      const ids = [i0, i1, i2];
      for (let k = 0; k < 3; k += 1) {
        const id = ids[k];
        tri[k].fromBufferAttribute(pos, id);
        world[k].copy(tri[k]).add(origin);
        if (uvAttr) triUv[k] = [uvAttr.getX(id), uvAttr.getY(id)];
        else triUv[k] = [0, 0];
      }
      ab.subVectors(world[1], world[0]);
      ac.subVectors(world[2], world[0]);
      n.crossVectors(ab, ac);
      if (n.lengthSq() < 1e-14) continue;
      n.normalize();
      let axis = -1;
      for (let k = 0; k < 3; k += 1) {
        if (Math.abs(n.getComponent(k)) > 0.999) {
          axis = k;
          break;
        }
      }
      if (axis < 0) {
        // 非轴对齐三角形不参与共面裁剪，原样保留。
        for (let k = 0; k < 3; k += 1) {
          const id = ids[k];
          outPos.push(tri[k].x, tri[k].y, tri[k].z);
          outNrm.push(nrm.getX(id), nrm.getY(id), nrm.getZ(id));
          outUv.push(triUv[k][0], triUv[k][1]);
        }
        continue;
      }
      const sign = n.getComponent(axis) > 0 ? 1 : -1;
      const plane = world[0].getComponent(axis);
      const list = faces.get(keyFor(axis, sign, plane));
      // 即使矩形均不相交，也保留原来的投影与回写路径，避免改变浮点舍入。
      const a = (axis + 1) % 3;
      const b = (axis + 2) % 3;
      let hasCoplanarFace = false;
      let rects = null;
      if (list) {
        const minA = Math.min(world[0].getComponent(a), world[1].getComponent(a), world[2].getComponent(a));
        const maxA = Math.max(world[0].getComponent(a), world[1].getComponent(a), world[2].getComponent(a));
        const minB = Math.min(world[0].getComponent(b), world[1].getComponent(b), world[2].getComponent(b));
        const maxB = Math.max(world[0].getComponent(b), world[1].getComponent(b), world[2].getComponent(b));
        for (const face of list) {
          if (face.record.order <= record.order) continue;
          if (Math.abs(face.plane - plane) > COPLANAR_EPS) continue;
          hasCoplanarFace = true;
          const rect = face.rect;
          if (separatedFromRect(minA, maxA, minB, maxB, rect)) continue;
          if (!rects) rects = [];
          rects.push(rect);
        }
      }
      if (!hasCoplanarFace) {
        for (let k = 0; k < 3; k += 1) {
          const id = ids[k];
          outPos.push(tri[k].x, tri[k].y, tri[k].z);
          outNrm.push(nrm.getX(id), nrm.getY(id), nrm.getZ(id));
          outUv.push(triUv[k][0], triUv[k][1]);
        }
        continue;
      }
      let polys = [[
        [world[0].getComponent(a), world[0].getComponent(b), triUv[0][0], triUv[0][1]],
        [world[1].getComponent(a), world[1].getComponent(b), triUv[1][0], triUv[1][1]],
        [world[2].getComponent(a), world[2].getComponent(b), triUv[2][0], triUv[2][1]],
      ]];
      for (const rect of rects || []) {
        const next = [];
        for (const poly of polys) {
          let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
          for (const p of poly) {
            minA = Math.min(minA, p[0]); maxA = Math.max(maxA, p[0]);
            minB = Math.min(minB, p[1]); maxB = Math.max(maxB, p[1]);
          }
          if (separatedFromRect(minA, maxA, minB, maxB, rect)) {
            next.push(poly);
          } else {
            next.push(...subtractRect(poly, rect));
          }
        }
        polys = next;
        if (!polys.length) break;
      }
      const before = outPos.length;
      for (const poly of polys) emitTriangle(poly, axis, sign, plane - origin.getComponent(axis));
      if (polys.length !== 1 || outPos.length - before !== 9
        || Math.abs(Math.abs(polyArea2(polys[0])) - Math.abs(polyArea2([[
          world[0].getComponent(a), world[0].getComponent(b), 0, 0,
        ], [
          world[1].getComponent(a), world[1].getComponent(b), 0, 0,
        ], [
          world[2].getComponent(a), world[2].getComponent(b), 0, 0,
        ]]))) > 1e-7) {
        changed = true;
      }
    }

    if (!changed) continue;
    if (!outPos.length) {
      mesh.visible = false;
      continue;
    }
    const next = new THREE.BufferGeometry();
    next.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
    next.setAttribute('normal', new THREE.Float32BufferAttribute(outNrm, 3));
    next.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
    mesh.geometry = next;
  }
}

/**
 * 删掉轴对齐盒子里完全埋进另一只盒子的三角面，并消除同向共面重叠。
 * 外观只留并集的外皮，碰撞仍用原来的 AABB 登记，不读这些网格。
 */
export function stripInternalBoxFaces(meshes, { tile = FACE_TILE, eps = OCCLUDE_EPS, uvPerM = 0.48 } = {}) {
  const records = collectBoxRecords(meshes);
  // 能完全覆盖三角形的盒子必然包含其包围盒的最小角。查询时只需检查这一格。
  const columns = new Map();
  for (const mesh of meshes) {
    if (!isOpaqueBox(mesh)) continue;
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
    if (!isOpaqueBox(mesh)) continue;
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

  clipCoplanarOverlaps(records);
}
