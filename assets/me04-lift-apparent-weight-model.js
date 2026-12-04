(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.ME04LiftModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const G = 9.81;

  function fixZero(n) {
    return Math.abs(n) < 1e-12 ? 0 : n;
  }

  function evaluateInstant({ mass = 60, acc = 0, velocity = 0 }) {
    const m = Math.max(20, Number(mass));
    const a = Number(acc);
    const v = Number(velocity);

    const weight = m * G;
    const rawNormal = m * (G + a);
    const normal = Math.max(0, rawNormal);
    const apparentMass = normal / G;
    const passengerAcc = a < -G ? -G : a;
    const netForce = normal - weight;

    let status = 'normal';
    if (normal <= 0.05) {
      status = 'weightless';
    } else if (normal > weight + 0.05) {
      status = 'heavier';
    } else if (normal < weight - 0.05) {
      status = 'lighter';
    }

    return {
      mass: m,
      acc: fixZero(passengerAcc),
      liftAcc: fixZero(a),
      velocity: fixZero(v),
      weight: fixZero(weight),
      normal: fixZero(normal),
      netForce: fixZero(netForce),
      apparentMass: fixZero(apparentMass),
      status,
    };
  }

  const RAW_PHASES = [
    { id: 'rest_bottom', start: 0, end: 2, a: 0, midT: 1.0 },
    { id: 'accel_up', start: 2, end: 5, a: 2.0, midT: 3.5 },
    { id: 'uniform_up', start: 5, end: 8, a: 0, midT: 6.5 },
    { id: 'decel_up', start: 8, end: 11, a: -2.0, midT: 9.5 },
    { id: 'rest_top', start: 11, end: 13, a: 0, midT: 12.0 },
    { id: 'accel_down', start: 13, end: 16, a: -2.0, midT: 14.5 },
    { id: 'uniform_down', start: 16, end: 19, a: 0, midT: 17.5 },
    { id: 'decel_down', start: 19, end: 22, a: 2.0, midT: 20.5 },
  ];

  // Precompute continuous initial velocity and position for each phase.
  const JOURNEY_PHASES = [];
  let runV = 0;
  let runY = 0;
  for (const p of RAW_PHASES) {
    const dt = p.end - p.start;
    JOURNEY_PHASES.push({ ...p, v0: runV, y0: runY });
    runY += runV * dt + 0.5 * p.a * dt * dt;
    runV += p.a * dt;
  }

  const TOTAL_DURATION = 22;

  function sampleJourney(time, mass = 60) {
    const t = Math.max(0, Math.min(TOTAL_DURATION, Number(time ?? 0)));
    let phase = JOURNEY_PHASES[JOURNEY_PHASES.length - 1];
    for (const p of JOURNEY_PHASES) {
      if (t < p.end || p === JOURNEY_PHASES[JOURNEY_PHASES.length - 1]) {
        phase = p;
        break;
      }
    }
    const dt = t - phase.start;
    const v = phase.v0 + phase.a * dt;
    const y = phase.y0 + phase.v0 * dt + 0.5 * phase.a * dt * dt;
    const instant = evaluateInstant({ mass, acc: phase.a, velocity: v });
    return {
      ...instant,
      t,
      y: fixZero(y),
      phaseId: phase.id,
    };
  }

  function sampleFreeFall(dt, mass = 60, yStart = 36) {
    const elapsed = Math.max(0, Number(dt ?? 0));
    const maxTime = Math.sqrt((2 * Math.max(1, yStart)) / G);
    const tClamped = Math.min(elapsed, maxTime);
    const v = -G * tClamped;
    const y = Math.max(0, yStart - 0.5 * G * tClamped * tClamped);
    const instant = evaluateInstant({ mass, acc: -G, velocity: v });
    return {
      ...instant,
      t: tClamped,
      y: fixZero(y),
      phaseId: 'free_fall',
      landed: elapsed >= maxTime,
    };
  }

  return {
    G,
    TOTAL_DURATION,
    JOURNEY_PHASES,
    evaluateInstant,
    sampleJourney,
    sampleFreeFall,
  };
});
