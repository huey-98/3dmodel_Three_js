import * as THREE from 'three';
import { FIRST_RAMP, SECOND_RAMP, LOWER_H } from '../layout.js';

// 双轨沿坡面放置。长度用斜边，平段也沿用相同的轨距和截面。
function tracks({ box, kit }, { x0, x1, z0, z1, from, to }) {
  const angle = Math.atan2(from - to, z1 - z0);
  const length = Math.hypot(z1 - z0, from - to);
  const strip = (x, width, height, mat) => {
    const bar = box(width, height, length, mat, x, (from + to) / 2 + height / 2, (z0 + z1) / 2);
    bar.rotation.x = angle;
  };
  for (const sign of [-1, 1]) {
    const x = (x0 + x1) / 2 + sign * 1.15;
    strip(x, 0.26, 0.012, kit.dark);
    strip(x + sign * 0.065, 0.075, 0.023, kit.trim);
    strip(x - sign * 0.075, 0.09, 0.02, kit.hazard);
    strip(sign < 0 ? x0 + 0.15 : x1 - 0.15, 0.055, 0.012, kit.safetyYellow);
  }
}

export function buildRampTracks(ctx) {
  const { box, kit } = ctx;
  const level = (ramp, z0, z1, y) => tracks(ctx, { ...ramp, z0, z1, from: y, to: y });
  tracks(ctx, FIRST_RAMP);
  tracks(ctx, SECOND_RAMP);
  level(FIRST_RAMP, -16, FIRST_RAMP.z0, FIRST_RAMP.from);
  level(FIRST_RAMP, FIRST_RAMP.z1, 7.66, FIRST_RAMP.from);
  level(FIRST_RAMP, FIRST_RAMP.z1, 1.36, LOWER_H);
  level(SECOND_RAMP, 2.04, SECOND_RAMP.z0, LOWER_H);

  // 从第一坡下来时正对卷帘背面，左右门洞通向 B 厅上层。
  const back = new THREE.MeshStandardMaterial({ color: 0x728090, metalness: 0.46 });
  const y = LOWER_H;
  box(5.46, 2.56, 0.08, back, 16.25, y + 1.28, 1.35);
  for (let i = 1; i < 15; i++) {
    box(5.42, 0.018, 0.025, kit.beam, 16.25, y + i * 0.17, 1.305);
  }
  for (const x of [11, 13.5, 19, 21.4]) {
    box(0.11, 2.4, 0.12, kit.beam, x, y + 1.2, 1.3);
  }
  for (const x of [12.25, 20.2]) {
    box(2.6, 0.16, 0.14, kit.beam, x, y + 2.41, 1.3);
    box(1.5, 0.08, 0.16, kit.trim, x, y + 2.53, 1.25);
  }
}
