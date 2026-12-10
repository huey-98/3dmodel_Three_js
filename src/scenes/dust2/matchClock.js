/** Movement, bot ticks, and round/plant/defuse clocks share this cap (seconds). */
export const MATCH_DT_CAP = 0.05;
/** A freeze longer than this still cancels the current plant/defuse hold. */
export const MATCH_HOLD_INTERRUPT = 0.5;

/**
 * Seconds to advance the round / plant / defuse clocks this frame.
 * `dt` is the movement step. Raw `frameTime` is ignored so a hitch of up to
 * 0.5 s cannot jump the bomb timer while walking only moved 0.05 s.
 */
export function matchClockDelta(dt, _frameTime) {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  return Math.min(dt, MATCH_DT_CAP);
}

export function matchHoldInterrupted(frameTime) {
  return !(frameTime <= MATCH_HOLD_INTERRUPT);
}
