// Pure ray/body helpers are kept separate so their edge cases can be tested in Node.
export function bodyHitDistance(origin, direction, feet, maxDistance, radius = 0.34) {
  const vx = origin.x - feet.x;
  const vz = origin.z - feet.z;
  const a = direction.x * direction.x + direction.z * direction.z;
  const minY = feet.y + 0.18;
  const maxY = feet.y + 1.83;
  const dirLengthSq = direction.x ** 2 + direction.y ** 2 + direction.z ** 2;
  if (dirLengthSq < 1e-16 || !(maxDistance > 0.05) || !(radius > 0)) return null;
  let nearest = Infinity;
  const consider = (t, y, x, z) => {
    if (t > 0.05 && t <= maxDistance && y >= minY - 1e-10 && y <= maxY + 1e-10
        && x * x + z * z <= radius * radius + 1e-10 && t < nearest) nearest = t;
  };
  if (a > 1e-16) {
    const b = 2 * (vx * direction.x + vz * direction.z);
    const c = vx * vx + vz * vz - radius * radius;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const root = Math.sqrt(disc);
      for (const t of [(-b - root) / (2 * a), (-b + root) / (2 * a)]) {
        const y = origin.y + direction.y * t;
        consider(t, y, origin.x + direction.x * t - feet.x, origin.z + direction.z * t - feet.z);
      }
    }
  }
  if (Math.abs(direction.y) > 1e-16) {
    for (const y of [minY, maxY]) {
      const t = (y - origin.y) / direction.y;
      const x = origin.x + direction.x * t - feet.x;
      const z = origin.z + direction.z * t - feet.z;
      consider(t, y, x, z);
    }
  }
  return Number.isFinite(nearest) ? nearest : null;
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
