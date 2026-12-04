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

test('Friction model: static equilibrium, threshold breakaway, kinetic plateau & zero-snap braking', () => {
  const m = 4;
  const muS = 0.5;
  const muK = 0.3;
  const normal = m * Friction.G;
  const fsMax = muS * normal;
  const fk = muK * normal;

  // Static pull below fsMax
  const s1 = Friction.evaluateBlock({ mass: m, muS, muK, appliedForce: 10, velocity: 0 });
  closeTo(s1.friction, -10);
  closeTo(s1.netForce, 0);
  closeTo(s1.acc, 0);
  assert.equal(s1.regime, 'static');

  // Exactly at threshold fsMax: still static threshold
  const s2 = Friction.evaluateBlock({ mass: m, muS, muK, appliedForce: fsMax, velocity: 0 });
  closeTo(s2.friction, -fsMax);
  closeTo(s2.acc, 0);
  assert.equal(s2.regime, 'threshold');

  // Breakaway above fsMax drops to fk
  const fOver = fsMax + 2;
  const s3 = Friction.evaluateBlock({ mass: m, muS, muK, appliedForce: fOver, velocity: 0 });
  closeTo(s3.friction, -fk);
  closeTo(s3.netForce, fOver - fk);
  closeTo(s3.acc, (fOver - fk) / m);
  assert.equal(s3.regime, 'sliding');

  // Braking snap: moving right at small v with F=0 stops cleanly at v=0 without reversing
  const braked = Friction.stepBlock({ x: 1.0, v: 0.02 }, { mass: m, muS, muK, appliedForce: 0 }, 0.016);
  assert.equal(braked.v, 0);
  assert.equal(braked.friction, 0);
  assert.equal(braked.regime, 'rest');
});

test('Friction model: box on accelerating tray (forward friction & slip threshold)', () => {
  const muS = 0.4;
  const muK = 0.25;
  const boxMass = 2;

  // Below threshold: static friction accelerates box forward with tray
  const noSlip = Friction.evaluateTray({ boxMass, muS, muK, trayAcc: 3.0 });
  assert.equal(noSlip.slipping, false);
  closeTo(noSlip.boxAcc, 3.0);
  closeTo(noSlip.friction, 6.0);

  // Above muS * g: box slips backward relative to tray, accelerating forward at muK * g
  const slip = Friction.evaluateTray({ boxMass, muS, muK, trayAcc: 5.0 });
  assert.equal(slip.slipping, true);
  closeTo(slip.boxAcc, muK * Friction.G);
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

test('Lift model: identical R for accel up & decel down, R=0 in free fall & continuous round trip', () => {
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

  // Continuous journey check: starts at y=0, peaks at 36m at t=11s, returns to y=0 at t=22s
  const start = Lift.sampleJourney(0, mass);
  const top = Lift.sampleJourney(11, mass);
  const end = Lift.sampleJourney(22, mass);
  closeTo(start.y, 0);
  closeTo(top.y, 36);
  closeTo(top.velocity, 0);
  closeTo(end.y, 0);
  closeTo(end.velocity, 0);
});
