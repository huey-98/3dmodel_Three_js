import * as THREE from 'three';
import {
  viewMesh, noRaycast, xAxis, zAxis, flameGeo, flameMap, tracerGeo,
  holeGeo, holeMap, chipGeo, slashGeo, slashMap,
} from './resources.js';
import { FLAME_LEN, HOLE_LIFE, TRACER_SPEED } from './constants.js';

// 刀砍到敌人的火花与弹孔共用贴图，几何单独一份 0.34 米方片，池项之间复用。
const sparkGeo = new THREE.PlaneGeometry(0.34, 0.34);

// 枪口火焰、曳光、弹孔、划痕与火花：特效网格的创建与回收，effects 数组由调用方持有。
// 材质按种类池化：回收只摘节点、不 dispose，GL 程序常驻；dispose 时统一释放。
export function createGunEffects({ scene, camera, effects }) {
  const buckets = new Map();
  const itemByMesh = new WeakMap();
  let disposed = false;

  // 每种特效一份池：all 记录创建过的全部池项供 dispose 统一释放，free 是当前可复用的空闲项。
  function bucketFor(kind) {
    let bucket = buckets.get(kind);
    if (!bucket) {
      bucket = { free: [], all: [] };
      buckets.set(kind, bucket);
    }
    return bucket;
  }

  function acquire(kind, build) {
    const bucket = bucketFor(kind);
    let item = bucket.free.pop();
    if (!item) {
      item = build();
      item.bucket = bucket;
      item.inPool = false;
      itemByMesh.set(item.mesh, item);
      bucket.all.push(item);
    }
    item.inPool = false;
    item.material.opacity = 1;
    return item;
  }

  function releaseEffect(effect) {
    if (!effect || !effect.mesh) return;
    const { mesh } = effect;
    // 去掉挂在 effect 上的闭包引用，避免把旧的位置/方向向量留在已回收对象里。
    delete effect.tick;
    delete effect.shown;
    mesh.removeFromParent();
    const item = itemByMesh.get(mesh);
    if (!item || item.inPool) return;
    item.inPool = true;
    if (!disposed) item.bucket.free.push(item);
  }

  // 释放池里所有材质各一次并摘下仍挂载的池网格；共享几何与贴图属于 resources.js，不在这里释放。
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const bucket of buckets.values()) {
      for (const item of bucket.all) {
        item.mesh.removeFromParent();
        item.material.dispose();
        item.inPool = true;
      }
      bucket.free.length = 0;
      bucket.all.length = 0;
    }
    buckets.clear();
  }

  const builders = {
    flame() {
      const material = new THREE.MeshBasicMaterial({
        map: flameMap,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      return { mesh: viewMesh(flameGeo, material), material };
    },
    tracer() {
      const material = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      return { mesh: noRaycast(new THREE.Mesh(tracerGeo, material)), material };
    },
    hole() {
      const material = new THREE.MeshBasicMaterial({
        map: holeMap,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        side: THREE.DoubleSide,
      });
      return { mesh: noRaycast(new THREE.Mesh(holeGeo, material)), material };
    },
    chip() {
      const material = new THREE.MeshStandardMaterial({
        color: 0x6a5344,
        roughness: 0.9,
        transparent: true,
      });
      return { mesh: noRaycast(new THREE.Mesh(chipGeo, material)), material };
    },
    slash() {
      const material = new THREE.MeshBasicMaterial({
        map: slashMap,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        side: THREE.DoubleSide,
      });
      return { mesh: noRaycast(new THREE.Mesh(slashGeo, material)), material };
    },
    spark() {
      const material = new THREE.MeshBasicMaterial({
        map: holeMap,
        color: 0xffd27a,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      return { mesh: noRaycast(new THREE.Mesh(sparkGeo, material)), material };
    },
  };

  function addEffect(mesh, life, extra = {}) {
    if (!mesh.parent) scene.add(mesh);
    effects.push({ mesh, life, max: life, ...extra });
  }

  function spawnViewFlame(mark, scale) {
    const align = new THREE.Quaternion().setFromUnitVectors(xAxis, zAxis);
    for (let i = 0; i < 3; i++) {
      const { mesh: tongue } = acquire('flame', builders.flame);
      const twist = new THREE.Quaternion().setFromAxisAngle(zAxis, i * Math.PI / 3);
      tongue.quaternion.copy(twist).multiply(align);
      tongue.scale.set(scale, scale, 1);
      tongue.position.set(0, 0, FLAME_LEN * scale * 0.45);
      mark.add(tongue);
      addEffect(tongue, 1, { burst: true, frames: 0 });
    }
  }

  function spawnTracer(start, dir, end) {
    const range = Math.max(0.3, start.distanceTo(end));
    const length = Math.min(0.9, range);
    const { mesh: streak } = acquire('tracer', builders.tracer);
    streak.scale.set(1, 1, length);
    streak.quaternion.setFromUnitVectors(zAxis, dir);
    const origin = start.clone();
    const flight = dir.clone();
    let traveled = length * 0.5;
    streak.position.copy(origin).addScaledVector(flight, traveled);
    addEffect(streak, 1, {
      tick(item, dt) {
        if (!item.shown) {
          item.shown = true;
          return;
        }
        traveled += TRACER_SPEED * dt;
        const center = Math.min(traveled, Math.max(length * 0.5, range - length * 0.5));
        item.mesh.position.copy(origin).addScaledVector(flight, center);
        if (traveled >= range) item.life = 0;
      },
    });
  }

  function spawnHole(point, normal) {
    const { mesh: hole } = acquire('hole', builders.hole);
    const align = new THREE.Quaternion().setFromUnitVectors(zAxis, normal);
    const spin = new THREE.Quaternion().setFromAxisAngle(normal, Math.random() * Math.PI * 2);
    hole.quaternion.copy(align).premultiply(spin);
    hole.position.copy(point).addScaledVector(normal, 0.025);
    hole.scale.setScalar(0.85 + Math.random() * 0.35);
    addEffect(hole, HOLE_LIFE, { hold: true });

    for (let i = 0; i < 5; i++) {
      const color = i % 2 ? 0x6a5344 : 0x2a211c;
      const { mesh: chip } = acquire('chip', builders.chip);
      chip.material.color.setHex(color);
      chip.scale.set(1, 1, 1);
      chip.position.copy(point).addScaledVector(normal, 0.04);
      chip.rotation.set(Math.random(), Math.random(), Math.random());
      const velocity = normal.clone().multiplyScalar(1.4 + Math.random() * 1.6);
      velocity.x += (Math.random() - 0.5) * 1.8;
      velocity.z += (Math.random() - 0.5) * 1.8;
      addEffect(chip, 0.55, {
        tick(item, dt) {
          velocity.y -= 9 * dt;
          item.mesh.position.addScaledVector(velocity, dt);
          item.mesh.rotation.x += dt * 8;
        },
      });
    }
  }

  function spawnSlash(point, normal) {
    const { mesh: mark } = acquire('slash', builders.slash);
    const align = new THREE.Quaternion().setFromUnitVectors(zAxis, normal);
    const spin = new THREE.Quaternion().setFromAxisAngle(normal, Math.random() * Math.PI);
    mark.quaternion.copy(align).premultiply(spin);
    mark.position.copy(point).addScaledVector(normal, 0.02);
    mark.scale.setScalar(0.85 + Math.random() * 0.3);
    addEffect(mark, HOLE_LIFE, { hold: true });
  }

  // 刀砍到敌人的火花。墙面用划痕，敌人身上只闪一下。
  function spawnHitSpark(point) {
    const { mesh: spark } = acquire('spark', builders.spark);
    spark.scale.set(1, 1, 1);
    spark.position.copy(point);
    spark.lookAt(camera.position);
    addEffect(spark, 0.26);
  }

  // 给着色器预热用的临时样本：每类特效各借一个池项，不进入 effects 战斗数组、不挂进场景。
  function collectPrewarmSamples(includeView = true) {
    const world = [
      acquire('hole', builders.hole).mesh,
      acquire('chip', builders.chip).mesh,
      acquire('tracer', builders.tracer).mesh,
      acquire('slash', builders.slash).mesh,
      acquire('spark', builders.spark).mesh,
    ];
    const view = includeView ? [acquire('flame', builders.flame).mesh] : [];
    let released = false;
    function release() {
      if (released) return;
      released = true;
      for (const mesh of [...world, ...view]) releaseEffect({ mesh });
      world.length = 0;
      view.length = 0;
    }
    return { world, view, release };
  }

  return {
    addEffect, spawnViewFlame, spawnTracer, spawnHole, spawnSlash, spawnHitSpark,
    releaseEffect, dispose, collectPrewarmSamples,
  };
}
