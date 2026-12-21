// 核子危机世界组装：楼板、墙、爬梯、外场、A 区、室内、B 区、标记和远景。
import * as THREE from 'three';
import { createNukeKit } from './materials.js';
import { createWorldHelpers } from './world/helpers.js';
import { buildFloors } from './world/floors.js';
import { buildLadders } from './world/ladders.js';
import { buildWalls } from './world/walls.js';
import { buildOutside } from './world/outside.js';
import { buildCtYard } from './world/ctYard.js';
import { buildASite } from './world/asite.js';
import { buildInterior } from './world/interior.js';
import { buildRampHall } from './world/rampHall.js';
import { buildRampTracks } from './world/rampTracks.js';
import { buildBSite } from './world/bsite.js';
import { buildUnderground } from './world/underground.js';
import { buildProps } from './world/props.js';
import { buildBackdrop } from './world/backdrop.js';
import { buildVerge } from './world/landscape.js';
import { ROOMS } from './layout.js';
import { bakeStaticWorld } from '@shared/mergeStaticMeshes.js';
import { bakePointLightsIntoAtlas } from '@shared/bakePointLights.js';
import { indexWorld } from './physics.js';

export function createNukeWorld() {
  const kit = createNukeKit();
  const group = new THREE.Group();
  const solids = [];
  const platforms = [];
  const ladders = [];
  const rooms = ROOMS.map((r) => ({
    minX: r.x0, maxX: r.x1, minY: r.y0, maxY: r.y1, minZ: r.z0, maxZ: r.z1,
    ceiling: r.ceiling, decks: r.decks, connected: r.connected,
  }));
  const geoCache = new Map();
  const ctx = { kit, group, solids, platforms, ladders, rooms, geoCache };
  Object.assign(ctx, createWorldHelpers(ctx));

  buildFloors(ctx);
  buildWalls(ctx);
  buildLadders(ctx);
  buildOutside(ctx);
  buildCtYard(ctx);
  buildASite(ctx);
  buildInterior(ctx);
  buildRampHall(ctx);
  buildRampTracks(ctx);
  buildBSite(ctx);
  buildUnderground(ctx);
  buildProps(ctx);
  buildBackdrop(ctx);
  buildVerge(ctx);
  ctx.commitBoxes();
  bakeStaticWorld(group, undefined, { ySplitAt: 0 });
  bakePointLightsIntoAtlas(group);

  const world = {
    group,
    solids,
    platforms,
    ladders,
    rooms,
    stairPlatforms: platforms.filter((p) => p.stair),
    // 道具没有动画。main.js 每帧仍会调用。
    update() {},
  };
  indexWorld(world);
  return world;
}
