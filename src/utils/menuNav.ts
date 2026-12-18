export type MenuPane = 'sidebar' | 'content';

export function stepIndex(current: number, delta: number, length: number, wrap = true): number {
  if (length <= 0) return 0;
  if (wrap) {
    return (current + delta + length) % length;
  }
  return Math.max(0, Math.min(length - 1, current + delta));
}

export function stepArrayValue<T>(list: readonly T[], current: T, delta: 1 | -1): T {
  if (list.length === 0) return current;
  const idx = list.indexOf(current);
  const start = idx >= 0 ? idx : 0;
  const next = (start + delta + list.length) % list.length;
  return list[next];
}

export function stepClampedValue(
  current: number,
  delta: number,
  min: number,
  max: number,
): number {
  return Math.max(min, Math.min(max, current + delta));
}

export interface TwoLevelPaneResult {
  pane: MenuPane;
  shouldClose: boolean;
  changed: boolean;
}

/**
 * Computes Switch 2 two-level menu transitions (Sidebar <-> Content -> Close).
 */
export function resolveTwoLevelBack(pane: MenuPane): TwoLevelPaneResult {
  if (pane === 'content') {
    return { pane: 'sidebar', shouldClose: false, changed: true };
  }
  return { pane: 'sidebar', shouldClose: true, changed: true };
}

export function resolveTwoLevelEnter(pane: MenuPane): TwoLevelPaneResult {
  if (pane === 'sidebar') {
    return { pane: 'content', shouldClose: false, changed: true };
  }
  return { pane: 'content', shouldClose: false, changed: false };
}

export type ControllerProfileMode = 'Pro Controle 2' | 'Joy-Con 2 (E)' | 'Joy-Con 2 (D)';

export function getControllerMapColumns(profileType: ControllerProfileMode): {
  leftBtns: string[];
  rightBtns: string[];
} {
  if (profileType === 'Joy-Con 2 (E)') {
    return {
      leftBtns: ['ZL', 'L', '-', 'L3', '▲', '▼', '◀', '▶'],
      rightBtns: ['SL (E)', 'SR (E)', 'Captura', 'GL'],
    };
  }
  if (profileType === 'Joy-Con 2 (D)') {
    return {
      leftBtns: ['SL (D)', 'SR (D)', '+', 'C', 'GR'],
      rightBtns: ['ZR', 'R', 'X', 'Y', 'A', 'B', 'R3', 'HOME'],
    };
  }
  return {
    leftBtns: ['ZL', 'L', '-', 'L3', '▲', '▼', '◀', '▶', 'Captura', 'GL'],
    rightBtns: ['ZR', 'R', '+', 'HOME', 'X', 'Y', 'A', 'B', 'R3', 'C', 'GR'],
  };
}

export function toggleGroupMember(gameIds: readonly string[], gameId: string): string[] {
  if (gameIds.includes(gameId)) {
    return gameIds.filter((id) => id !== gameId);
  }
  return [...gameIds, gameId];
}

export function resolveIndexAfterRemoval(currentIdx: number, nextLength: number): number | null {
  if (nextLength <= 0) return null;
  if (currentIdx < 0) return 0;
  return Math.min(nextLength - 1, currentIdx);
}

export function matchesSearchQuery(text: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return text.toLowerCase().includes(q);
}


