// 临时预览：用真实的 createCarbine 摆出指定武器和挥刀时刻，供截图脚本调用。
import * as THREE from 'three';
import { createCarbine } from '@shared/weapons/createCarbine.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.domElement.id = 'view';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7d8c94);
const camera = new THREE.PerspectiveCamera(90, innerWidth / innerHeight, 0.1, 100);

const label = document.getElementById('label');
const gun = createCarbine({
  scene,
  camera,
  domElement: renderer.domElement,
  isFirstPerson: () => true,
  traceWorld: () => null,
  hudRoot: document.body,
  getSound: () => false,
});

const KEYS = { rifle: 'Digit1', pistol: 'Digit2', knife: 'Digit3' };

function advance(seconds) {
  const step = 1 / 120;
  let left = seconds;
  while (left > 1e-6) {
    const dt = Math.min(step, left);
    gun.update(dt, {});
    left -= dt;
  }
}

function draw() {
  renderer.render(scene, camera);
  gun.render(renderer);
}

window.__preview = {
  ready: true,
  setLabel(text) { label.textContent = text; },
  idle(name) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: KEYS[name] }));
    advance(1);
    draw();
  },
  swing(seconds, button = 0) {
    advance(1.2); // 先让上一刀走完、冷却归零，否则这次按下会被忽略
    renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button }));
    advance(seconds);
    draw();
  },
};
