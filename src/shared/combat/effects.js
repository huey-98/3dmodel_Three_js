import * as THREE from 'three';
import { compileRootsAsync } from '../shaderPrewarm.js';

// 敌人侧的曳光、尘土、枪口闪光与伤害数字。特效数组与闪光灯光由工厂内部持有。
const TRACER_SPEED = 120;

// ---------- 弹道与受击效果 ----------

// 模块级缓存的几何与贴图是跨实例共享的，实例退出时不释放。
const tracerGeo = (() => {
  const geo = new THREE.BoxGeometry(0.03, 0.03, 1);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getZ(i) + 0.5;
    color.setRGB(1, 0.72 - t * 0.4, 0.2 - t * 0.18);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
})();

const sparkGeo = new THREE.PlaneGeometry(0.26, 0.26);

function canvasTex(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const puffMap = canvasTex(64, (ctx, s) => {
  const grad = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(150,126,96,0.85)');
  grad.addColorStop(0.5, 'rgba(150,126,96,0.35)');
  grad.addColorStop(1, 'rgba(150,126,96,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
});

function tickDust(fx, dt) {
  fx.mesh.position.addScaledVector(fx.drift, dt);
  fx.mesh.scale.multiplyScalar(1 + dt * 1.2);
}

function tickTracer(fx, dt) {
  if (!fx.shown) {
    fx.shown = true;
    return;
  }
  fx.traveled += TRACER_SPEED * dt;
  const center = Math.min(fx.traveled, Math.max(fx.length * 0.5, fx.range - fx.length * 0.5));
  fx.mesh.position.copy(fx.origin).addScaledVector(fx.dir, center);
  if (fx.traveled >= fx.range) fx.life = 0;
}

export function createCombatEffects({
  scene, prewarmLight = false, camera = null, renderer = null,
}) {
  const effects = [];
  const damageNumbers = [];
  let flashLight = null;
  let flashTimer = 0;
  let disposed = false;
  const zAxis = new THREE.Vector3(0, 0, 1);
  // 伤害数字的 CanvasTexture 按文字缓存，同一伤害值反复命中只上传一次纹理。
  const damageTextureCache = new Map();
  const pools = {
    dust: { free: [], all: [] },
    tracer: { free: [], all: [] },
    damageNumber: { free: [], all: [] },
  };

  if (prewarmLight) {
    flashLight = new THREE.PointLight(0xffb060, 0, 10, 2);
    scene.add(flashLight);
  }

  // ---------- 池管理 ----------

  function acquire(pool, make) {
    let item = pool.free.pop();
    if (!item) {
      item = make();
      item.pool = pool;
      pool.all.push(item);
    }
    if (item.mesh.material) item.mesh.material.opacity = 1;
    return item;
  }

  // 到期只摘除并回池，不释放材质：材质继续留在池里，GL 程序不因 usedTimes 归零而重建。
  function release(item) {
    item.mesh.removeFromParent();
    item.life = 0;
    item.fade = 0;
    item.tick = null;
    item.shown = false;
    item.pool.free.push(item);
  }

  function makeDust() {
    const mesh = new THREE.Mesh(
      sparkGeo,
      new THREE.MeshBasicMaterial({
        map: puffMap, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    return { mesh, drift: new THREE.Vector3() };
  }

  function makeTracer() {
    const mesh = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    return {
      mesh,
      origin: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      length: 0,
      range: 0,
      traveled: 0,
    };
  }

  function makeDamageNumber() {
    const mesh = new THREE.Sprite(new THREE.SpriteMaterial({
      map: null, transparent: true, depthTest: false, depthWrite: false,
    }));
    return { mesh };
  }

  // ---------- 受击与命中的少量特效 ----------

  function tickEffects(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.life -= dt;
      if (fx.tick) fx.tick(fx, dt);
      if (fx.fade) fx.mesh.material.opacity = Math.max(0, Math.min(1, fx.life / fx.fade));
      if (fx.life <= 0) {
        release(fx);
        effects.splice(i, 1);
      }
    }
    for (let i = damageNumbers.length - 1; i >= 0; i--) {
      const num = damageNumbers[i];
      num.life -= dt;
      num.mesh.position.y += dt * 0.55;
      num.mesh.material.opacity = Math.max(0, num.life / 0.7);
      if (num.life <= 0) {
        release(num);
        damageNumbers.splice(i, 1);
      }
    }
  }

  function spawnDust(point, normal) {
    for (let i = 0; i < 4; i++) {
      const fx = acquire(pools.dust, makeDust);
      const puff = fx.mesh;
      puff.position.copy(point).addScaledVector(normal, 0.03);
      puff.position.x += (Math.random() - 0.5) * 0.12;
      puff.position.z += (Math.random() - 0.5) * 0.12;
      puff.scale.setScalar(0.6 + Math.random() * 0.5);
      puff.quaternion.setFromUnitVectors(zAxis, normal);
      scene.add(puff);
      fx.drift.set(
        (Math.random() - 0.5) * 0.5,
        0.35 + Math.random() * 0.3,
        (Math.random() - 0.5) * 0.5,
      );
      fx.life = 0.5;
      fx.fade = 0.5;
      fx.tick = tickDust;
      effects.push(fx);
    }
  }

  function spawnTracer(start, dir, end, fast = false) {
    const range = Math.max(0.4, start.distanceTo(end));
    const length = Math.min(fast ? 0.7 : 0.5, range);
    const fx = acquire(pools.tracer, makeTracer);
    const streak = fx.mesh;
    streak.scale.set(fast ? 0.5 : 1, fast ? 0.5 : 1, length);
    streak.quaternion.setFromUnitVectors(zAxis, dir);
    fx.origin.copy(start);
    fx.dir.copy(dir);
    fx.length = length;
    fx.range = range;
    fx.traveled = length * 0.5;
    streak.position.copy(fx.origin).addScaledVector(fx.dir, fx.traveled);
    streak.raycast = () => {};
    scene.add(streak);
    fx.life = 1;
    fx.fade = 0;
    fx.shown = false;
    fx.tick = tickTracer;
    effects.push(fx);
    return streak;
  }

  function spawnMuzzleLight(point) {
    if (!flashLight) {
      flashLight = new THREE.PointLight(0xffb060, 0, 10, 2);
      scene.add(flashLight);
    }
    flashLight.position.copy(point);
    flashLight.intensity = 16;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      if (flashLight) flashLight.intensity = 0;
    }, 45);
  }

  function damageTexture(amount) {
    const key = String(amount);
    const cached = damageTextureCache.get(key);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 34px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,.8)';
    ctx.strokeText(key, 48, 24);
    ctx.fillStyle = '#ffe14d';
    ctx.fillText(key, 48, 24);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    damageTextureCache.set(key, tex);
    return tex;
  }

  function spawnDamageNumber(point, amount) {
    const num = acquire(pools.damageNumber, makeDamageNumber);
    const sprite = num.mesh;
    // map 从空到非空只在首次编译前发生；之后切换同类型的非空纹理只更新 uniform。
    sprite.material.map = damageTexture(amount);
    sprite.position.copy(point);
    sprite.position.y += 0.35;
    sprite.scale.set(0.62, 0.31, 1);
    num.life = 0.7;
    scene.add(sprite);
    damageNumbers.push(num);
  }

  // 空闲时预编译池化特效用到的程序：样本放在游离 Group 里，借主场景的灯光与相机。
  // 不往主场景挂节点，完成后样本摘除并回池。
  function prewarm() {
    if (disposed || !renderer || typeof renderer.compileAsync !== 'function') return Promise.resolve();
    const group = new THREE.Group();
    const samples = [];
    const dust = acquire(pools.dust, makeDust);
    group.add(dust.mesh);
    samples.push(dust);
    const tracer = acquire(pools.tracer, makeTracer);
    group.add(tracer.mesh);
    samples.push(tracer);
    const num = acquire(pools.damageNumber, makeDamageNumber);
    num.mesh.material.map = damageTexture(0);
    group.add(num.mesh);
    samples.push(num);
    const jobs = [compileRootsAsync(renderer, group, camera, scene)];
    // 枪口灯已在场景里时，再编译一次主场景，提前覆盖「两盏点光」的灯光变体。
    if (flashLight) jobs.push(compileRootsAsync(renderer, scene, camera, scene));
    return Promise.all(jobs).then(() => {
      for (const item of samples) {
        item.mesh.removeFromParent();
        if (!disposed) release(item);
      }
    });
  }

  // 可重复调用：清掉本实例的残留特效、伤害数字与枪口灯，释放池里全部材质与缓存纹理，不碰共享几何/贴图。
  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(flashTimer);
    flashTimer = 0;
    for (const fx of effects) fx.mesh.removeFromParent();
    effects.length = 0;
    for (const num of damageNumbers) num.mesh.removeFromParent();
    damageNumbers.length = 0;
    for (const pool of Object.values(pools)) {
      for (const item of pool.all) item.mesh.material?.dispose();
      pool.all.length = 0;
      pool.free.length = 0;
    }
    for (const tex of damageTextureCache.values()) tex.dispose();
    damageTextureCache.clear();
    if (flashLight) {
      flashLight.removeFromParent();
      flashLight = null;
    }
  }

  return {
    tickEffects, spawnDust, spawnTracer, spawnMuzzleLight, spawnDamageNumber, prewarm, dispose,
  };
}
