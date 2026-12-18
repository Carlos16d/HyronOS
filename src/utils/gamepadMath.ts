export interface StickVector {
  x: number;
  y: number;
  magnitude: number;
  rawMagnitude: number;
}

export interface CardinalState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

/**
 * Applies a circular radial deadzone to a 2D analog stick input and rescales
 * the remaining travel smoothly from [dz..1] to [0..1].
 */
export function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  deadzonePercent: number,
): StickVector {
  const dz = Math.max(0, Math.min(0.45, (deadzonePercent || 0) / 100));
  const rawMag = Math.hypot(rawX, rawY);

  if (rawMag <= dz || rawMag === 0) {
    return { x: 0, y: 0, magnitude: 0, rawMagnitude: rawMag };
  }

  const clampedMag = Math.min(1, rawMag);
  const scaledMag = (clampedMag - dz) / (1 - dz);
  const ratio = scaledMag / rawMag;

  return {
    x: rawX * ratio,
    y: rawY * ratio,
    magnitude: scaledMag,
    rawMagnitude: rawMag,
  };
}

/**
 * Extracts crisp 4-way cardinal navigation directions from an analog stick,
 * preventing diagonal jitter when moving up/down/left/right through menus.
 */
export function extractCardinalsFromStick(
  rawX: number,
  rawY: number,
  deadzonePercent: number,
  activationThreshold = 0.42,
): CardinalState {
  const vec = applyRadialDeadzone(rawX, rawY, deadzonePercent);
  const threshold = Math.max(0.18, Math.min(0.85, activationThreshold));

  if (vec.magnitude < threshold) {
    return { up: false, down: false, left: false, right: false };
  }

  const absX = Math.abs(vec.x);
  const absY = Math.abs(vec.y);
  // Require clear directional intent when near 45 degrees so vertical scroll doesn't accidentally fire horizontal steppers
  const dominance = 1.25;

  const horizontalActive = absX >= threshold && absX >= absY / dominance;
  const verticalActive = absY >= threshold && absY >= absX / dominance;

  // When both are close to diagonal, pick the stronger primary axis for clean menu movement
  if (horizontalActive && verticalActive) {
    if (absX >= absY) {
      return {
        up: false,
        down: false,
        left: vec.x < 0,
        right: vec.x > 0,
      };
    }
    return {
      up: vec.y < 0,
      down: vec.y > 0,
      left: false,
      right: false,
    };
  }

  return {
    up: verticalActive && vec.y < 0,
    down: verticalActive && vec.y > 0,
    left: horizontalActive && vec.x < 0,
    right: horizontalActive && vec.x > 0,
  };
}

/**
 * Checks whether an analog trigger (ZL / ZR) exceeds the configured trigger deadzone.
 */
export function isTriggerPressed(
  pressed: boolean | undefined,
  value: number | undefined,
  triggerDeadzonePercent: number,
): boolean {
  const dz = Math.max(0.03, Math.min(0.6, (triggerDeadzonePercent || 0) / 100 || 0.05));
  if (typeof value === 'number' && !Number.isNaN(value)) {
    return value > dz;
  }
  return Boolean(pressed);
}
