import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyHitDistance, closestBodyHit } from '../src/scenes/dust2/combatMath.js';

const feet = { x: 0, y: 0, z: 0 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

test('有限闭圆柱命中顶盖、底盖、侧壁和近乎竖直射线', () => {
  const fromAbove = { x: 0, y: 6.65, z: 0 };
  const target = { x: 0.6, y: 1.25, z: 0 };
  const len = Math.hypot(target.x, target.y - fromAbove.y, target.z);
  const diagonal = { x: target.x / len, y: (target.y - fromAbove.y) / len, z: 0 };
  const shiftedFeet = { x: 0.6, y: 0, z: 0 };
  close(bodyHitDistance(fromAbove, diagonal, shiftedFeet, 20), (fromAbove.y - 1.83) / -diagonal.y);
  close(bodyHitDistance({ x: 0, y: -2, z: 0 }, { x: 0, y: 1, z: 0 }, feet, 10), 2.18);
  close(bodyHitDistance({ x: 0, y: 1, z: -2 }, { x: 0, y: 0, z: 1 }, feet, 10), 1.66);
  assert.ok(bodyHitDistance(fromAbove, { x: 1e-9, y: -1, z: 0 }, feet, 10) !== null);
});

test('闭圆柱保留射程、内部出射面、外部未命中和最近目标语义', () => {
  assert.equal(bodyHitDistance({ x: 0, y: 2, z: 0 }, { x: 0, y: -1, z: 0 }, feet, 0.16), null);
  close(bodyHitDistance({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, feet, 10), 0.34);
  assert.equal(bodyHitDistance({ x: 1, y: 2, z: -2 }, { x: 0, y: 0, z: 1 }, feet, 10), null);
  assert.equal(bodyHitDistance({ x: 0, y: 1, z: -2 }, { x: 0, y: 0, z: 1 }, feet, 1.65), null);
  assert.equal(bodyHitDistance({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 }, feet, 10), null);
  const nearest = closestBodyHit({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, [
    { id: 'far', alive: true, position: { x: 0, y: 0, z: 4 } },
    { id: 'near', alive: true, position: { x: 0, y: 0, z: 2 } },
  ], 10);
  assert.equal(nearest.actor.id, 'near');
});
