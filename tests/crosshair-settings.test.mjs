import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCrosshairSettings } from '../src/shared/playSettings.js';
import { applyCrosshairStyle } from '../src/shared/firstPerson.js';

function makeNodes() {
  const el = () => ({ style: {} });
  return { crosshair: el(), ticks: [el(), el(), el(), el()], dot: el(), ring: el() };
}

test('normalizeCrosshairSettings validates color, clamps size, and falls back on bad shape', () => {
  assert.deepEqual(normalizeCrosshairSettings({}), { color: '#3ddc6a', size: 1, shape: 'cross-dot' });
  assert.deepEqual(
    normalizeCrosshairSettings({ crosshairColor: '#FF4D4D', crosshairSize: 5, crosshairShape: 'circle' }),
    { color: '#ff4d4d', size: 2, shape: 'circle' },
  );
  assert.deepEqual(
    normalizeCrosshairSettings({ crosshairColor: 'red', crosshairSize: 0.1, crosshairShape: 'triangle' }),
    { color: '#3ddc6a', size: 0.5, shape: 'cross-dot' },
  );
  assert.equal(normalizeCrosshairSettings(null).shape, 'cross-dot');
});

test('applyCrosshairStyle toggles visibility per shape and scales geometry', () => {
  const cross = makeNodes();
  applyCrosshairStyle(cross, { color: '#ff4d4d', size: 1, shape: 'cross' }, 0);
  assert.ok(cross.ticks.every((t) => t.style.display === 'block'));
  assert.equal(cross.dot.style.display, 'none');
  assert.equal(cross.ring.style.display, 'none');
  assert.equal(cross.crosshair.style.width, '26px');
  assert.equal(cross.ticks[0].style.background, '#ff4d4d');

  const crossDot = makeNodes();
  applyCrosshairStyle(crossDot, { color: '#3ddc6a', size: 2, shape: 'cross-dot' }, 0);
  assert.ok(crossDot.ticks.every((t) => t.style.display === 'block'));
  assert.equal(crossDot.dot.style.display, 'block');
  assert.equal(crossDot.dot.style.width, '6px');
  assert.equal(crossDot.ticks[0].style.width, '16px');

  const dot = makeNodes();
  applyCrosshairStyle(dot, { color: '#ffffff', size: 1, shape: 'dot' }, 0);
  assert.ok(dot.ticks.every((t) => t.style.display === 'none'));
  assert.equal(dot.dot.style.display, 'block');
  assert.equal(dot.dot.style.width, '4px');
  assert.equal(dot.ring.style.display, 'none');

  const ring = makeNodes();
  applyCrosshairStyle(ring, { color: '#ffd84d', size: 1, shape: 'circle' }, 10);
  assert.ok(ring.ticks.every((t) => t.style.display === 'none'));
  assert.equal(ring.dot.style.display, 'none');
  assert.equal(ring.ring.style.display, 'block');
  assert.equal(ring.ring.style.border, '2px solid #ffd84d');
});
