import test from 'node:test';
import assert from 'node:assert/strict';
import { backspaceAtCursor, insertAtCursor, moveCursor } from './keyboardMath';

test('moveCursor steps backward and forward cleanly within text bounds', () => {
  assert.equal(moveCursor('CARLOS', 6, -1), 5);
  assert.equal(moveCursor('CARLOS', 0, -1), 0);
  assert.equal(moveCursor('CARLOS', 3, 1), 4);
  assert.equal(moveCursor('CARLOS', 6, 1), 6);
});

test('insertAtCursor inserts characters in the middle of text and advances cursor', () => {
  const res = insertAtCursor('Hlo', 1, 'el', 32);
  assert.deepEqual(res, { text: 'Hello', cursor: 3 });

  const capped = insertAtCursor('abcd', 2, 'xyz', 5);
  assert.deepEqual(capped, { text: 'abxcd', cursor: 3 });
});

test('backspaceAtCursor deletes only the character immediately before cursor', () => {
  const res = backspaceAtCursor('CARLOS', 3);
  assert.deepEqual(res, { text: 'CALOS', cursor: 2 });

  const atStart = backspaceAtCursor('ABC', 0);
  assert.deepEqual(atStart, { text: 'ABC', cursor: 0 });
});
