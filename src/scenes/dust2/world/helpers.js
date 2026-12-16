// 建造助手：几何缓存、碰撞登记、常用构件。由 createDust2World 挂到 ctx 上。
import * as THREE from 'three';
import { SLAB, VOID_Y } from '../layout.js';
import { stripInternalBoxFaces } from './hideInternalFaces.js';

// 贴图世界尺度：1 格纹理约 2.1 米，砖缝尺寸接近原图比例。
const UV_PER_M = 0.48;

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
    pendingBoxes.push(mesh);
    return mesh;
  }

  function commitBoxes() {
    stripInternalBoxFaces(pendingBoxes);
    for (const mesh of pendingBoxes) {
      if (mesh.visible === false) continue;
      add(mesh);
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

  // 实心挡体：默认全高；给 bottom/top 时只在对应高度段挡人（悬空墙、门洞过梁、桥下通道）。
  function solid(x0, x1, z0, z1, bottom = -Infinity, top = Infinity) {
    solids.push({
      minX: Math.min(x0, x1), maxX: Math.max(x0, x1),
      minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1),
      bottom, top,
    });
  }

  // 可站平台：top 是踩面，bottom 是板底（默认板厚 SLAB）。
  // 物理按“脚底高度感知”处理：见 physics.blockedAt。
  function platform(x0, x1, z0, z1, top, bottom = top - SLAB) {
    platforms.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), top, bottom });
  }

  // 实心楼体：挡人，顶面不可站。
  function block(x0, x1, z0, z1, h, mat, base = VOID_Y) {
    volume(x0, x1, base, h, z0, z1, mat);
    solid(x0, x1, z0, z1);
  }

  // 可跳上去的木箱：挡人 + 顶面可站，y 是箱子底。
  function crate(size, x, z, y = 0, standTop = true) {
    box(size, size, size, kit.crate, x, y + size / 2, z);
    // 只登记顶面平台（不登记全高 solid）：地面高度挡人、跳起后可落箱顶
    if (standTop) platform(x - size / 2, x + size / 2, z - size / 2, z + size / 2, y + size, y);
    return null;
  }

  // 蓝布默认箱：木箱身 + 顶部蓝布盖（略外挑），顶面可站
  function tarpCrate(size, x, z, y = 0) {
    box(size, size, size, kit.crate, x, y + size / 2, z);
    const lid = 0.12;
    box(size + 0.16, lid, size + 0.16, kit.tarp, x, y + size + lid / 2, z);
    platform(x - size / 2, x + size / 2, z - size / 2, z + size / 2, y + size + lid, y);
  }

  // A 点白箱：青绿罩布和绑带，顶面可站
  function whiteBlueCrate(size, x, z, y = 0) {
    box(size, size, size, kit.fragile, x, y + size / 2, z);
    const lid = 0.12;
    box(size + 0.04, 0.45, size + 0.04, kit.jade, x, y + size - 0.22, z);
    for (const d of [-0.34, 0.34]) {
      box(0.045, size, size + 0.06, kit.iron, x + d * size, y + size / 2, z);
      box(size + 0.06, size, 0.045, kit.iron, x, y + size / 2, z + d * size);
    }
    box(size + 0.16, lid, size + 0.16, kit.jade, x, y + size + lid / 2, z);
    platform(x - size / 2, x + size / 2, z - size / 2, z + size / 2, y + size + lid, y);
  }

  // 拱形面片（圆拱顶），镜像 bazaar getArch 技法；局部底边在 y=0，朝 +Z。
  function archPane(w, h, mat) {
    const key = `arch|${w.toFixed(2)}|${h.toFixed(2)}`;
    let geo = geoCache.get(key);
    if (!geo) {
      const r = Math.min(w / 2 - 0.001, Math.max(0.2, h - 0.25));
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2, 0);
      shape.lineTo(w / 2, 0);
      shape.lineTo(w / 2, h - r);
      shape.absarc(0, h - r, r, 0, Math.PI, false);
      shape.closePath();
      geo = new THREE.ShapeGeometry(shape, 14);
      geoCache.set(key, geo);
    }
    return new THREE.Mesh(geo, mat);
  }

  // 拱楣实体（拱洞上方两角填充），镜像 bazaar placeArchSpandrel；局部拱心在 (0,h-r)，沿 +Z 挤出 depth。
  function archSpandrel(w, h, depth, mat) {
    const r = Math.min(w / 2 - 0.001, Math.max(0.2, h - 0.25));
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, h - r);
    shape.lineTo(-w / 2, h);
    shape.lineTo(w / 2, h);
    shape.lineTo(w / 2, h - r);
    shape.absarc(0, h - r, r, 0, Math.PI, false);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 });
    return new THREE.Mesh(geo, mat);
  }

  // FRAGILE 白箱：顶面可站
  function whiteCrate(size, x, z, y = 0) {
    box(size, size, size, kit.fragile, x, y + size / 2, z);
    platform(x - size / 2, x + size / 2, z - size / 2, z + size / 2, y + size, y);
  }

  // 平滑斜坡楔体：侧面梯形（底 VOID_Y、顶 from→to）沿宽度挤出，按 dir/axis 定位。
  function rampMesh(r, mat) {
    const along = r.dir.includes('x') ? 'x' : 'z';
    const len = along === 'x' ? r.x1 - r.x0 : r.z1 - r.z0;
    const width = along === 'x' ? r.z1 - r.z0 : r.x1 - r.x0;
    const shape = new THREE.Shape();
    shape.moveTo(0, VOID_Y);
    shape.lineTo(len, VOID_Y);
    shape.lineTo(len, r.to);
    shape.lineTo(0, r.from);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    // Extrude 的侧面 UV 用 (x,y) 映射，宽面会被拉成条纹；顶面改按 (x,z) 投影。
    const rampUV = UV_PER_M;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const index = geo.index;
    const triCount = index ? index.count / 3 : pos.count / 3;
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
    const ab = new THREE.Vector3(), ac = new THREE.Vector3(), nrm = new THREE.Vector3();
    for (let t = 0; t < triCount; t++) {
      const ia = index ? index.getX(t * 3) : t * 3;
      const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      va.fromBufferAttribute(pos, ia); vb.fromBufferAttribute(pos, ib); vc.fromBufferAttribute(pos, ic);
      ab.subVectors(vb, va); ac.subVectors(vc, va); nrm.crossVectors(ab, ac).normalize();
      const avgY = (va.y + vb.y + vc.y) / 3;
      if (Math.abs(nrm.y) > 0.2 && avgY > VOID_Y + 0.5) {
        for (const i of [ia, ib, ic]) uv.setXY(i, pos.getX(i) * rampUV, pos.getZ(i) * rampUV);
      }
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    if (along === 'x') {
      if (r.dir === 'x') mesh.position.set(r.x0, 0, r.z0);
      else { mesh.position.set(r.x1, 0, r.z1); mesh.rotation.y = Math.PI; }
    } else if (r.dir === 'z') { mesh.position.set(r.x1, 0, r.z0); mesh.rotation.y = -Math.PI / 2; }
    else { mesh.position.set(r.x0, 0, r.z1); mesh.rotation.y = Math.PI / 2; }
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }

  // 马蹄券拱肩：外框矩形减去券洞，沿 +Z 挤出。局部底边 y=0、中线 x=0。
  function horseshoeSpandrel(frameW, frameH, holeW, holeH, depth, mat) {
    const key = `hshoe|${frameW.toFixed(2)}|${frameH.toFixed(2)}|${holeW.toFixed(2)}|${holeH.toFixed(2)}|${depth.toFixed(2)}`;
    let geo = geoCache.get(key);
    if (!geo) {
      const outer = new THREE.Shape();
      outer.moveTo(-frameW / 2, 0);
      outer.lineTo(frameW / 2, 0);
      outer.lineTo(frameW / 2, frameH);
      outer.lineTo(-frameW / 2, frameH);
      outer.closePath();
      const hw = holeW / 2;
      const spring = holeH * 0.44;
      const hole = new THREE.Path();
      hole.moveTo(-hw, 0);
      hole.lineTo(hw, 0);
      hole.lineTo(hw, spring);
      hole.bezierCurveTo(hw * 1.18, spring + (holeH - spring) * 0.38, hw * 0.28, holeH + 0.02, 0, holeH);
      hole.bezierCurveTo(-hw * 0.28, holeH + 0.02, -hw * 1.18, spring + (holeH - spring) * 0.38, -hw, spring);
      hole.closePath();
      outer.holes.push(hole);
      geo = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 22 });
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) * UV_PER_M, pos.getY(i) * UV_PER_M);
      }
      uv.needsUpdate = true;
      geoCache.set(key, geo);
    }
    return add(new THREE.Mesh(geo, mat));
  }

  // 拱门框：两根柱 + 顶梁，中间过人是空的。axis 'z' 表示洞朝 Z 开口。
  function archGate(cx, cz, w, h, thick, axis, mat, sill = 0) {
    if (axis === 'z') {
      box(thick, h, thick, mat, cx - w / 2 - thick / 2, sill + h / 2, cz);
      box(thick, h, thick, mat, cx + w / 2 + thick / 2, sill + h / 2, cz);
      volume(cx - w / 2 - thick / 2, cx + w / 2 + thick / 2, sill + h, sill + h + thick, cz - thick / 2, cz + thick / 2, mat);
    } else {
      box(thick, h, thick, mat, cx, sill + h / 2, cz - w / 2 - thick / 2);
      box(thick, h, thick, mat, cx, sill + h / 2, cz + w / 2 + thick / 2);
      volume(cx - thick / 2, cx + thick / 2, sill + h, sill + h + thick, cz - w / 2 - thick / 2, cz + w / 2 + thick / 2, mat);
    }
  }

  // 暗色洞口（下水道/拱门内的黑盒子）
  function darkOpening(cx, cz, w, d, h = 4, y0 = 0) {
    volume(cx - w / 2, cx + w / 2, y0, y0 + h, cz - d / 2, cz + d / 2, kit.recess);
  }

  return { add, box, volume, solid, platform, block, crate, tarpCrate, whiteBlueCrate, whiteCrate, archPane, archSpandrel, horseshoeSpandrel, rampMesh, archGate, darkOpening, commitBoxes };
}

