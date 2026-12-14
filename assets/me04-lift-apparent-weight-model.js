(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.ME04LiftModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const G = 9.81;
  const MAX_SPEED = 6;
  const targets = { up: MAX_SPEED, down: -MAX_SPEED, brake: 0 };

  // Up is positive. R is the force of the scale on the passenger.
  function evaluateInstant({ mass = 60, acc = 0, velocity = 0 }) {
    const weight = mass * G;
    const normal = Math.max(0, mass * (G + acc));
    const status = normal === 0 ? 'weightless'
      : acc > 0 ? 'heavier' : acc < 0 ? 'lighter' : 'normal';
    return {
      mass, velocity, acc: Math.max(-G, acc), normal, weight,
      netForce: normal - weight, apparentMass: normal / G, status
    };
  }

  // Each command starts a new constant-acceleration segment at the current
  // position and velocity. Changing direction never jumps the velocity.
  function command(state, mode, strength = state.strength) {
    const { t, y, velocity, mass } = state;
    const target = targets[mode];
    const acc = mode === 'freeFall' ? -G
      : mode === 'hold' ? 0 : Math.sign(target - velocity) * strength;
    const until = acc && mode !== 'freeFall' ? t + (target - velocity) / acc : Infinity;
    return { t, y, velocity, mass, strength, mode: acc ? mode : 'hold', acc, until };
  }

  function initial(mass = 60, strength = 2) {
    return command({ t: 0, y: 0, velocity: 0, mass, strength }, 'hold');
  }

  // Resolve a stop or the drive speed limit at the exact instant it occurs,
  // even if a frame spans the event. Free fall has no motor speed limit.
  function advance(start, dt) {
    const t = start.t + Math.max(0, dt);
    const elapsed = Math.min(t, start.until) - start.t;
    const y = start.y + (start.velocity + 0.5 * start.acc * elapsed) * elapsed;
    if (t >= start.until) {
      const velocity = targets[start.mode];
      return command({ ...start, t, y: y + velocity * (t - start.until), velocity }, 'hold');
    }
    const v = start.velocity + start.acc * elapsed;
    return { ...start, t, y, velocity: Math.abs(v) < 1e-10 ? 0 : v };
  }

  return { G, MAX_SPEED, initial, command, advance, evaluateInstant };
});
