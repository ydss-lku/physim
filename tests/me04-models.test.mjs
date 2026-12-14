import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Friction = require('../assets/me04-friction-model.js');
const ThirdLaw = require('../assets/me04-third-law-model.js');
const Connected = require('../assets/me04-connected-bodies-model.js');
const Lift = require('../assets/me04-lift-apparent-weight-model.js');

function closeTo(actual, expected, tol = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${actual} to be close to ${expected}`);
}

test('Friction model: HKDSE unified friction (rest balance, threshold, constant sliding f = f_max & zero-snap braking)', () => {
  const m = 4;
  const surface = 'wood';
  const normal = m * Friction.G;
  const fMax = Friction.SURFACES[surface].mu * normal;

  // Rest pull below fMax: friction balances applied force
  const s1 = Friction.evaluateBlock({ mass: m, surface, appliedForce: 10, velocity: 0 });
  closeTo(s1.fMax, fMax);
  closeTo(s1.fsMax, fMax);
  closeTo(s1.fk, fMax);
  closeTo(s1.friction, -10);
  closeTo(s1.netForce, 0);
  closeTo(s1.acc, 0);
  assert.equal(s1.regime, 'static');

  // Exactly at threshold fMax
  const s2 = Friction.evaluateBlock({ mass: m, surface, appliedForce: fMax, velocity: 0 });
  closeTo(s2.friction, -fMax);
  closeTo(s2.acc, 0);
  assert.equal(s2.regime, 'threshold');

  // Breakaway above fMax: sliding friction has the SAME magnitude as fMax (no drop)
  const fOver = fMax + 4;
  const s3 = Friction.evaluateBlock({ mass: m, surface, appliedForce: fOver, velocity: 0 });
  closeTo(s3.friction, -fMax);
  closeTo(s3.netForce, fOver - fMax);
  closeTo(s3.acc, (fOver - fMax) / m);
  assert.equal(s3.regime, 'sliding');

  // While moving, friction remains equal to fMax opposing velocity
  const s4 = Friction.evaluateBlock({ mass: m, surface, appliedForce: fOver + 10, velocity: 2.5 });
  closeTo(s4.friction, -fMax);
  closeTo(s4.netForce, fOver + 10 - fMax);
  assert.equal(s4.regime, 'sliding');

  // Friction curve has 3 points (ramp to fMax then flat plateau at fMax with no drop)
  const curve = Friction.frictionCurvePoints({ mass: m, surface, maxForce: 40 });
  assert.equal(curve.points.length, 3);
  closeTo(curve.points[1].f, fMax);
  closeTo(curve.points[2].f, fMax);

  // Braking snap: moving right at small v with F=0 stops cleanly at v=0 without reversing
  const braked = Friction.stepBlock({ x: 1.0, v: 0.02 }, { mass: m, surface, appliedForce: 0 }, 0.016);
  assert.equal(braked.v, 0);
  assert.equal(braked.friction, 0);
  assert.equal(braked.regime, 'rest');
});

test('Friction model: box on accelerating tray (forward friction & unified f_max slip plateau)', () => {
  const surface = 'wood';
  const boxMass = 2;
  const fMax = Friction.SURFACES[surface].mu * boxMass * Friction.G;
  const aMax = fMax / boxMass;

  // Below threshold: friction accelerates box forward with tray
  const noSlip = Friction.evaluateTray({ boxMass, surface, trayAcc: 2.5 });
  assert.equal(noSlip.slipping, false);
  closeTo(noSlip.boxAcc, 2.5);
  closeTo(noSlip.friction, 5.0);

  // Above aMax: box slips backward relative to tray while maximum friction fMax accelerates it at aMax
  const slip = Friction.evaluateTray({ boxMass, surface, trayAcc: 5.0 });
  assert.equal(slip.slipping, true);
  closeTo(slip.friction, fMax);
  closeTo(slip.boxAcc, aMax);
  assert.ok(slip.relAcc < 0);
});

test('Third Law model: scene classification & strict equal forces on unequal-mass push-off', () => {
  // Book on table: W_on_book and N_on_book are balanced on the SAME body, NOT action-reaction
  const balanced = ThirdLaw.classifyPair('book', 'W_on_book', 'N_on_book');
  assert.equal(balanced.relation, 'balanced');
  assert.equal(balanced.differentBodies, false);
  assert.equal(balanced.sameNature, false);

  // Book on table: N_on_book and N_on_table ARE action-reaction
  const normPair = ThirdLaw.classifyPair('book', 'N_on_book', 'N_on_table');
  assert.equal(normPair.relation, 'action-reaction');
  assert.equal(normPair.differentBodies, true);
  assert.equal(normPair.sameNature, true);

  // Book on table: W_on_book and W_on_earth ARE action-reaction
  const gravPair = ThirdLaw.classifyPair('book', 'W_on_book', 'W_on_earth');
  assert.equal(gravPair.relation, 'action-reaction');

  // Tug-of-war distractor: f_floor_A and f_floor_B act on different bodies & same nature, but different pairs!
  const distractor = ThirdLaw.classifyPair('tug', 'f_floor_A', 'f_floor_B');
  assert.equal(distractor.relation, 'neither');

  // Unequal-mass push-off: mA=80, mB=40 -> |F_on_A| === |F_on_B|, aB === 2 * |aA|
  const push = ThirdLaw.evaluatePushOff({ massA: 80, massB: 40, pushForce: 160, duration: 0.6, time: 0.3 });
  assert.equal(push.inContact, true);
  closeTo(Math.abs(push.forceOnA), Math.abs(push.forceOnB));
  closeTo(push.forceMag, 160);
  closeTo(push.aA, -2);
  closeTo(push.aB, 4);

  // Post-contact coasting: F=0, a=0, momentum conserved (mA*vA + mB*vB = 0)
  const coast = ThirdLaw.evaluatePushOff({ massA: 80, massB: 40, pushForce: 160, duration: 0.6, time: 1.5 });
  assert.equal(coast.inContact, false);
  assert.equal(coast.forceMag, 0);
  closeTo(80 * coast.vA + 40 * coast.vB, 0);
});

test('Connected Bodies model: flip-push contact invariance, string tension & pulley T < m2*g', () => {
  // Contact blocks pushed from left vs right: acceleration identical, internal N changes
  const leftPush = Connected.evaluateContact({ m1: 4, m2: 2, force: 30, muK: 0.2, pushSide: 'left' });
  const rightPush = Connected.evaluateContact({ m1: 4, m2: 2, force: 30, muK: 0.2, pushSide: 'right' });
  assert.equal(leftPush.moving, true);
  closeTo(leftPush.a, rightPush.a);
  closeTo(leftPush.internalForce, (2 / 6) * 30);
  closeTo(rightPush.internalForce, (4 / 6) * 30);

  // String-linked: tension accelerates trailing mass m1
  const str = Connected.evaluateString({ m1: 3, m2: 5, force: 24, muK: 0 });
  closeTo(str.a, 3);
  closeTo(str.tension, 9);

  // Table pulley: held -> T = m2*g, a = 0; released -> T < m2*g
  const held = Connected.evaluatePulley({ m1: 4, m2: 2, muK: 0, held: true, layout: 'table' });
  assert.equal(held.a, 0);
  closeTo(held.tension, 2 * Connected.G);

  const released = Connected.evaluatePulley({ m1: 4, m2: 2, muK: 0, held: false, layout: 'table' });
  assert.equal(released.moving, true);
  closeTo(released.a, (2 * Connected.G) / 6);
  assert.ok(released.tension < 2 * Connected.G);
  closeTo(released.tension, 2 * (Connected.G - released.a));

  // Atwood equal masses -> equilibrium, T = m*g
  const eqAtwood = Connected.evaluatePulley({ m1: 3, m2: 3, held: false, layout: 'atwood' });
  closeTo(eqAtwood.a, 0);
  closeTo(eqAtwood.tension, 3 * Connected.G);
});

test('Lift: identical R for accel up & decel down, R=0 in free fall', () => {
  const mass = 60;
  const accelUp = Lift.evaluateInstant({ mass, acc: 2.0, velocity: 3.0 });
  const decelDown = Lift.evaluateInstant({ mass, acc: 2.0, velocity: -3.0 });
  closeTo(accelUp.normal, decelDown.normal);
  closeTo(accelUp.normal, 60 * (9.81 + 2.0));
  assert.equal(accelUp.status, 'heavier');

  const decelUp = Lift.evaluateInstant({ mass, acc: -2.0, velocity: 3.0 });
  assert.equal(decelUp.status, 'lighter');
  assert.ok(decelUp.normal < decelUp.weight);

  const freeFall = Lift.evaluateInstant({ mass, acc: -Lift.G, velocity: -5.0 });
  closeTo(freeFall.normal, 0);
  assert.equal(freeFall.status, 'weightless');

  closeTo(freeFall.weight, 588.6);
});

test('Lift: start, coast at any speed and brake to rest in either direction', () => {
  const rest = Lift.advance(Lift.initial(), 25);
  closeTo(rest.y, 0);
  closeTo(rest.velocity, 0);
  for (const sign of [1, -1]) {
    const start = Lift.command(rest, sign > 0 ? 'up' : 'down');
    const moving = Lift.advance(start, 1.5);
    closeTo(moving.velocity, sign * 3);
    closeTo(moving.y, sign * 2.25);
    closeTo(Lift.evaluateInstant(moving).normal, 588.6 + sign * 120);
    const cruise = Lift.advance(Lift.command(moving, 'hold'), 4);
    closeTo(cruise.y, sign * 14.25);
    closeTo(Lift.evaluateInstant(cruise).normal, 588.6);
    const braking = Lift.command(cruise, 'brake');
    closeTo(Lift.evaluateInstant(braking).normal, 588.6 - sign * 120);
    closeTo(Lift.advance(braking, 1).velocity, sign);
    for (const dt of [1.5, 1.501, 45]) {
      const stopped = Lift.advance(braking, dt);
      closeTo(stopped.y, sign * 16.5);
      closeTo(stopped.velocity, 0);
      closeTo(stopped.acc, 0);
      closeTo(Lift.evaluateInstant(stopped).normal, 588.6);
    }
  }
});

test('Lift: reversing passes through v=0 with nonzero acceleration, then cruises', () => {
  const up = Lift.advance(Lift.command(Lift.initial(), 'up'), 4);
  closeTo(up.velocity, 6);
  closeTo(up.y, 15);
  closeTo(up.acc, 0);
  const reverse = Lift.command(up, 'down', 3);
  const turn = Lift.advance(reverse, 2);
  closeTo(turn.y, 21);
  closeTo(turn.velocity, 0);
  closeTo(turn.acc, -3);
  closeTo(Lift.evaluateInstant(turn).normal, 408.6);
  for (const fps of [1, 24, 60, 120]) {
    let state = reverse;
    for (let i = 0; i < fps * 5; i++) state = Lift.advance(state, 1 / fps);
    closeTo(state.velocity, -6);
    closeTo(state.y, 9);
    closeTo(state.acc, 0);
  }
});

test('Lift: free fall preserves the initial velocity, W is unchanged and R vanishes', () => {
  const up = Lift.advance(Lift.command(Lift.initial(100, 5), 'up'), 1);
  const release = Lift.command(up, 'freeFall');
  closeTo(release.velocity, 5);
  const fall = Lift.advance(release, 2);
  closeTo(fall.velocity, -14.62);
  closeTo(fall.y, -7.12);
  closeTo(Lift.evaluateInstant(fall).weight, 981);
  closeTo(Lift.evaluateInstant(fall).normal, 0);
});
