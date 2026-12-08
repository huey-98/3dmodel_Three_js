const TIME_EPSILON = 1e-9;
const GROUND_EPSILON = 1e-6;

export function createDefuseRound({
  site,
  sites = null,
  roster = null,
  groundY = 0,
  initialSide = 'attack',
  roundSeconds = 45,
  bombSeconds = 20,
  plantSeconds = 3,
  defuseSeconds = 5,
  defuseRadius = 1.65,
  winTarget = 3,
  combat = false,
}) {
  const siteMap = sites || { A: site };
  const siteIds = Object.keys(siteMap);
  const teamMode = Boolean(combat && roster);
  if (teamMode && (!roster.attack?.length || !roster.defense?.length)) {
    throw new TypeError('roster.attack and roster.defense must both contain actor ids');
  }
  const teamIds = teamMode ? {
    attack: new Set(roster.attack),
    defense: new Set(roster.defense),
  } : null;
  let phase;
  let timeLeft;
  let side;
  let bomb;
  let interactionKind;
  let interactionSide;
  let interactionActor;
  let interactionSite;
  let interactionElapsed;
  let winner;
  let reason;
  let matchOver;
  let round;
  let alive;
  const score = { attack: 0, defense: 0 };

  function cancelInteraction(actorId) {
    if (actorId !== undefined && interactionActor !== actorId) return false;
    interactionKind = null;
    interactionSide = null;
    interactionActor = null;
    interactionSite = null;
    interactionElapsed = 0;
    return true;
  }

  function resetAlive() {
    if (!combat) return null;
    return teamMode
      ? { attack: new Set(teamIds.attack), defense: new Set(teamIds.defense) }
      : { attack: true, defense: true };
  }

  function isAlive(target) {
    return teamMode ? alive[target].size > 0 : Boolean(alive?.[target]);
  }

  function startRound() {
    phase = 'live';
    timeLeft = roundSeconds;
    side = initialSide;
    bomb = null;
    winner = null;
    reason = null;
    alive = resetAlive();
    cancelInteraction();
  }

  function resetMatch(nextSide = 'attack') {
    initialSide = nextSide;
    score.attack = 0;
    score.defense = 0;
    matchOver = false;
    round = 1;
    startRound();
  }

  function nextRound() {
    if (phase !== 'ended' || matchOver) return false;
    round += 1;
    startRound();
    return true;
  }

  function takeDefense() {
    if (combat || phase !== 'planted' || side !== 'attack') return false;
    side = 'defense';
    cancelInteraction();
    return true;
  }

  function finish(winningSide, endReason) {
    if (phase === 'ended') return;
    phase = 'ended';
    winner = winningSide;
    reason = endReason;
    score[winner] += 1;
    matchOver = score[winner] >= winTarget;
    cancelInteraction();
  }

  function eliminate(target) {
    if (!combat || phase === 'ended') return false;
    if (teamMode) {
      const actorId = target;
      const targetSide = teamIds.attack.has(actorId)
        ? 'attack'
        : teamIds.defense.has(actorId) ? 'defense' : null;
      if (!targetSide || !alive[targetSide].has(actorId)) return false;
      alive[targetSide].delete(actorId);
      if (interactionActor === actorId) cancelInteraction(actorId);
      if (phase === 'live' && alive[targetSide].size === 0) {
        finish(targetSide === 'attack' ? 'defense' : 'attack', 'elimination');
      } else if (phase === 'planted' && targetSide === 'defense' && alive.defense.size === 0) {
        finish('attack', 'elimination');
      }
      return true;
    }
    if (target !== 'attack' && target !== 'defense') return false;
    if (!alive[target]) return false;
    alive[target] = false;
    if (phase === 'live') finish(target === 'attack' ? 'defense' : 'attack', 'elimination');
    else if (target === 'defense') finish('attack', 'elimination');
    return true;
  }

  function getState() {
    const interaction = interactionKind && {
      kind: interactionKind,
      progress: interactionElapsed / (interactionKind === 'plant' ? plantSeconds : defuseSeconds),
      ...(combat ? { side: interactionSide } : {}),
      ...(teamMode ? { actorId: interactionActor } : {}),
      ...(teamMode || sites ? { siteId: interactionSite } : {}),
    };
    return {
      phase,
      timeLeft,
      score: { ...score },
      side,
      ...(combat ? { alive: teamMode ? { attack: alive.attack.size > 0, defense: alive.defense.size > 0 } : { ...alive } } : {}),
      ...(teamMode ? { aliveCount: { attack: alive.attack.size, defense: alive.defense.size } } : {}),
      bomb: bomb && { ...bomb },
      interaction,
      winner,
      reason,
      matchOver,
      round,
    };
  }

  function elapse(dt) {
    if (dt < timeLeft - TIME_EPSILON) {
      timeLeft -= dt;
    } else {
      timeLeft = 0;
      if (phase === 'live') finish('defense', 'round-timeout');
      else finish('attack', 'detonated');
    }
  }

  function validPosition(position) {
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y) || !Number.isFinite(position.z)) return false;
    return Math.abs(position.y - groundY) <= GROUND_EPSILON;
  }

  function eligibleKind(targetSide, input) {
    if (!targetSide || !input?.holding || !input.grounded || !validPosition(input.position)) return null;
    if (phase === 'live' && targetSide === 'attack') {
      const { x, z } = input.position;
      const requestedId = input.siteId;
      const candidates = requestedId === undefined
        ? siteIds
        : siteIds.includes(requestedId) ? [requestedId] : [];
      const id = candidates.find((candidate) => {
        const bounds = siteMap[candidate];
        return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
      });
      if (id) return { kind: 'plant', siteId: id };
      return null;
    }
    if (phase === 'planted' && targetSide === 'defense' && Math.hypot(input.position.x - bomb.x, input.position.z - bomb.z) <= defuseRadius) {
      return { kind: 'defuse', siteId: bomb.siteId };
    }
    return null;
  }

  function selectTeam(actors) {
    const eligibleSide = phase === 'live' ? 'attack' : 'defense';
    if (!isAlive(eligibleSide)) return null;
    let first = null;
    for (const actor of actors ?? []) {
      if (!alive[eligibleSide].has(actor?.id)) continue;
      const selected = eligibleKind(eligibleSide, actor);
      if (!selected) continue;
      const candidate = { ...selected, side: eligibleSide, actorId: actor.id, position: actor.position };
      // 优先保留仍满足条件的操作人，再按输入顺序选择其他队员。
      if (actor.id === interactionActor) return candidate;
      first ??= candidate;
    }
    return first;
  }

  function step(dt, input = {}) {
    if (phase === 'ended' || !Number.isFinite(dt) || dt <= 0) return;
    let selection;
    if (teamMode) {
      selection = selectTeam(input.actors);
    } else if (!combat) {
      const selected = eligibleKind(side, input);
      selection = selected ? { ...selected, side, position: input.position, actorId: null } : null;
    } else {
      let eligibleSide = null;
      if (phase === 'live' && alive.attack) eligibleSide = 'attack';
      else if (phase === 'planted' && alive.defense) eligibleSide = 'defense';
      const actorInput = eligibleSide === side ? input : input.opponent;
      const selected = eligibleKind(eligibleSide, actorInput);
      selection = selected ? { ...selected, side: eligibleSide, position: actorInput.position, actorId: null } : null;
    }
    if (!selection || selection.kind !== interactionKind || selection.side !== interactionSide ||
        selection.actorId !== interactionActor || selection.siteId !== interactionSite) {
      cancelInteraction();
      if (selection) {
        interactionKind = selection.kind;
        interactionSide = selection.side;
        interactionActor = selection.actorId;
        interactionSite = selection.siteId;
      }
    }
    if (selection) {
      const duration = selection.kind === 'plant' ? plantSeconds : defuseSeconds;
      const actionLeft = duration - interactionElapsed;
      // 超时优先；提前完成放置时，把本帧余量计入信标时钟。
      if (actionLeft < timeLeft - TIME_EPSILON && actionLeft <= dt + TIME_EPSILON) {
        if (selection.kind === 'plant') {
          phase = 'planted';
          timeLeft = bombSeconds;
          bomb = {
            x: selection.position.x,
            y: groundY,
            z: selection.position.z,
            ...(teamMode || sites ? { siteId: selection.siteId } : {}),
          };
          cancelInteraction();
          elapse(Math.max(0, dt - actionLeft));
        } else {
          timeLeft -= actionLeft;
          finish('defense', 'defused');
        }
        return;
      }
      interactionElapsed += dt;
    }
    elapse(dt);
  }

  resetMatch(initialSide);
  return { getState, step, cancelInteraction, takeDefense, eliminate, nextRound, resetMatch };
}
