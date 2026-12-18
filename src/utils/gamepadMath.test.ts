import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRadialDeadzone,
  extractCardinalsFromStick,
  isTriggerPressed,
} from './gamepadMath.ts';

test('applyRadialDeadzone suppresses jitter inside deadzone and rescales smoothly', () => {
  const inside = applyRadialDeadzone(0.08, -0.05, 15);
  assert.equal(inside.x, 0);
  assert.equal(inside.y, 0);
  assert.equal(inside.magnitude, 0);

  const fullRight = applyRadialDeadzone(1, 0, 20);
  assert.ok(Math.abs(fullRight.x - 1) < 1e-6);
  assert.equal(fullRight.y, 0);
  assert.ok(Math.abs(fullRight.magnitude - 1) < 1e-6);

  const midRight = applyRadialDeadzone(0.6, 0, 20);
  assert.ok(Math.abs(midRight.x - 0.5) < 1e-6);
});

test('extractCardinalsFromStick prefers primary axis and ignores slight tilt', () => {
  const slightTiltDown = extractCardinalsFromStick(0.18, 0.72, 10);
  assert.deepEqual(slightTiltDown, { up: false, down: true, left: false, right: false });

  const slightTiltRight = extractCardinalsFromStick(0.76, -0.22, 10);
  assert.deepEqual(slightTiltRight, { up: false, down: false, left: false, right: true });

  const idle = extractCardinalsFromStick(0.12, -0.1, 15);
  assert.deepEqual(idle, { up: false, down: false, left: false, right: false });
});

test('isTriggerPressed respects trigger deadzone threshold', () => {
  assert.equal(isTriggerPressed(true, 0.12, 20), false);
  assert.equal(isTriggerPressed(true, 0.35, 20), true);
  assert.equal(isTriggerPressed(true, undefined, 10), true);
  assert.equal(isTriggerPressed(false, undefined, 10), false);
});
