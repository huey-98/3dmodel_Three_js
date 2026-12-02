import test from 'node:test';
import assert from 'node:assert/strict';

import { buildWaveQueue, waveTuning } from '../src/shared/combat/wavePlan.js';
import { bazaarCombatProfile } from '../src/scenes/bazaar/combatProfile.js';

const profile = bazaarCombatProfile;

function kinds(queue) {
  return queue.map((entry) => entry.kind);
}

test('首波 3 名移动敌人，延迟 0 / 1.4 / 3.2', () => {
  const queue = buildWaveQueue(profile, 1);
  assert.equal(queue.length, 3);
  assert.deepEqual(queue.map((entry) => entry.delay), [0, 1.4, 3.2]);
  assert.deepEqual(kinds(queue), ['walker', 'walker', 'walker']);
  assert.deepEqual(queue.map((entry) => entry.spawnKey), ['southLeft', 'southRight', 'southLeft']);
});

test('第 2 波 5 人，跨南/北/东拱门/货车四个方向', () => {
  const queue = buildWaveQueue(profile, 2);
  assert.equal(queue.length, 5);
  assert.deepEqual(
    queue.map((entry) => entry.spawnKey),
    ['southLeft', 'southRight', 'north', 'arch', 'van'],
  );
});

test('第 3 波 7 名移动敌人 + 2 名阳台固定敌人', () => {
  const queue = buildWaveQueue(profile, 3);
  assert.equal(queue.length, 9);
  assert.equal(kinds(queue).filter((kind) => kind === 'walker').length, 7);
  const stationary = queue.filter((entry) => entry.kind === 'stationary');
  assert.equal(stationary.length, 2);
  assert.deepEqual(stationary.map((entry) => entry.spawnKey), ['balcony', 'balcony']);
  assert.deepEqual(stationary.map((entry) => entry.spawn.y), [3.7, 3.7]);
});

test('第 5 波 9 名移动敌人 + 1 名固定敌人', () => {
  const queue = buildWaveQueue(profile, 5);
  assert.equal(kinds(queue).filter((kind) => kind === 'walker').length, 9);
  assert.equal(kinds(queue).filter((kind) => kind === 'stationary').length, 1);
});

test('同一波两次构建互不影响，第一次的 spawned 标记不外溢', () => {
  const first = buildWaveQueue(profile, 1);
  first[0].spawned = true;
  first[0].spawn.x = 999;
  const second = buildWaveQueue(profile, 1);
  assert.equal(second[0].spawned, false);
  assert.equal(second[0].spawn.x, profile.spawns.southLeft.x);
  assert.notEqual(first[0].spawn, second[0].spawn);
  assert.notEqual(first[0].spawn.path, second[0].spawn.path);
});

test('构建不改写地图数据', () => {
  const before = JSON.stringify(profile.spawns);
  buildWaveQueue(profile, 4);
  assert.equal(JSON.stringify(profile.spawns), before);
});

test('地面点位都带有限 y，阳台保留 3.7', () => {
  for (const [key, spawn] of Object.entries(profile.spawns)) {
    assert.ok(Number.isFinite(spawn.y), `${key} 缺少有限 y`);
    assert.ok(Number.isFinite(spawn.x) && Number.isFinite(spawn.z), `${key} 坐标非法`);
  }
  assert.equal(profile.spawns.balcony.y, 3.7);
  assert.equal(profile.spawns.southLeft.y, 0);
});

test('空计划报错并带上地图与波号', () => {
  const empty = { id: 'empty-map', spawns: {}, planWave: () => [] };
  assert.throws(() => buildWaveQueue(empty, 7), /empty-map.*第 7 波.*计划为空/);
});

test('未知点位报错并带上地图与波号', () => {
  const broken = {
    id: 'ghost-map',
    spawns: { a: { x: 0, y: 0, z: 0 } },
    planWave: () => [{ spawnKey: 'missing', kind: 'walker', delay: 0 }],
  };
  assert.throws(() => buildWaveQueue(broken, 2), /ghost-map.*第 2 波.*未知点位/);
});

test('非法 Y（缺失 / NaN / Infinity）报错，不进入队列', () => {
  const make = (y) => ({
    id: 'bad-y',
    spawns: { a: { x: 0, y, z: 0 } },
    planWave: () => [{ spawnKey: 'a', kind: 'walker', delay: 0 }],
  });
  for (const y of [undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => buildWaveQueue(make(y), 1), /bad-y.*第 1 波.*坐标非法/);
  }
});

test('非法类型与延迟报错', () => {
  const make = (entry) => ({
    id: 'bad-entry',
    spawns: { a: { x: 0, y: 0, z: 0 } },
    planWave: () => [{ spawnKey: 'a', ...entry }],
  });
  assert.throws(() => buildWaveQueue(make({ kind: 'runner', delay: 0 }), 3), /bad-entry.*第 3 波.*类型/);
  assert.throws(() => buildWaveQueue(make({ kind: 'walker', delay: -1 }), 3), /bad-entry.*第 3 波.*延迟/);
  assert.throws(() => buildWaveQueue(make({ kind: 'walker', delay: Number.NaN }), 3), /bad-entry.*第 3 波.*延迟/);
});

test('难度曲线随波次收紧并触底', () => {
  const first = waveTuning(1);
  const third = waveTuning(3);
  assert.ok(third.speed > first.speed);
  assert.ok(third.interval < first.interval);
  assert.ok(third.reaction < first.reaction);
  const late = waveTuning(60);
  assert.equal(late.speed, 4.2);
  assert.equal(late.interval, 0.45);
  assert.equal(late.reaction, 0.55);
});
