import { createDefuseRound } from '@shared/defuse/createDefuseRound.js';
import { DUST2_BOMB_USE_RADIUS } from './matchLayout.js';

const BLAST_RADIUS = 18;
const MAX_BLAST_DAMAGE = 500;
const RULES_GROUND_Y = 0;

function clonePosition(position) {
  return position && { x: position.x, y: position.y, z: position.z };
}

function closestSite(sites, position) {
  return Object.entries(sites).find(([, bounds]) => position.x >= bounds.minX
    && position.x <= bounds.maxX && position.z >= bounds.minZ && position.z <= bounds.maxZ)?.[0] ?? null;
}

/** Strong radial damage with 3D falloff and hard obstruction by the supplied world LOS test. */
export function calculateDust2BlastDamage(origin, target, {
  radius = BLAST_RADIUS,
  maxDamage = MAX_BLAST_DAMAGE,
  hasLineOfSight = () => true,
} = {}) {
  if (!origin || !target || !Number.isFinite(radius) || radius <= 0) return 0;
  const distance = Math.hypot(target.x - origin.x, target.y - origin.y, target.z - origin.z);
  if (distance >= radius || !hasLineOfSight(
    { x: origin.x, y: origin.y + 0.28, z: origin.z },
    { x: target.x, y: target.y + 1.05, z: target.z },
  )) return 0;
  const falloff = 1 - distance / radius;
  return Math.max(0, Math.round(maxDamage * falloff * falloff));
}

