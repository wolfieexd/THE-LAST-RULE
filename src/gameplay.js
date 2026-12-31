// Authoritative simulation durations. All clients receive the same tick deadlines.
export const gameplay = Object.freeze({
  // The match clock starts at zero after the three-second entry countdown.
  matchSeconds: 146,
  overtimeSeconds: 8,
  recheckSeconds: 7,
  recoverySeconds: 7,
  warningSeconds: 3,
})
export const protectedPhase = (g) => g.phase === 'RECOVERY' || g.phase === 'WARNING'
