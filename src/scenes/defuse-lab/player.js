import * as THREE from 'three';
import { createFirstPersonView } from '@shared/firstPerson.js';
import { LAB_GROUND_Y } from './arena.js';

const EYE_HEIGHT = 1.65;
const WALK_SPEED = 3.8;
const RUN_SPEED = 7.2;
const JUMP_SPEED = 8.6;
const GRAVITY = 24;
const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const MOVEMENT_KEYS = new Set([...ARROWS, 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space']);
const CONTROL_SELECTOR = 'button, input, select, textarea, a, summary, [contenteditable]:not([contenteditable="false"]), [role="button"]';
const UP = new THREE.Vector3(0, 1, 0);

export function createLabPlayer({ camera, domElement, canOccupy }) {
  const view = createFirstPersonView({
    camera, domElement, getFov: () => 90,
    allowToggle: false, showCrosshair: false, lockOnClick: false,
  });
  const keys = new Set();
  const feet = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();
  const eye = new THREE.Vector3();
  let jumpRequested = false;
  let jumpVelocity = 0;
  let grounded = true;

  function clearInput() {
    keys.clear();
    jumpRequested = false;
  }

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
        !MOVEMENT_KEYS.has(event.code) || event.target?.closest?.(CONTROL_SELECTOR)) return;
    if (ARROWS.includes(event.code) || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') jumpRequested = true;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInput();
  });

  function reset(spawn) {
    clearInput();
    feet.set(spawn.x, spawn.y, spawn.z);
    grounded = true;
    jumpVelocity = 0;
    view.enter({ lock: false });
    view.setFacingYaw(spawn.yaw, spawn.pitch);
    syncCamera();
  }

  function observe({ position, yaw, pitch = 0 }) {
    camera.position.copy(position).addScaledVector(UP, EYE_HEIGHT);
    const horizontal = Math.cos(pitch);
    camera.lookAt(
      camera.position.x + Math.sin(yaw) * horizontal,
      camera.position.y + Math.sin(pitch),
      camera.position.z + Math.cos(yaw) * horizontal,
    );
  }

  function moveAlongGround(dt) {
    const pressed = (code) => Number(keys.has(code));
    if (ARROWS.some((code) => keys.has(code))) {
      move.set(pressed('ArrowRight') - pressed('ArrowLeft'), 0, pressed('ArrowDown') - pressed('ArrowUp'));
    } else {
      const x = pressed('KeyD') - pressed('KeyA');
      const z = pressed('KeyW') - pressed('KeyS');
      if (x === 0 && z === 0) return;
      const yaw = view.facingYaw();
      forward.set(Math.sin(yaw), 0, Math.cos(yaw));
      right.crossVectors(forward, UP);
      move.copy(forward).multiplyScalar(z).addScaledVector(right, x);
    }
    if (move.lengthSq() === 0) return;

    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    move.normalize().multiplyScalar((running ? RUN_SPEED : WALK_SPEED) * dt);
    if (canOccupy(feet.x + move.x, feet.z + move.z)) {
      feet.add(move);
    } else {
      if (canOccupy(feet.x + move.x, feet.z)) feet.x += move.x;
      if (canOccupy(feet.x, feet.z + move.z)) feet.z += move.z;
    }
  }

  function syncCamera() {
    view.apply(eye.copy(feet).addScaledVector(UP, EYE_HEIGHT));
  }

  function update(dt) {
    dt = THREE.MathUtils.clamp(dt, 0, 0.05);
    if (dt > 0) {
      moveAlongGround(dt);
      if (jumpRequested && grounded) {
        jumpVelocity = JUMP_SPEED;
        grounded = false;
      }
      jumpRequested = false;
      if (!grounded) {
        feet.y += (jumpVelocity - GRAVITY * dt / 2) * dt;
        jumpVelocity -= GRAVITY * dt;
        if (feet.y <= LAB_GROUND_Y && jumpVelocity <= 0) {
          feet.y = LAB_GROUND_Y;
          grounded = true;
          jumpVelocity = 0;
        }
      }
    }
    syncCamera();
  }

  return {
    reset, update, observe, clearInput,
    getPosition: () => feet,
    getPose: () => ({ position: feet, yaw: view.facingYaw() }),
    isGrounded: () => grounded,
  };
}
