import * as THREE from 'three';

/** Original geometric objective prop and lightweight detonation cue. */
export function createDust2BombVisual({ scene } = {}) {
  if (!scene?.add) throw new TypeError('a Three.js scene is required');
  const group = new THREE.Group();
  group.name = 'dust2ObjectiveDevice';
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.27, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x343a36, roughness: 0.72, metalness: 0.28 }),
  );
  shell.position.y = 0.2;
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.045, 0.21),
    new THREE.MeshStandardMaterial({ color: 0x9b6b32, roughness: 0.58, metalness: 0.38 }),
  );
  cap.position.set(0, 0.36, 0);
  group.add(cap);

  const lensMaterial = new THREE.MeshStandardMaterial({
    color: 0x3be1bc,
    emissive: 0x159d7f,
    emissiveIntensity: 1.2,
    roughness: 0.28,
  });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 8), lensMaterial);
  lens.position.set(0, 0.37, 0.13);
  group.add(lens);
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.055, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x9b472e, roughness: 0.8 }),
  );
  band.position.y = 0.19;
  group.add(band);

  const pickupRing = new THREE.Mesh(
    new THREE.RingGeometry(0.54, 0.59, 40),
    new THREE.MeshBasicMaterial({ color: 0x54d6c0, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
  );
  pickupRing.rotation.x = -Math.PI / 2;
  pickupRing.position.y = 0.025;
  group.add(pickupRing);

  const blast = new THREE.Group();
  blast.name = 'dust2BlastEffect';
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({
    color: 0xffb054, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48), new THREE.MeshBasicMaterial({
    color: 0xffba65, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  wave.rotation.x = -Math.PI / 2;
  wave.position.y = 0.18;
  const velocities = Array.from({ length: 56 }, (_, i) => {
    const angle = i * 2.399963;
    const speed = 3 + (i % 13) * 0.62;
    return new THREE.Vector3(Math.cos(angle) * speed, 2 + (i % 7) * 0.82, Math.sin(angle) * speed);
  });
  const sparkPositions = new THREE.BufferAttribute(new Float32Array(velocities.length * 3), 3);
  const sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', sparkPositions), new THREE.PointsMaterial({
    color: 0xff9853, size: 0.3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sparks.frustumCulled = false;
  blast.add(wave, flash, sparks);
  blast.visible = false;
  scene.add(blast);

  let elapsed = 0;
  let blastAge = Infinity;
  let blastRadius = 1;
  function update(dt, state) {
    elapsed += Math.max(0, dt || 0);
    const bomb = state?.bomb;
    const status = bomb?.status;
    const position = bomb?.position;
    group.visible = Boolean(position) && (status === 'dropped' || status === 'planted');
    if (group.visible) {
      group.position.set(position.x, position.y, position.z);
      group.rotation.y = Math.sin(elapsed * 1.8) * 0.08;
      if (status === 'planted') {
        lensMaterial.emissiveIntensity = 1 + (0.5 + 0.5 * Math.sin(elapsed * 8)) * 2.6;
        pickupRing.material.color.setHex(0xff6948);
        pickupRing.material.opacity = 0.32 + 0.16 * Math.sin(elapsed * 7);
        group.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.025);
      } else {
        lensMaterial.emissiveIntensity = 1.2;
        pickupRing.material.color.setHex(0x54d6c0);
        pickupRing.material.opacity = 0.58 + Math.sin(elapsed * 3) * 0.12;
        group.scale.setScalar(1);
      }
    }
    if (blast.visible) {
      blastAge += Math.max(0, dt || 0);
      const progress = Math.min(1, blastAge / 0.9);
      const flashFade = Math.max(0, 1 - blastAge / 0.34);
      flash.scale.setScalar(0.8 + (1 - flashFade) * 4.1);
      flash.material.opacity = flashFade * 0.85;
      wave.scale.setScalar(Math.max(0.01, blastRadius * Math.min(1, blastAge / 0.58)));
      wave.material.opacity = (1 - progress) * 0.62;
      for (const [index, velocity] of velocities.entries()) {
        sparkPositions.setXYZ(index, velocity.x * blastAge, 0.3 + Math.max(0, velocity.y * blastAge - 5 * blastAge ** 2), velocity.z * blastAge);
      }
      sparkPositions.needsUpdate = true;
      sparks.material.opacity = (1 - progress) * 0.9;
      blast.visible = progress < 1;
    }
  }

  function explode(explosion) {
    if (!explosion?.position) return;
    blast.position.set(explosion.position.x, explosion.position.y, explosion.position.z);
    blastRadius = explosion.radius ?? 18;
    blastAge = 0;
    blast.visible = true;
    group.visible = false;
  }

  function dispose() {
    scene.remove(group, blast);
    for (const object of [group, blast]) object.traverse((child) => {
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
      else child.material?.dispose();
    });
  }

  scene.add(group);
  return { group, update, explode, dispose };
}