/** Dust2 PVE objective adapter. The shared defuse clock remains the authority for round outcomes. */
export function createDust2Bomb({
  sites,
  roster,
  initialSide = 'attack',
  groundAt = () => 0,
  hasLineOfSight = () => true,
  fallbackPosition = () => ({ x: 0, y: 0, z: 0 }),
  rng = Math.random,
  pickupRadius = DUST2_BOMB_USE_RADIUS,
  blastRadius = BLAST_RADIUS,
  maxBlastDamage = MAX_BLAST_DAMAGE,
  roundOptions = {},
} = {}) {
  if (!sites || !roster?.attack?.length || !roster?.defense?.length) {
    throw new TypeError('sites and non-empty attack/defense rosters are required');
  }
  const attackers = new Set(roster.attack);
  const defenders = new Set(roster.defense);
  const actorsById = new Map();
  let round = null;
  let carrierId = null;
  let droppedPosition = null;
  let plantedPosition = null;
  let bombStatus = 'carried';
  let lastExplosion = null;

  function chooseCarrier() {
    const choices = [...attackers];
    const index = Math.min(choices.length - 1, Math.floor(Math.max(0, Math.min(0.999999999, rng())) * choices.length));
    return choices[index];
  }

  function start(initial = initialSide) {
    round = createDefuseRound({
      sites,
      roster,
      combat: true,
      initialSide: initial,
      groundY: RULES_GROUND_Y,
      defuseRadius: pickupRadius,
      ...roundOptions,
    });
    carrierId = chooseCarrier();
    droppedPosition = null;
    plantedPosition = null;
    bombStatus = 'carried';
    lastExplosion = null;
  }

  function setActors(actors = []) {
    for (const actor of actors) {
      if (!actor?.id) continue;
      actorsById.set(actor.id, { ...actor, position: clonePosition(actor.position) });
    }
  }

  function floorPosition(position) {
    if (!position) return null;
    const floorY = groundAt(clonePosition(position));
    if (!Number.isFinite(floorY)) return null;
    return { x: position.x, y: floorY, z: position.z };
  }

  function isAlive(actor) {
    return actor && actor.alive !== false && !(Number.isFinite(actor.hp) && actor.hp <= 0);
  }

  function canPlant(actor) {
    if (!isAlive(actor) || actor.id !== carrierId || !actor.grounded || !actor.holding) return false;
    const floor = floorPosition(actor.position);
    if (!floor || Math.abs(actor.position.y - floor.y) > 0.16) return false;
    const siteId = floor && closestSite(sites, floor);
    return Boolean(siteId) && Number.isFinite(sites[siteId].y)
      && Math.abs(floor.y - sites[siteId].y) <= 0.22;
  }

  function canDefuse(actor) {
    if (!isAlive(actor) || !defenders.has(actor.id) || !actor.grounded || !actor.holding || !plantedPosition) return false;
    const floor = floorPosition(actor.position);
    if (!floor || Math.abs(actor.position.y - floor.y) > 0.16 || Math.abs(floor.y - plantedPosition.y) > 1.15
      || Math.hypot(floor.x - plantedPosition.x, floor.z - plantedPosition.z) > pickupRadius) return false;
    return hasLineOfSight(
      { x: floor.x, y: floor.y + 0.9, z: floor.z },
      { x: plantedPosition.x, y: plantedPosition.y + 0.18, z: plantedPosition.z },
    );
  }

  function canPickup(actor, position) {
    if (!isAlive(actor) || !attackers.has(actor.id) || !actor.grounded) return false;
    const floor = floorPosition(position);
    if (!floor || !droppedPosition || Math.abs(position.y - floor.y) > 0.16) return false;
    if (Math.hypot(floor.x - droppedPosition.x, floor.z - droppedPosition.z) > pickupRadius
      || Math.abs(floor.y - droppedPosition.y) > 1.15) return false;
    return hasLineOfSight(
      { x: floor.x, y: floor.y + 0.85, z: floor.z },
      { x: droppedPosition.x, y: droppedPosition.y + 0.18, z: droppedPosition.z },
    );
  }

  function normalizeActors(actors) {
    if (bombStatus === 'dropped') return [];
    return actors.filter((actor) => isAlive(actor)).flatMap((actor) => {
      if (bombStatus === 'carried' && !canPlant(actor)) return [];
      if (bombStatus === 'planted' && !canDefuse(actor)) return [];
      const floor = floorPosition(actor.position);
      if (!floor) return [];
      return [{
        ...actor,
        // The shared rules accept one ground plane; validate real floor height before mapping.
        position: { x: floor.x, y: RULES_GROUND_Y, z: floor.z },
        grounded: actor.grounded !== false,
        holding: Boolean(actor.holding),
        siteId: closestSite(sites, floor),
      }];
    });
  }

  function getState() {
    const core = round.getState();
    const visiblePosition = bombStatus === 'planted' ? plantedPosition
      : bombStatus === 'carried' ? actorsById.get(carrierId)?.position ?? null
        : droppedPosition;
    const bomb = {
      status: bombStatus,
      carrierId,
      position: clonePosition(visiblePosition),
      ...(visiblePosition ?? {}),
      ...(core.bomb?.siteId ? { siteId: core.bomb.siteId } : {}),
    };
    return { ...core, bomb };
  }

  function eliminate(id, position = null) {
    const actor = actorsById.get(id);
    const actualPosition = clonePosition(position) ?? clonePosition(actor?.position);
    const eliminated = round.eliminate(id);
    if (!eliminated) return false;
    if (id === carrierId && bombStatus === 'carried') {
      const floor = actualPosition && floorPosition(actualPosition);
      droppedPosition = floor ?? clonePosition(fallbackPosition(actualPosition, id));
      carrierId = null;
      bombStatus = 'dropped';
    }
    return true;
  }

  function step(dt, input = {}) {
    if (round.getState().phase === 'ended') return { state: getState(), explosion: null };
    const actors = input.actors ?? [];
    setActors(actors);
    if (bombStatus === 'dropped') {
      const eligible = actors.filter((actor) => canPickup(actor, actor.position));
      eligible.sort((a, b) => Math.hypot(a.position.x - droppedPosition.x, a.position.z - droppedPosition.z)
        - Math.hypot(b.position.x - droppedPosition.x, b.position.z - droppedPosition.z));
      if (eligible[0]) {
        carrierId = eligible[0].id;
        droppedPosition = null;
        bombStatus = 'carried';
      }
    }
    round.step(dt, { actors: normalizeActors(actors) });
    const core = round.getState();
    if (core.phase === 'planted' && bombStatus !== 'planted') {
      const source = actorsById.get(carrierId)?.position;
      plantedPosition = floorPosition(source) ?? clonePosition(core.bomb);
      bombStatus = 'planted';
      carrierId = null;
    }
    if (core.reason === 'detonated' && !lastExplosion) {
      const origin = clonePosition(plantedPosition ?? core.bomb);
      const damage = actors.filter((actor) => isAlive(actor)).map((actor) => ({
        id: actor.id,
        amount: calculateDust2BlastDamage(origin, actor.position, {
          radius: blastRadius,
          maxDamage: maxBlastDamage,
          hasLineOfSight,
        }),
      })).filter((entry) => entry.amount > 0);
      lastExplosion = { position: origin, radius: blastRadius, damage };
      bombStatus = 'detonated';
      return { state: getState(), explosion: lastExplosion };
    }
    if (core.reason === 'defused') bombStatus = 'defused';
    return { state: getState(), explosion: null };
  }

  start(initialSide);
  return {
    getState,
    step,
    eliminate,
    nextRound() {
      if (!round.nextRound()) return false;
      actorsById.clear();
      carrierId = chooseCarrier();
      droppedPosition = null;
      plantedPosition = null;
      bombStatus = 'carried';
      lastExplosion = null;
      return true;
    },
    resetMatch(nextSide = initialSide) {
      actorsById.clear();
      initialSide = nextSide;
      start(nextSide);
    },
    cancelInteraction: (...args) => round.cancelInteraction(...args),
  };
}
