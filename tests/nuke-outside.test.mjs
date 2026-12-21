import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';
import { MEZZ_Y, SPAWNS } from '../src/scenes/nuke/layout.js';
import { PERSON_R, EYE_HEIGHT } from '../src/scenes/nuke/constants.js';
import { blockedAt, groundAt, roomAt, zoneAt } from '../src/scenes/nuke/physics.js';

setupWorldTestEnvironment();
const { createNukeWorld } = await import('../src/scenes/nuke/world.js');
const world = createNukeWorld();
world.group.updateMatrixWorld(true);

function visible(from, to) {
  const a = new THREE.Vector3(...from);
  const dir = new THREE.Vector3(...to).sub(a);
  const length = dir.length();
  const ray = new THREE.Raycaster(a, dir.normalize(), 0, length);
  return !ray.intersectObject(world.group, true).some(({ object }) =>
    object.visible && object.material.depthWrite && !object.material.transparent);
}

test('警家能看清两层入口，室内能透过更衣室落地窗观察外场', () => {
  const { x, y, z } = SPAWNS.ct;
  const eye = [x, y + EYE_HEIGHT, z];
  assert.ok(visible([x + 4.15, y + 3.22, z], eye), '初始机位在东墙内侧');
  assert.ok(visible(eye, [24, EYE_HEIGHT, z]), '下层双开门正对梯子');
  assert.ok(visible(eye, [25, SPAWNS.heaven.y + 1.8, 13.9]), '上层门洞不被夹层遮住');
  for (const px of [21.5, 23.3, 25.1, 26.9, 28.7, 30.5]) {
    const start = new THREE.Vector3(px, EYE_HEIGHT, 28);
    const hits = new THREE.Raycaster(start, new THREE.Vector3(0, 0, 1), 0, 15).intersectObject(world.group, true);
    assert.ok(hits.some(h => h.object.material.transparent && Math.abs(h.point.z - 30) < 0.1), '窗格有玻璃');
    assert.ok(!hits.some(h => h.object.material.depthWrite && !h.object.material.transparent), '窗前没有实墙');
    assert.ok(blockedAt(world, px, 30, PERSON_R, 0));
  }
});

test('从东门进附房后向北过 Mini，双向可走且合批后门洞没有遮挡', () => {
  const route = [[24.8, 53], [24.8, 38], [13, 38], [13, 29]];
  for (let i = 1; i < route.length; i++) {
    const [x, z] = route[i - 1];
    const [tx, tz] = route[i];
    const n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.1);
    for (let j = 0; j <= n; j++) {
      const px = x + (tx - x) * j / n;
      const pz = z + (tz - z) * j / n;
      assert.equal(blockedAt(world, px, pz, PERSON_R, 0), false);
      assert.equal(groundAt(world, px, pz, PERSON_R, 0), 0);
    }
    assert.ok(visible([x, EYE_HEIGHT, z], [tx, EYE_HEIGHT, tz]));
    assert.ok(visible([tx, EYE_HEIGHT, tz], [x, EYE_HEIGHT, z]));
  }
  assert.equal(zoneAt(13, 38, 0), 'Mini');
  assert.equal(zoneAt(13, 29, 0), 'A 包点');
  assert.equal(roomAt(world, 13, 38, 0).maxY, 4);
});

test('南卷帘和西墙封闭，屋顶可站且与大厅屋顶连通', () => {
  for (const [x, z] of [[13, 43.3], [8.2, 38], [20.3, 34], [20.3, 42]]) {
    assert.ok(blockedAt(world, x, z, PERSON_R, 0));
  }
  assert.ok(!visible([13, 1.6, 46], [13, 1.6, 38]));
  assert.ok(!visible([13, 7, 38], [13, 2, 38]));
  for (let x = 5; x < 18; x += 0.2) {
    assert.equal(groundAt(world, x, 38, PERSON_R, MEZZ_Y), MEZZ_Y);
    assert.equal(blockedAt(world, x, 38, PERSON_R, MEZZ_Y), false);
  }
});

test('小山位于附房西侧，外场出生点、车库和 K1 门前可落脚', () => {
  for (const key of ['yard', 'outside', 'mini', 'silo', 'garage', 'secret']) {
    const { x, y, z } = SPAWNS[key];
    assert.equal(groundAt(world, x, z, PERSON_R, y), y, key);
    assert.equal(blockedAt(world, x, z, PERSON_R, y), false, key);
  }
  const { x, z } = SPAWNS.silo;
  assert.ok(x < 8 && blockedAt(world, x, z, PERSON_R, 0));
  assert.ok(visible([24.8, 1.6, 50], [32, 1.6, 50]));
  assert.ok(visible([28.8, 1.6, 59.5], [31, 1.6, 59.5]));
  assert.ok(blockedAt(world, 12, 65.6, PERSON_R, 1.54), '南边界不能跳出');
});
