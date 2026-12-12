import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadDust2WorldForTest } from './helpers/dust2WorldTestSetup.mjs';
await loadDust2WorldForTest();
const { createCsT } = await import('../src/shared/csT.js');
const { createDust2Combat } = await import('../src/scenes/dust2/combat.js');

function flatFixture() {
  return {
    world: {
      solids: [],
      platforms: [{ minX: -100, maxX: 100, minZ: -100, maxZ: 150, top: 0, bottom: -0.8 }],
    },
    navigation: {
      findPath(_from, goal) { return [{ x: goal.x, y: goal.y ?? 0, z: goal.z }]; },
      canWalk() { return true; },
      pathCost(from, to) { return Math.hypot(to.x - from.x, (to.y ?? 0) - from.y, to.z - from.z); },
    },
  };
}

test('real Dust2 actors retain atlas shader, team tint, independent animation and reusable resources', () => {
  const { world, navigation } = flatFixture();
  const scene = new THREE.Scene();
  const combat = createDust2Combat({
    world, navigation, scene, traceWorld: () => null, rng: () => 0.5,
  });
  const firstRoster = combat.actors.slice();
  assert.equal(firstRoster.length, 10);

  const attack = combat.getActor('attack-1');
  const defense = combat.getActor('defense-1');
  const attackMesh = attack.visual.skin.mesh;
  const defenseMesh = defense.visual.skin.mesh;
  assert.equal(attackMesh.material.map, defenseMesh.material.map, 'same outfit atlases share a map');
  assert.equal(typeof attackMesh.material.onBeforeCompile, 'function', 'atlas shader hook remains attached');
  assert.equal(typeof attackMesh.customDepthMaterial.onBeforeCompile, 'function', 'depth shader hook remains attached');
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <emissivemap_fragment>',
  };
  attackMesh.material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.atlasTiles, 'atlas compile installs its tile uniform');
  assert.ok(shader.uniforms.atlasInset, 'atlas compile installs its sampling inset uniform');
  assert.ok(shader.uniforms.boneMatrices, 'atlas compile installs that actor’s bone matrices');
  assert.notEqual(shader.uniforms.boneMatrices.value, defenseMesh.material.userData.boneUniform.value);
  const initialBones = shader.uniforms.boneMatrices.value.slice();
  const otherBones = defenseMesh.material.userData.boneUniform.value.slice();
  assert.notDeepEqual(attackMesh.material.color.toArray(), defenseMesh.material.color.toArray(), 'teams have separate material tints');

  attack.visual.update(0.3, true);
  assert.notDeepEqual(shader.uniforms.boneMatrices.value, initialBones);
  assert.deepEqual(defenseMesh.material.userData.boneUniform.value, otherBones);
  assert.notEqual(attack.visual.legL.hip.rotation.x, 0, 'walking animates the independent rig');
  const anotherActor = combat.getActor('attack-2');
  anotherActor.visual.update(0.3, true);
  combat.reset('defense');
  assert.equal(combat.actors.length, 10);
  assert.ok(combat.actors.every((actor, index) => actor === firstRoster[index]), 'round reset reuses actor records and models');
  assert.equal(combat.getActor('attack-1').group, attack.group);
  assert.equal(attack.visual.legL.hip.rotation.x, 0, 'reset clears animation phase');
  assert.equal(attack.visual.skin.mesh.material, attackMesh.material);
  assert.equal(combat.controlledId, 'defense-1');

  const sharedAtlas = attackMesh.material.map;
  let disposed = 0;
  const originalDispose = sharedAtlas.dispose.bind(sharedAtlas);
  sharedAtlas.dispose = () => { disposed += 1; originalDispose(); };
  combat.dispose();
  assert.equal(disposed, 1, 'combat releases the shared atlas once');
  assert.equal(scene.children.filter((child) => child.isGroup).length, 0, 'combat removes the ten model groups');
});

test('Dust2 visual reset clears recoil, aim and head and limb state', () => {
  const atlasCache = new Map();
  const model = createCsT({ armed: true, atlasCache });
  model.setAimPitch(0.4);
  model.recoil();
  model.update(0.1, true);
  model.resetAnimation();
  assert.equal(model.legL.hip.rotation.x, 0);
  assert.equal(model.legR.knee.rotation.x, 0);
  assert.equal(model.chest.position.y, 0);
  assert.equal(model.pistol.weapon.rotation.x, 0.28);
  assert.equal(model.pistol.weapon.position.z, 0.28);
  model.group.traverse((object) => {
    if (object.isMesh) {
      object.geometry?.dispose();
      object.material?.dispose();
      object.customDepthMaterial?.dispose();
    }
  });
  for (const texture of atlasCache.values()) texture.dispose();
});
