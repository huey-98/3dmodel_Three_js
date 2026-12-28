import { RIFLE_VIEW, RIFLE_ROLL, PISTOL_VIEW } from './constants.js';

const akIdle = { ...RIFLE_VIEW, roll: RIFLE_ROLL, show: 0, withdraw: 0 };
const glockIdle = { ...PISTOL_VIEW, roll: 0, show: 0, withdraw: 0 };
const deagleIdle = { ...PISTOL_VIEW, x: 0.185, y: -0.17, roll: 0, show: 0, withdraw: 0 };
export const firearmTracks = {
  ak47: [
    { t: 0, ...akIdle },
    { t: 0.2, ...akIdle, x: 0.17, dx: -0.22, show: 0.25, withdraw: 1 },
    { t: 0.7, x: 0.035, y: -0.09, z: -0.46, dx: -0.78, dy: 0.13, dz: -0.63, roll: -0.12, show: 1, withdraw: 1 },
    { t: 1.8, x: 0.025, y: -0.08, z: -0.45, dx: -0.82, dy: 0.12, dz: -0.58, roll: 0.08, show: 1, withdraw: 1 },
    { t: 2.65, x: 0.055, y: -0.09, z: -0.48, dx: -0.7, dy: 0.2, dz: -0.7, roll: -0.5, show: 1, withdraw: 1 },
    { t: 3.4, ...akIdle, x: 0.17, dx: -0.2, show: 0.2, withdraw: 1 },
    { t: 3.7, ...akIdle },
  ],
  glock: [
    { t: 0, ...glockIdle },
    { t: 0.16, ...glockIdle, y: -0.14, dx: -0.23, show: 0.2, withdraw: 1 },
    { t: 0.55, x: 0.11, y: -0.035, z: -0.38, dx: -0.8, dy: 0.3, dz: -0.52, roll: 0.1, show: 1, withdraw: 1 },
    { t: 1.35, x: 0.11, y: -0.04, z: -0.38, dx: -0.72, dy: 0.24, dz: -0.65, roll: -0.18, show: 1, withdraw: 1 },
    { t: 1.9, x: 0.08, y: -0.08, z: -0.4, dx: -0.22, dy: 0.54, dz: -0.8, roll: -1.2, show: 1, withdraw: 1 },
    { t: 2.55, x: 0.09, y: -0.08, z: -0.41, dx: -0.28, dy: 0.5, dz: -0.8, roll: -1.05, show: 1, withdraw: 1 },
    { t: 2.95, ...glockIdle, y: -0.14, show: 0.2, withdraw: 1 },
    { t: 3.2, ...glockIdle },
  ],
  deagle: [
    { t: 0, ...deagleIdle },
    { t: 0.23, ...deagleIdle, y: -0.145, dx: -0.2, show: 0.2, withdraw: 1 },
    { t: 0.85, x: 0.105, y: -0.055, z: -0.41, dx: -0.65, dy: 0.25, dz: -0.72, roll: -0.12, show: 1, withdraw: 1 },
    { t: 1.95, x: 0.10, y: -0.048, z: -0.4, dx: -0.68, dy: 0.26, dz: -0.68, roll: -0.26, show: 1, withdraw: 1 },
    { t: 2.65, x: 0.12, y: -0.07, z: -0.41, dx: -0.39, dy: 0.44, dz: -0.8, roll: -0.68, show: 1, withdraw: 1 },
    { t: 3.2, ...deagleIdle, y: -0.145, show: 0.2, withdraw: 1 },
    { t: 3.55, ...deagleIdle },
  ],
};
