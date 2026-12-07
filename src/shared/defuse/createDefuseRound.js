const TIME_EPSILON = 1e-9;
const GROUND_EPSILON = 1e-6;

export function createDefuseRound({
  site,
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
  const { minX, maxX, minZ, maxZ } = site;
  let phase;
  let timeLeft;
  let side;
  let bomb;
  let interactionKind;
  let interactionSide;
  let interactionElapsed;
  let winner;
  let reason;
  let matchOver;
  let round;
  let alive;
  const score = { attack: 0, defense: 0 };

  function cancelInteraction() {
    interactionKind = null;
    interactionSide = null;
    interactionElapsed = 0;
  }

  function startRound() {
    phase = 'live';
    timeLeft = roundSeconds;
    side = initialSide;
    bomb = null;
    winner = null;
    reason = null;
    alive = combat ? { attack: true, defense: true } : null;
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

  function eliminate(target) {
    if (!combat || phase === 'ended') return false;
    if (target !== 'attack' && target !== 'defense') return false;
    if (!alive[target]) return false;
    alive[target] = false;
    if (phase === 'live') {
      finish(target === 'attack' ? 'defense' : 'attack', 'elimination');
    } else if (target === 'defense') {
      finish('attack', 'elimination');
    }
    // planted 阶段攻方淘汰不结算：保留信标与倒计时，存活守方仍可解除。
    return true;
  }

  function getState() {
    return {
      phase,
      timeLeft,
      score: { ...score },
      side,
      ...(combat ? { alive: { ...alive } } : {}),
      bomb: bomb && { ...bomb },
      interaction: interactionKind && {
        kind: interactionKind,
        progress: interactionElapsed / (interactionKind === 'plant' ? plantSeconds : defuseSeconds),
        ...(combat ? { side: interactionSide } : {}),
      },
      winner,
      reason,
      matchOver,
      round,
    };
  }

  function finish(winningSide, endReason) {
    phase = 'ended';
    winner = winningSide;
    reason = endReason;
    score[winner] += 1;
    matchOver = score[winner] >= winTarget;
    cancelInteraction();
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

  function eligibleKind(eligibleSide, holding, grounded, position) {
    if (!eligibleSide || !holding || !grounded || !position) return null;
    const { x, y, z } = position;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    if (Math.abs(y - groundY) > GROUND_EPSILON) return null;

    if (phase === 'live' && eligibleSide === 'attack' && x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
      return 'plant';
    }
    if (phase === 'planted' && eligibleSide === 'defense' && Math.hypot(x - bomb.x, z - bomb.z) <= defuseRadius) {
      return 'defuse';
    }
    return null;
  }

  function selectInteraction(holding, grounded, position, opponent) {
    if (!combat) {
      const kind = eligibleKind(side, holding, grounded, position);
      return { kind, side: kind ? side : null, position: kind ? position : null };
    }
    // 对抗模式每帧只有当前阶段唯一有资格的一方推进交互：live 为攻方，planted 为守方。
    const eligibleSide = phase === 'live'
      ? (alive.attack ? 'attack' : null)
      : phase === 'planted' ? (alive.defense ? 'defense' : null) : null;
    if (!eligibleSide) return { kind: null, side: null, position: null };
    const input = eligibleSide === side ? { holding, grounded, position } : opponent;
    if (!input) return { kind: null, side: null, position: null };
    const kind = eligibleKind(eligibleSide, input.holding, input.grounded, input.position);
    return { kind, side: kind ? eligibleSide : null, position: kind ? input.position : null };
  }

  function step(dt, { holding = false, grounded = false, position = null, opponent = null } = {}) {
    if (phase === 'ended' || !Number.isFinite(dt) || dt <= 0) return;

    const selection = selectInteraction(holding, grounded, position, opponent);
    if (selection.kind !== interactionKind || selection.side !== interactionSide) {
      cancelInteraction();
      interactionKind = selection.kind;
      interactionSide = selection.side;
    }

    if (selection.kind) {
      const duration = selection.kind === 'plant' ? plantSeconds : defuseSeconds;
      const actionLeft = duration - interactionElapsed;
      // 同时到达时由超时结算；先完成下包则将同帧剩余时间计入新倒计时。
      if (actionLeft < timeLeft - TIME_EPSILON && actionLeft <= dt + TIME_EPSILON) {
        if (selection.kind === 'plant') {
          phase = 'planted';
          timeLeft = bombSeconds;
          bomb = { x: selection.position.x, y: groundY, z: selection.position.z };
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
