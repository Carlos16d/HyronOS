import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDirectionalPitchMultiplier, computeSpatialPan } from './audioMath';

test('computeSpatialPan maps item index smoothly across stereo field', () => {
  assert.equal(computeSpatialPan(0, 1), 0);
  assert.equal(computeSpatialPan(0, 5), -0.62);
  assert.equal(computeSpatialPan(2, 5), 0);
  assert.equal(computeSpatialPan(4, 5), 0.62);
});

test('computeDirectionalPitchMultiplier subtly distinguishes left and right scroll', () => {
  const rightPitch = computeDirectionalPitchMultiplier('right', 2, 8);
  const leftPitch = computeDirectionalPitchMultiplier('left', 2, 8);
  assert.ok(rightPitch > 1);
  assert.ok(leftPitch < 1);
});
