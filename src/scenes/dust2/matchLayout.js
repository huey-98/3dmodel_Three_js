import { A_PLAT_Y, B_Y, CT_Y, T_Y } from './layout.js';

export const DUST2_TEAM_SPAWNS = {
  attack: [
    { x: -8, y: T_Y, z: 83, yaw: Math.PI },
    { x: -11, y: T_Y, z: 85, yaw: Math.PI },
    { x: -6, y: T_Y, z: 85, yaw: Math.PI },
    { x: -9, y: T_Y, z: 87, yaw: Math.PI },
    { x: -13, y: T_Y, z: 86, yaw: Math.PI },
  ],
  defense: [
    { x: 15, y: CT_Y, z: 12, yaw: 0 },
    { x: 13.3, y: CT_Y, z: 13.4, yaw: 0 },
    { x: 17, y: CT_Y, z: 12.4, yaw: 0 },
    { x: 13.8, y: CT_Y, z: 10.6, yaw: 0 },
    { x: 17.4, y: CT_Y, z: 10.1, yaw: 0 },
  ],
};

export const DUST2_SITES = {
  A: { minX: 25.7, maxX: 31.6, minZ: 4.9, maxZ: 10.1, y: A_PLAT_Y, center: { x: 28, y: A_PLAT_Y, z: 8 } },
  B: { minX: -22, maxX: -16, minZ: 11, maxZ: 17, y: B_Y, center: { x: -19, y: B_Y, z: 14 } },
};

export const DUST2_RADAR_BOUNDS = { minX: -44, maxX: 60, minZ: -4, maxZ: 98 };
export const DUST2_BOMB_USE_RADIUS = 1.65;

export const DUST2_ROSTER = Object.fromEntries(Object.entries(DUST2_TEAM_SPAWNS).map(([side, starts]) => [
  side, starts.map((_, index) => `${side}-${index + 1}`),
]));
