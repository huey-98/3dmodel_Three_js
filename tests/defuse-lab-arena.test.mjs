import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from 'three';
const shared = new URL('../src/shared/', import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`export function resolve(specifier, context, nextResolve) { return nextResolve(specifier.startsWith('@shared/') ? new URL(specifier.slice(8), ${JSON.stringify(shared)}).href : specifier); }`)}`, import.meta.url);
const {
  createLabArena,
  LAB_GROUND_Y,
  LAB_ROUTES,
  LAB_MID_POST,
  LAB_SITE_APPROACHES,
  LAB_SITES,
  LAB_SPAWNS,
  LAB_TEAM_SPAWNS,
} = await import('../src/scenes/defuse-lab/arena.js');

function setup() {
  const scene = new THREE.Scene();
  const arena = createLabArena(scene);
  scene.updateMatrixWorld(true);
  return { scene, arena };
}

function center(site) {
  return { x: (site.minX + site.maxX) / 2, z: (site.minZ + site.maxZ) / 2 };
}

function routeLength(from, path) {
  let length = 0;
  for (const point of path) {
    length += Math.hypot(point.x - from.x, point.z - from.z);
    from = point;
  }
  return length;
}

test('exports distinct 3v3 spawns and safe site approach points', () => {
  assert.equal(LAB_GROUND_Y, 0);
  assert.equal(LAB_TEAM_SPAWNS.attack.length, 3);
  assert.equal(LAB_TEAM_SPAWNS.defense.length, 3);
  const { arena } = setup();
  for (const spawn of [...LAB_TEAM_SPAWNS.attack, ...LAB_TEAM_SPAWNS.defense]) {
    assert.equal(arena.canOccupy(spawn.x, spawn.z), true);
    assert.ok(Number.isFinite(spawn.yaw));
  }
  for (const approaches of Object.values(LAB_SITE_APPROACHES)) {
    assert.ok(approaches.length >= 3);
    for (const point of approaches) assert.equal(arena.canOccupy(point.x, point.z), true);
  }
  assert.notDeepEqual(LAB_SITES.A, LAB_SITES.B);
  assert.ok(arena.canOccupy(LAB_SPAWNS.attack.x, LAB_SPAWNS.attack.z));
  assert.ok(arena.canOccupy(LAB_MID_POST.x, LAB_MID_POST.z));
});

test('every spawn can reach either site with a small CT opening advantage', () => {
  const { arena } = setup();
  for (const [siteId, site] of Object.entries(LAB_SITES)) {
    const end = center(site);
    const distances = {};
    for (const [side, spawns] of Object.entries(LAB_TEAM_SPAWNS)) {
      distances[side] = spawns.map((spawn) => {
        const path = arena.findPath(spawn, end);
        assert.ok(path?.length, `${side} can reach ${siteId}`);
        assert.deepEqual(path.at(-1), end);
        assert.ok(routeLength(spawn, path) > 20, 'both sides must travel from their start area');
        let previous = spawn;
        for (const point of path) {
          assert.deepEqual(arena.findPath(previous, point), [point], 'all smoothed path segments fit the player radius');
          previous = point;
        }
        return routeLength(spawn, path);
      });
    }
    for (const [index, attackDistance] of distances.attack.entries()) {
      const lead = attackDistance - distances.defense[index];
      assert.ok(lead > 0 && lead <= 3, `CT lead for slot ${index + 1} toward ${siteId} is ${lead}`);
    }
  }
  assert.equal(arena.findPath({ x: 100, z: 100 }, center(LAB_SITES.A)), null);
});

test('the marked T entrances, CT retake lanes and two-way middle are clear', () => {
  const { arena } = setup();
  function checkMarkers(from, markers) {
    for (const point of markers) {
      assert.deepEqual(arena.findPath(from, point), [point], `marked segment into ${JSON.stringify(point)} must be clear`);
      from = point;
    }
  }
  for (const [id, site] of Object.entries(LAB_SITES)) {
    const end = center(site);
    for (const route of [LAB_ROUTES.attack[id], LAB_ROUTES.attackMid[id]]) {
      for (const spawn of LAB_TEAM_SPAWNS.attack) checkMarkers(spawn, route.slice(0, 1));
      checkMarkers(route[0], [...route.slice(1), end]);
    }
    assert.notDeepEqual(LAB_ROUTES.attack[id].at(-1), LAB_ROUTES.attackMid[id].at(-1), `${id} outer and inner entries stay distinct`);
    checkMarkers(LAB_SPAWNS.defense, [...LAB_ROUTES.retake[id], end]);
  }

  const siteA = center(LAB_SITES.A);
  const siteB = center(LAB_SITES.B);
  checkMarkers(siteA, [...LAB_ROUTES.rotate, siteB]);
  checkMarkers(siteB, [...LAB_ROUTES.rotate].reverse().concat(siteA));
  const cross = arena.findPath(siteA, siteB);
  assert.ok(cross.length > 1, 'middle corner breaks the straight line between sites');
  assert.ok(cross.every(({ x }) => Math.abs(x) < 6.25), 'shortest rotation stays in the middle');
  assert.ok(arena.traceDistance({ ...siteA, y: 1.65 }, { x: 0, y: 0, z: 1 }, 24) < 24);

  // 丢掉中路后，CT 仍能沿本侧回防道穿过分岔转去另一个点。
  checkMarkers(siteA, [...LAB_ROUTES.retake.A].reverse().concat(LAB_ROUTES.retake.B.slice(1), siteB));
});

test('findPath attaches off-grid endpoints beside blocked rounded cells', () => {
  const { arena } = setup();
  const start = { x: -4.32, z: -5.2 };
  const goal = { x: 17, z: 2.4 };
  assert.equal(arena.canOccupy(start.x, start.z), true);
  assert.equal(arena.canOccupy(goal.x, goal.z), true);
  assert.equal(arena.canOccupy(-4.5, -5), false);
  const path = arena.findPath(start, goal);
  assert.ok(path?.length);
  assert.deepEqual(path.at(-1), goal);
});

test('canOccupy, traceDistance and traceWorld agree with lane geometry', () => {
  const { arena } = setup();
  assert.equal(arena.canOccupy(LAB_MID_POST.x, LAB_MID_POST.z), true);
  assert.equal(arena.canOccupy(0, 0), false); // 中转折角的挡墙
  const from = new THREE.Vector3(-18, 1.65, 0);
  const direction = new THREE.Vector3(1, 0, 0);
  assert.ok(Math.abs(arena.traceDistance(from, direction, 20) - 2.8) < 1e-9);
  const hit = arena.traceWorld(from, direction, 20);
  assert.ok(hit);
  assert.ok(Math.abs(hit.distance - 2.8) < 1e-5, 'the middle approach cover participates in shot tracing');

  const middle = new THREE.Vector3(LAB_MID_POST.x, 1.65, LAB_MID_POST.z);
  for (const { x, z } of LAB_TEAM_SPAWNS.attack) {
    const spawnEye = new THREE.Vector3(x, 1.65, z);
    const line = middle.clone().sub(spawnEye);
    const length = line.length();
    const aim = line.normalize();
    assert.ok(arena.traceDistance(spawnEye, aim, length) < length);
    assert.ok(arena.traceWorld(spawnEye, aim, length), 'a standing player in middle cannot see the T spawn');
  }
  const labelRay = arena.traceWorld(
    new THREE.Vector3(-5.5, 2.45, -12),
    new THREE.Vector3(1, 0, 0),
    11,
  );
  assert.equal(labelRay, null, 'decorative A 点 sign must not enter shot tracing');
});
