// 建造助手：几何缓存、碰撞登记、斜坡楔体。由 createNukeWorld 挂到 ctx 上。
import * as THREE from 'three';
import { SLAB, VOID_Y, WALLS } from '../layout.js';
import { stripInternalBoxFaces, UV_PER_M } from './hideInternalFaces.js';

export function createWorldHelpers(ctx) {
  const { kit, group, solids, platforms, geoCache } = ctx;
  const pendingBoxes = [];

  function add(mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function makeBox(w, h, d) {
    const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
    let geo = geoCache.get(key);
    if (!geo) {
      geo = new THREE.BoxGeometry(w, h, d);
      const uv = geo.attributes.uv;
      const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let f = 0; f < 6; f++) {
        const su = faces[f][0] * UV_PER_M;
        const sv = faces[f][1] * UV_PER_M;
        for (let i = 0; i < 4; i++) {
          const idx = f * 4 + i;
          uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
        }
      }
      geoCache.set(key, geo);
    }
    return geo;
  }

  function box(w, h, d, mat, x, y, z) {
    const mesh = new THREE.Mesh(makeBox(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pendingBoxes.push(mesh);
    return mesh;
  }

  function commitBoxes() {
    stripInternalBoxFaces(pendingBoxes);
    for (const mesh of pendingBoxes) {
      if (mesh.visible === false) continue;
      group.add(mesh);
    }
    pendingBoxes.length = 0;
  }

  function volume(ax, bx, ay, by, az, bz, mat) {
    const x0 = Math.min(ax, bx);
    const x1 = Math.max(ax, bx);
    const y0 = Math.min(ay, by);
    const y1 = Math.max(ay, by);
    const z0 = Math.min(az, bz);
    const z1 = Math.max(az, bz);
    if (x1 - x0 < 0.001 || y1 - y0 < 0.001 || z1 - z0 < 0.001) return null;
    return box(x1 - x0, y1 - y0, z1 - z0, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  }

  // 实心挡体：默认全高；给 bottom/top 时只挡这一段。
  function solid(x0, x1, z0, z1, bottom = -Infinity, top = Infinity) {
    solids.push({
      minX: Math.min(x0, x1), maxX: Math.max(x0, x1),
      minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1),
      bottom, top,
    });
  }

  // 可站平台。bottom 默认往下一块板厚。底面高于膝盖时人可以从下面穿过。
  // noBlock 用于楼梯踏面：只提供落脚高度，不参与水平阻挡，避免台阶边缘把人挤向侧面。
  // stair 标记用于把水平输入约束到楼梯方向。
  function platform(x0, x1, z0, z1, top, bottom = top - SLAB, noBlock = false, stair = false) {
    platforms.push({
      minX: Math.min(x0, x1), maxX: Math.max(x0, x1),
      minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1),
      top, bottom, noBlock, stair,
    });
  }

  // 木箱：只登记顶面平台，不登记全高 solid。
  function crate(size, x, z, y = 0) {
    box(size, size, size, kit.crate, x, y + size / 2, z);
    platform(x - size / 2, x + size / 2, z - size / 2, z + size / 2, y + size, y);
  }

  // 平滑斜坡楔体。下底用 r.base，缺省 VOID_Y。
  function rampMesh(r, mat) {
    const base = r.base ?? VOID_Y;
    const along = r.dir.includes('x') ? 'x' : 'z';
    const len = along === 'x' ? r.x1 - r.x0 : r.z1 - r.z0;
    const width = along === 'x' ? r.z1 - r.z0 : r.x1 - r.x0;
    const shape = new THREE.Shape();
    shape.moveTo(0, base);
    shape.lineTo(len, base);
    shape.lineTo(len, r.to);
    shape.lineTo(0, r.from);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: false,
      curveSegments: 1,
      steps: 1,
    });
    const rampUV = UV_PER_M;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const index = geo.index;
    const triCount = index ? index.count / 3 : pos.count / 3;
    const va = new THREE.Vector3();
    const vb = new THREE.Vector3();
    const vc = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    for (let t = 0; t < triCount; t++) {
      const ia = index ? index.getX(t * 3) : t * 3;
      const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      va.fromBufferAttribute(pos, ia);
      vb.fromBufferAttribute(pos, ib);
      vc.fromBufferAttribute(pos, ic);
      ab.subVectors(vb, va);
      ac.subVectors(vc, va);
      nrm.crossVectors(ab, ac).normalize();
      const avgY = (va.y + vb.y + vc.y) / 3;
      if (Math.abs(nrm.y) > 0.2 && avgY > base + 0.5) {
        for (const i of [ia, ib, ic]) uv.setXY(i, pos.getX(i) * rampUV, pos.getZ(i) * rampUV);
      }
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    if (along === 'x') {
      if (r.dir === 'x') mesh.position.set(r.x0, 0, r.z0);
      else {
        mesh.position.set(r.x1, 0, r.z1);
        mesh.rotation.y = Math.PI;
      }
    } else if (r.dir === 'z') {
      mesh.position.set(r.x1, 0, r.z0);
      mesh.rotation.y = -Math.PI / 2;
    } else {
      mesh.position.set(r.x0, 0, r.z1);
      mesh.rotation.y = Math.PI / 2;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  return { add, box, volume, solid, platform, crate, rampMesh, commitBoxes };
}

// 矩形某一条边上、脚底高度能挡住人的墙段。用于把门框和玻璃让开门洞。
export function edgeWalls(rect, edge, footY = 0) {
  const vertical = edge === 'west' || edge === 'east';
  const edgePos = edge === 'west' ? rect.x0 : edge === 'east' ? rect.x1 : edge === 'north' ? rect.z0 : rect.z1;
  const span0 = vertical ? Math.min(rect.z0, rect.z1) : Math.min(rect.x0, rect.x1);
  const span1 = vertical ? Math.max(rect.z0, rect.z1) : Math.max(rect.x0, rect.x1);
  const cuts = [];
  for (const w of WALLS) {
    const wx0 = Math.min(w.x0, w.x1);
    const wx1 = Math.max(w.x0, w.x1);
    const wz0 = Math.min(w.z0, w.z1);
    const wz1 = Math.max(w.z0, w.z1);
    const bottom = w.bottom ?? -1e9;
    const top = w.top ?? 1e9;
    if (top < footY + 0.4 || bottom > footY + 1.7) continue;
    let a;
    let b;
    if (vertical) {
      if (edgePos < wx0 - 0.9 || edgePos > wx1 + 0.9) continue;
      a = Math.max(span0, wz0);
      b = Math.min(span1, wz1);
    } else {
      if (edgePos < wz0 - 0.9 || edgePos > wz1 + 0.9) continue;
      a = Math.max(span0, wx0);
      b = Math.min(span1, wx1);
    }
    if (b - a > 0.04) cuts.push([a, b]);
  }
  cuts.sort((p, q) => p[0] - q[0]);
  const covered = [];
  for (const [a, b] of cuts) {
    const last = covered[covered.length - 1];
    if (last && a <= last[1] + 0.05) last[1] = Math.max(last[1], b);
    else covered.push([a, b]);
  }
  return { from: span0, to: span1, covered };
}

// 边上最长的缺口。没有墙时整条边都算开口。
export function largestGap(info, minLen = 0.8) {
  let cursor = info.from;
  let best = null;
  const consider = (from, to) => {
    const len = to - from;
    if (len > (best ? best.len : minLen - 1e-4)) best = { from, to, len };
  };
  for (const [a, b] of info.covered) {
    consider(cursor, a);
    cursor = Math.max(cursor, b);
  }
  consider(cursor, info.to);
  if (!best || best.len < minLen) return null;
  return best;
}
