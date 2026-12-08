// Pure ray/body helpers are kept separate so their edge cases can be tested in Node.
export function bodyHitDistance(origin, direction, feet, maxDistance, radius = 0.34) {
  const vx = origin.x - feet.x;
  const vz = origin.z - feet.z;
  const a = direction.x * direction.x + direction.z * direction.z;
  if (a < 1e-8) return null;
  const b = 2 * (vx * direction.x + vz * direction.z);
  const c = vx * vx + vz * vz - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  for (const t of [(-b - root) / (2 * a), (-b + root) / (2 * a)]) {
    const y = origin.y + direction.y * t - feet.y;
    if (t > 0.05 && t <= maxDistance && y >= 0.18 && y <= 1.83) return t;
  }
  return null;
}

export function closestBodyHit(origin, direction, actors, maxDistance, excludedId) {
  let best = null;
  for (const actor of actors) {
    if (!actor.alive || actor.id === excludedId) continue;
    const distance = bodyHitDistance(origin, direction, actor.position, best?.distance ?? maxDistance);
    if (distance !== null) best = { actor, distance };
  }
  return best;
}
