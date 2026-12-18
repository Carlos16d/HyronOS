import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getControllerMapColumns,
  matchesSearchQuery,
  resolveIndexAfterRemoval,
  resolveTwoLevelBack,
  resolveTwoLevelEnter,
  stepArrayValue,
  stepClampedValue,
  stepIndex,
  toggleGroupMember,
} from './menuNav.ts';

test('stepArrayValue steps forward and backward cleanly', () => {
  const scales = ['1.0x (Nativa)', '1.25x', '1.5x', '2.0x'] as const;
  assert.equal(stepArrayValue(scales, '1.0x (Nativa)', 1), '1.25x');
  assert.equal(stepArrayValue(scales, '1.0x (Nativa)', -1), '2.0x');
  assert.equal(stepArrayValue(scales, '1.5x', -1), '1.25x');
});

test('stepClampedValue respects min and max bounds', () => {
  assert.equal(stepClampedValue(10, -15, 0, 40), 0);
  assert.equal(stepClampedValue(35, 10, 0, 40), 40);
  assert.equal(stepClampedValue(15, 5, 0, 40), 20);
});

test('two-level Switch 2 navigation enters content and backs out to sidebar before closing', () => {
  assert.deepEqual(resolveTwoLevelEnter('sidebar'), {
    pane: 'content',
    shouldClose: false,
    changed: true,
  });
  assert.deepEqual(resolveTwoLevelBack('content'), {
    pane: 'sidebar',
    shouldClose: false,
    changed: true,
  });
  assert.deepEqual(resolveTwoLevelBack('sidebar'), {
    pane: 'sidebar',
    shouldClose: true,
    changed: true,
  });
});

test('stepIndex wraps and clamps properly', () => {
  assert.equal(stepIndex(0, -1, 5, true), 4);
  assert.equal(stepIndex(4, 1, 5, true), 0);
  assert.equal(stepIndex(0, -1, 5, false), 0);
  assert.equal(stepIndex(4, 1, 5, false), 4);
});

test('getControllerMapColumns separates Pro Controle 2, Joy-Con 2 (E), and Joy-Con 2 (D) cleanly', () => {
  const pro = getControllerMapColumns('Pro Controle 2');
  const proAll = [...pro.leftBtns, ...pro.rightBtns];
  assert.ok(!proAll.includes('SL (E)') && !proAll.includes('SR (E)'));
  assert.ok(!proAll.includes('SL (D)') && !proAll.includes('SR (D)'));
  assert.ok(proAll.includes('GL') && proAll.includes('GR') && proAll.includes('C'));

  const jcL = getControllerMapColumns('Joy-Con 2 (E)');
  const jcLAll = [...jcL.leftBtns, ...jcL.rightBtns];
  assert.ok(jcLAll.includes('SL (E)') && jcLAll.includes('SR (E)') && jcLAll.includes('Captura'));
  assert.ok(!jcLAll.includes('ZR') && !jcLAll.includes('A'));

  const jcR = getControllerMapColumns('Joy-Con 2 (D)');
  const jcRAll = [...jcR.leftBtns, ...jcR.rightBtns];
  assert.ok(jcRAll.includes('SL (D)') && jcRAll.includes('SR (D)') && jcRAll.includes('C'));
  assert.ok(!jcRAll.includes('ZL') && !jcRAll.includes('L3'));
});

test('toggleGroupMember adds and removes game IDs cleanly', () => {
  const added = toggleGroupMember(['g1'], 'g2');
  assert.deepEqual(added, ['g1', 'g2']);
  const removed = toggleGroupMember(added, 'g1');
  assert.deepEqual(removed, ['g2']);
});

test('resolveIndexAfterRemoval clamps and clears on empty list', () => {
  assert.equal(resolveIndexAfterRemoval(0, 0), null);
  assert.equal(resolveIndexAfterRemoval(2, 2), 1);
  assert.equal(resolveIndexAfterRemoval(1, 3), 1);
});

test('matchesSearchQuery matches case-insensitively with whitespace trim', () => {
  assert.equal(matchesSearchQuery('Horizon Kart World', '  kart '), true);
  assert.equal(matchesSearchQuery('Skyward Kingdom', 'metroid'), false);
  assert.equal(matchesSearchQuery('Anything', '   '), true);
});


