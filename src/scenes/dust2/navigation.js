// Collision-aware, multi-level navigation for Dust2 bots.
import { PERSON_R, STEP_UP, EYE_HEIGHT } from './constants.js';

const CELL = 0.5;
const RADIUS = PERSON_R;
const MAX_NAV_STEP_UP = STEP_UP + 0.06;
const MAX_NAV_STEP_DOWN = 0.58;
const MAX_CACHE_ENTRIES = 512;
const MAX_CANDIDATE_RANGES = 2048;
const MAX_SMOOTH_DISTANCE = 8;
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function* buildDust2Navigation(world) {
  const bounds = world.platforms.reduce((b, p) => ({
    minX: Math.min(b.minX, p.minX), maxX: Math.max(b.maxX, p.maxX),
    minZ: Math.min(b.minZ, p.minZ), maxZ: Math.max(b.maxZ, p.maxZ),
  }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
  const x0 = Math.floor(bounds.minX / CELL) * CELL;
  const z0 = Math.floor(bounds.minZ / CELL) * CELL;
  const nx = Math.ceil((bounds.maxX - x0) / CELL) + 1;
  const nz = Math.ceil((bounds.maxZ - z0) / CELL) + 1;
  const nodes = new Map();
  const buckets = new Map();
  const pathCache = new Map();
  // Navigation coordinates are bounded to the map, so a row-major integer is
  // a safe, allocation-free key for every sampled cell.
  const cellKey = (ix, iz) => ix < 0 || iz < 0 || ix >= nx || iz >= nz ? -1 : iz * nx + ix;
  const nodeKey = (ix, iz, y) => `${ix},${iz},${Math.round(y * 10)}`;
  // Align samples on half-meter coordinates so the real 1 m A-door leaf gap
  // has a center sample; a half-cell offset can miss that narrow passage.
  const xy = (ix, iz) => ({ x: x0 + ix * CELL, z: z0 + iz * CELL });

  // Physics queries normally scan the full collider list. The planner samples
  // thousands of points, so index colliders in coarse spatial buckets once.
  const BIN = 4;
  const platformBins = new Map(); const solidBins = new Map();
  const colliderBounds = world.platforms.concat(world.solids).reduce((b, item) => ({
    minX: Math.min(b.minX, item.minX), maxX: Math.max(b.maxX, item.maxX),
    minZ: Math.min(b.minZ, item.minZ), maxZ: Math.max(b.maxZ, item.maxZ),
  }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
  const binX0 = Math.floor(colliderBounds.minX / BIN); const binZ0 = Math.floor(colliderBounds.minZ / BIN);
  const binWidth = Math.ceil(colliderBounds.maxX / BIN) - binX0 + 1;
  const binHeight = Math.ceil(colliderBounds.maxZ / BIN) - binZ0 + 1;
  const binKey = (bx, bz) => {
    const ix = bx - binX0; const iz = bz - binZ0;
    return ix < 0 || iz < 0 || ix >= binWidth || iz >= binHeight ? -1 : iz * binWidth + ix;
  };
  const addToBins = (items, bins) => {
    for (const item of items) {
      const bx0 = Math.floor(item.minX / BIN); const bx1 = Math.floor(item.maxX / BIN);
      const bz0 = Math.floor(item.minZ / BIN); const bz1 = Math.floor(item.maxZ / BIN);
      for (let bz = bz0; bz <= bz1; bz++) for (let bx = bx0; bx <= bx1; bx++) {
        const key = binKey(bx, bz); if (key < 0) continue;
        if (!bins.has(key)) bins.set(key, []); bins.get(key).push(item);
      }
    }
  };
  addToBins(world.platforms, platformBins); addToBins(world.solids, solidBins);
  const candidateRangeCache = new Map();
  const candidates = (bins, x, z, r) => {
    const bx0 = Math.floor((x - r) / BIN); const bx1 = Math.floor((x + r) / BIN);
    const bz0 = Math.floor((z - r) / BIN); const bz1 = Math.floor((z + r) / BIN);
    const base = binKey(bx0, bz0);
    const category = bins === platformBins ? 0 : 1;
    // The fixed player radius spans at most two 4 m bins per axis. Encode the
    // lower-left bin and the two crossing bits without allocating a string.
    const cacheKey = base < 0 ? -1 : base * 8 + (bx1 - bx0) * 4 + (bz1 - bz0) * 2 + category;
    const cached = cacheKey >= 0 ? candidateRangeCache.get(cacheKey) : undefined;
    if (cached) return cached;
    const result = [];
    for (let bz = bz0; bz <= bz1; bz++)
      for (let bx = bx0; bx <= bx1; bx++) {
        const key = binKey(bx, bz);
        const list = key < 0 ? undefined : bins.get(key);
        if (list) for (const item of list) result.push(item);
      }
    // FIFO bound: the map is local to one build and cannot grow with queries.
    if (cacheKey >= 0) {
      if (candidateRangeCache.size >= MAX_CANDIDATE_RANGES) candidateRangeCache.delete(candidateRangeCache.keys().next().value);
      candidateRangeCache.set(cacheKey, result);
    }
    return result;
  };
  const overlaps = (x, z, box, r) => x > box.minX - r && x < box.maxX + r && z > box.minZ - r && z < box.maxZ + r;
  const localGroundAt = (x, z, r, feet) => {
    let y = -Infinity;
    for (const p of candidates(platformBins, x, z, r)) {
      if (p.top > feet + STEP_UP + 0.06 || !overlaps(x, z, p, r)) continue;
      if (p.top > y) y = p.top;
    }
    return y;
  };
  const localBlockedAt = (x, z, r, feet) => {
    for (const s of candidates(solidBins, x, z, r)) {
      if (s.top <= feet + STEP_UP || s.bottom >= feet + EYE_HEIGHT) continue;
      if (overlaps(x, z, s, r)) return true;
    }
    for (const p of candidates(platformBins, x, z, r)) {
      if (p.top <= feet + STEP_UP || p.bottom >= feet + 0.55) continue;
      if (overlaps(x, z, p, r)) return true;
    }
    return false;
  };

  let buildWork = 0;
  // Enumerate every distinct support height at a cell; this preserves bridges and
  // indoor floors that overlap in X/Z. Route edges still require physics clearance.
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    if (++buildWork % 256 === 0) yield;
    const { x, z } = xy(ix, iz);
    const tops = new Set();
    for (const p of candidates(platformBins, x, z, RADIUS)) {
      if (x >= p.minX - RADIUS && x <= p.maxX + RADIUS && z >= p.minZ - RADIUS && z <= p.maxZ + RADIUS) tops.add(p.top);
    }
    for (const y of tops) {
      if (localBlockedAt(x, z, RADIUS, y)) continue;
      // Ground must exist at the node height; checking with feet just above the
      // surface avoids higher overlapping floors being selected accidentally.
      if (localGroundAt(x, z, RADIUS, y + 0.02) < y - 0.02) continue;
      const key = nodeKey(ix, iz, y);
      const node = { key, ix, iz, x, y, z, edges: [] };
      nodes.set(key, node);
      const ck = cellKey(ix, iz);
      if (!buckets.has(ck)) buckets.set(ck, []);
      buckets.get(ck).push(node);
    }
  }

  const segmentWalkable = (a, b) => {
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(distance / 0.2));
    let previousY = a.y;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const expected = a.y + (b.y - a.y) * t;
      // groundAt accepts surfaces up to STEP_UP above its feet argument, so
      // offset down to prevent accidentally snapping onto an overlapping floor.
      const y = localGroundAt(x, z, RADIUS, expected - STEP_UP - 0.06);
      if (!Number.isFinite(y) || y - previousY > MAX_NAV_STEP_UP || previousY - y > MAX_NAV_STEP_DOWN) return false;
      if (localBlockedAt(x, z, RADIUS, previousY)) return false;
      previousY = y;
    }
    return Math.abs(previousY - b.y) <= MAX_NAV_STEP_UP;
  };

  for (const node of nodes.values()) {
    if (++buildWork % 256 === 0) yield;
    for (const [dx, dz] of DIRECTIONS) {
      const list = buckets.get(cellKey(node.ix + dx, node.iz + dz));
      if (!list) continue;
      for (const other of list) {
        if (other.y - node.y > MAX_NAV_STEP_UP || node.y - other.y > MAX_NAV_STEP_DOWN) continue;
        if (dx && dz && !buckets.has(cellKey(node.ix + dx, node.iz))) continue;
        if (!segmentWalkable(node, other)) continue;
        const length = Math.hypot(other.x - node.x, other.z - node.z);
        node.edges.push({ node: other, cost: length + Math.abs(other.y - node.y) * 1.4 });
      }
    }
  }

  function nearest(position, maxDistance = 3) {
    let best = null;
    let score = Infinity;
    const ix0 = Math.round((position.x - x0) / CELL);
    const iz0 = Math.round((position.z - z0) / CELL);
    const radius = Math.ceil(maxDistance / CELL);
    for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
      for (const node of buckets.get(cellKey(ix0 + dx, iz0 + dz)) || []) {
        const horizontal = Math.hypot(node.x - position.x, node.z - position.z);
        const vertical = Number.isFinite(position.y) ? Math.abs(node.y - position.y) : 0;
        if (horizontal > maxDistance || vertical > 2.2) continue;
        const candidate = horizontal + vertical * 1.5;
        if (candidate < score) { score = candidate; best = node; }
      }
    }
    return best;
  }

  function nearestReachable(position, maxDistance = 3) {
    const choices = [];
    let score = Infinity;
    const ix0 = Math.round((position.x - x0) / CELL);
    const iz0 = Math.round((position.z - z0) / CELL);
    const radius = Math.ceil(maxDistance / CELL);
    for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
      for (const node of buckets.get(cellKey(ix0 + dx, iz0 + dz)) || []) {
        const horizontal = Math.hypot(node.x - position.x, node.z - position.z);
        const vertical = Number.isFinite(position.y) ? Math.abs(node.y - position.y) : 0;
        if (horizontal > maxDistance || vertical > 2.2) continue;
        const candidate = horizontal + vertical * 1.5;
        if (candidate > score) continue;
        if (!segmentWalkable(position, node)) continue;
        choices.push({ node, score: candidate });
        score = candidate;
      }
    }
    choices.sort((a, b) => a.score - b.score);
    return choices[0]?.node || null;
  }

  function groundPosition(position) {
    const node = nearest(position, 4);
    return node ? { x: node.x, y: node.y, z: node.z } : null;
  }

  function canWalk(start, goal) {
    if (!start || !goal) return false;
    const a = { x: start.x, y: start.y, z: start.z };
    const b = { x: goal.x, y: goal.y, z: goal.z };
    if (b.y - a.y > MAX_NAV_STEP_UP || a.y - b.y > MAX_NAV_STEP_DOWN) return false;
    return segmentWalkable(a, b);
  }

  function findPath(start, goal, options = {}) {
    const maxDistance = options.snapDistance ?? 4;
    const begin = nearestReachable(start, maxDistance);
    const end = nearest(goal, maxDistance);
    if (!begin || !end) return [];
    const cacheKey = `${begin.key}>${end.key}`;
    const attachReachableEntrance = (path) => {
      const result = path.map((point) => ({ ...point }));
      if (result.length && !canWalk(start, result[0])) {
        result.unshift({ x: begin.x, y: begin.y, z: begin.z });
      }
      return result;
    };
    if (pathCache.has(cacheKey)) {
      const cached = pathCache.get(cacheKey);
      pathCache.delete(cacheKey); pathCache.set(cacheKey, cached);
      return attachReachableEntrance(cached);
    }
    const storePath = (path) => {
      pathCache.set(cacheKey, path);
      if (pathCache.size > MAX_CACHE_ENTRIES) pathCache.delete(pathCache.keys().next().value);
    };
    if (begin === end) {
      const point = [{ x: end.x, y: end.y, z: end.z }]; storePath(point);
      return attachReachableEntrance(point);
    }
    const open = [];
    const push = (entry) => {
      let i = open.length; open.push(entry);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (open[parent].f <= entry.f) break;
        open[i] = open[parent]; i = parent;
      }
      open[i] = entry;
    };
    const pop = () => {
      const first = open[0]; const last = open.pop();
      if (open.length) {
        let i = 0;
        while (true) {
          const left = i * 2 + 1; const right = left + 1;
          if (left >= open.length) break;
          const child = right < open.length && open[right].f < open[left].f ? right : left;
          if (open[child].f >= last.f) break;
          open[i] = open[child]; i = child;
        }
        open[i] = last;
      }
      return first;
    };
    const heuristic = (node) => Math.hypot(end.x - node.x, end.z - node.z);
    push({ node: begin, g: 0, f: heuristic(begin) });
    const came = new Map();
    const cost = new Map([[begin.key, 0]]);
    const closed = new Set();
    while (open.length) {
      const currentEntry = pop();
      const current = currentEntry.node;
      if (currentEntry.g !== cost.get(current.key)) continue;
      if (current === end) break;
      closed.add(current.key);
      for (const edge of current.edges) {
        const next = edge.node;
        if (closed.has(next.key)) continue;
        const trial = cost.get(current.key) + edge.cost;
        if (trial >= (cost.get(next.key) ?? Infinity)) continue;
        came.set(next.key, current.key);
        cost.set(next.key, trial);
        push({ node: next, g: trial, f: trial + heuristic(next) });
      }
    }
    if (!came.has(end.key)) { storePath([]); return []; }
    const chain = [end];
    while (chain.at(-1) !== begin) {
      const previous = nodes.get(came.get(chain.at(-1).key));
      if (!previous) { storePath([]); return []; }
      chain.push(previous);
    }
    chain.reverse();
    // Greedy string pulling reduces steering churn while keeping each collision
    // check local. Long sightlines add little value for a moving bot.
    const result = [];
    let anchor = 0;
    while (anchor < chain.length - 1) {
      let maxNext = anchor + 1;
      while (maxNext + 1 < chain.length
        && Math.hypot(chain[maxNext + 1].x - chain[anchor].x, chain[maxNext + 1].z - chain[anchor].z) <= MAX_SMOOTH_DISTANCE) maxNext++;
      let next = maxNext;
      while (next > anchor + 1 && !canWalk(chain[anchor], chain[next])) next--;
      result.push({ x: chain[next].x, y: chain[next].y, z: chain[next].z });
      anchor = next;
    }
    storePath(result);
    return attachReachableEntrance(result);
  }

  function pathCost(start, goal) {
    const path = findPath(start, goal);
    if (!path.length) return Infinity;
    let total = 0;
    let previous = start;
    for (const point of path) {
      total += Math.hypot(point.x - previous.x, point.z - previous.z) + Math.abs(point.y - previous.y) * 1.4;
      previous = point;
    }
    return total;
  }

  return { findPath, canWalk, pathCost, groundPosition };
}

// Keep the existing eager API for callers that need an immediate graph.
export function createDust2Navigation(world) {
  const build = buildDust2Navigation(world);
  let step = build.next();
  while (!step.done) step = build.next();
  return step.value;
}

// Async counterpart for browser startup. The graph is built in bounded batches
// and yields to the event loop so the loading screen can paint and respond.
export async function createDust2NavigationAsync(world, { batchSize = 4, yieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0)) } = {}) {
  if (!Number.isInteger(batchSize) || batchSize < 1) throw new RangeError('batchSize must be a positive integer');
  const build = buildDust2Navigation(world);
  let step;
  do {
    for (let i = 0; i < batchSize; i++) {
      step = build.next();
      if (step.done) return step.value;
    }
    await yieldToMain();
  } while (true);
}
