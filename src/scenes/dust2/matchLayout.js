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

export const DUST2_TACTICAL = {
  A: {
    routes: [
      [{ x: 29, y: 0.8, z: 55 }, { x: 40, y: 0.8, z: 30 }],
      [{ x: 11.5, y: 0.8, z: 76.8 }, { x: 10, y: 1.6, z: 45 }, { x: 24, y: 5, z: 20 }],
    ],
    approaches: [{ x: 31, y: 5, z: 5 }, { x: 27, y: 5, z: 11 }, { x: 39, y: 1.28, z: 14 }],
    defense: [{ x: 31, y: 5, z: 5 }, { x: 27, y: 5, z: 11 }],
  },
  B: {
    routes: [
      [{ x: -30, y: 1.6, z: 40 }, { x: -35, y: 1.6, z: 29 }],
      [{ x: 0, y: -1, z: 22 }],
    ],
    approaches: [{ x: -16, y: 2, z: 13 }, { x: -25, y: 2, z: 20 }, { x: -13, y: 2, z: 17 }],
    defense: [{ x: -16, y: 2, z: 13 }, { x: -25, y: 2, z: 20 }],
  },
};

// The opening planner compares site centers and defensive posts from spawns.
// Warm these first, then the initial lane entrances.
export function dust2OpeningRoutes() {
  const routes = [];
  const sites = Object.keys(DUST2_SITES);
  for (const start of DUST2_TEAM_SPAWNS.attack) {
    for (const site of sites) routes.push([start, DUST2_SITES[site].center]);
  }
  const mid = { x: 0, y: -1, z: 22 };
  for (const start of DUST2_TEAM_SPAWNS.defense) {
    for (const site of sites) {
      for (const post of DUST2_TACTICAL[site].defense) routes.push([start, post]);
    }
    routes.push([start, mid]);
  }
  for (const start of DUST2_TEAM_SPAWNS.attack) {
    for (const site of sites) {
      const tactical = DUST2_TACTICAL[site];
      for (const lane of tactical.routes) if (lane.length) routes.push([start, lane[0]]);
    }
  }
  return routes;
}

export const DUST2_RADAR_BOUNDS = { minX: -44, maxX: 60, minZ: -4, maxZ: 98 };
export const DUST2_BOMB_USE_RADIUS = 1.65;

export const DUST2_ROSTER = Object.fromEntries(Object.entries(DUST2_TEAM_SPAWNS).map(([side, starts]) => [
  side, starts.map((_, index) => `${side}-${index + 1}`),
]));
