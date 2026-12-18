export interface CursorTextState {
  text: string;
  cursor: number;
}

export function clampCursor(text: string, cursor: number): number {
  return Math.max(0, Math.min(text.length, cursor));
}

export function moveCursor(text: string, cursor: number, delta: number): number {
  return clampCursor(text, clampCursor(text, cursor) + delta);
}

export function insertAtCursor(
  text: string,
  cursor: number,
  insertion: string,
  maxLength = 32,
): CursorTextState {
  const pos = clampCursor(text, cursor);
  const available = Math.max(0, maxLength - text.length);
  if (available <= 0 || !insertion) {
    return { text, cursor: pos };
  }
  const chunk = insertion.slice(0, available);
  const nextText = text.slice(0, pos) + chunk + text.slice(pos);
  return {
    text: nextText,
    cursor: pos + chunk.length,
  };
}

export function backspaceAtCursor(text: string, cursor: number): CursorTextState {
  const pos = clampCursor(text, cursor);
  if (pos <= 0) {
    return { text, cursor: 0 };
  }
  const nextText = text.slice(0, pos - 1) + text.slice(pos);
  return {
    text: nextText,
    cursor: pos - 1,
  };
}
