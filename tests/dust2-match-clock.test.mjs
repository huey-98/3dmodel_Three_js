import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSharedAlias } from './helpers/dust2WorldTestSetup.mjs';
import { MATCH_DT_CAP, matchClockDelta, matchHoldInterrupted } from '../src/scenes/dust2/matchClock.js';

registerSharedAlias();
const { createDust2Bomb } = await import('../src/scenes/dust2/bomb.js');

const sites = {
  A: { minX: 8, maxX: 12, minZ: 8, maxZ: 12, y: 0.8 },
  B: { minX: -12, maxX: -8, minZ: 8, maxZ: 12, y: 2 },
};
const roster = {
  attack: ['t1', 't2', 't3', 't4', 't5'],
  defense: ['ct1', 'ct2', 'ct3', 'ct4', 'ct5'],
};

test('match clocks use the movement dt cap and ignore unclamped hitch frameTime', () => {
  assert.equal(MATCH_DT_CAP, 0.05);
  assert.equal(matchClockDelta(0.016, 0.016), 0.016);
  assert.equal(matchClockDelta(0.05, 0.4), 0.05);
  assert.equal(matchClockDelta(0.05, 0.5), 0.05);
  assert.equal(matchClockDelta(0.05, 0.6), 0.05);
  assert.equal(matchClockDelta(0.4, 0.4), MATCH_DT_CAP);
  assert.equal(matchClockDelta(0, 0.5), 0);
  assert.equal(matchHoldInterrupted(0.5), false);
  assert.equal(matchHoldInterrupted(0.5001), true);
});

test('a 0.5s hitch advances a planted bomb by 0.05s, not 0.5s', () => {
  const rules = createDust2Bomb({
    sites, roster, groundAt: () => 0.8, rng: () => 0,
    roundOptions: { plantSeconds: 0.05, bombSeconds: 38 },
  });
  rules.step(0.05, { actors: [{ id: 't1', position: { x: 10, y: 0.8, z: 10 }, grounded: true, alive: true, holding: true }] });
  assert.equal(rules.getState().phase, 'planted');
  const before = rules.getState().timeLeft;
  const frameTime = 0.5;
  const dt = Math.min(frameTime, MATCH_DT_CAP);
  rules.step(matchClockDelta(dt, frameTime), { actors: [] });
  const skipped = before - rules.getState().timeLeft;
  assert.ok(Math.abs(skipped - MATCH_DT_CAP) < 1e-9, `skipped ${skipped}s`);
  assert.ok(skipped < frameTime);
});
