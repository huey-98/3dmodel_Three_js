// Node 下测量地图 CPU 工作。Canvas 使用测试替身，浏览器渲染另用 npm run perf。
// 可传入旧版源码根目录，在独立进程里用同一套输入对比。
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Vector3 } from 'three';

const root = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + '/') : new URL('../', import.meta.url);
const load = (file) => import(new URL(file, root));
const { setupWorldTestEnvironment } = await load('tests/helpers/worldTestSetup.mjs');
setupWorldTestEnvironment();
const { createDust2World } = await load('src/scenes/dust2/world.js');
const { createNukeWorld } = await load('src/scenes/nuke/world.js');
const { createBazaar } = await load('src/scenes/bazaar/world.js');
const { groundAt, blockedAt } = await load('src/scenes/dust2/physics.js');
const { createWorldTrace } = await load('src/shared/worldTrace.js');

function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function measure(run) {
  run(); // 预热
  const samples = [];
  let value;
  for (let i = 0; i < 5; i++) {
    const start = performance.now();
    value = run();
    samples.push(performance.now() - start);
  }
  return { value, medianMs: +samples.sort((a, b) => a - b)[2].toFixed(2) };
}

function geometryHash(group) {
  const hash = createHash('sha256');
  group.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { attributes, index } = mesh.geometry;
    hash.update(mesh.name);
    if (index) hash.update(index.array);
    for (const key of Object.keys(attributes).sort()) {
      hash.update(key);
      hash.update(attributes[key].array);
    }
  });
  return hash.digest('hex');
}

function collisions(world) {
  const rand = randomStream(123);
  const points = Array.from({ length: 20000 }, () => ({
    x: rand() * 110 - 55, z: rand() * 110 - 15,
    feet: [-2.5, 0, 0.8, 3, 5][Math.floor(rand() * 5)],
  }));
  const results = new Float64Array(points.length * 2);
  const { medianMs } = measure(() => {
    let i = 0;
    for (const { x, z, feet } of points) {
      results[i++] = groundAt(world, x, z, 0.34, feet);
      results[i++] = blockedAt(world, x, z, 0.34, feet);
    }
  });
  return { pairs: points.length, medianMs, hash: createHash('sha256').update(results).digest('hex') };
}

function sightlines(world) {
  const rand = randomStream(456);
  world.group.updateMatrixWorld(true);
  const start = performance.now();
  const trace = createWorldTrace(world.group);
  const setupMs = +(performance.now() - start).toFixed(2);
  const rays = Array.from({ length: 500 }, () => {
    const p = world.platforms[Math.floor(rand() * world.platforms.length)];
    const origin = new Vector3(p.minX + rand() * (p.maxX - p.minX), p.top + 1.5,
      p.minZ + rand() * (p.maxZ - p.minZ));
    const yaw = rand() * Math.PI * 2;
    const direction = new Vector3(Math.sin(yaw), (rand() - 0.5) * 0.5, Math.cos(yaw)).normalize();
    return { origin, direction, reach: 10 + rand() * 50 };
  });
  const options = { near: 0.05, requireFace: true, flipNormal: true };
  const { medianMs, value } = measure(() => rays.map(({ origin, direction, reach }) =>
    trace(origin, direction, reach, options)));
  return { rays: rays.length, setupMs, medianMs, hits: value.filter(Boolean).length,
    hash: createHash('sha256').update(JSON.stringify(value)).digest('hex') };
}

for (const [scene, create] of Object.entries({ dust2: createDust2World, nuke: createNukeWorld, bazaar: createBazaar })) {
  const { value: world, medianMs } = measure(() => {
    Math.random = randomStream(789);
    return create();
  });
  const result = { scene, buildMedianMs: medianMs, geometryHash: geometryHash(world.group) };
  if (scene === 'dust2') result.collisions = collisions(world);
  if (scene !== 'nuke') result.sightlines = sightlines(world);
  console.log(JSON.stringify(result));
}
