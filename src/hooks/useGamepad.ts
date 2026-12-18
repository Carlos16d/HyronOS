import { useEffect, useRef, useState } from 'react';
import { SwitchButton } from '../types/skyzu';
import {
  applyRadialDeadzone,
  extractCardinalsFromStick,
  isTriggerPressed,
} from '../utils/gamepadMath';

export type GamepadNavAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'L'
  | 'R'
  | 'Plus'
  | 'Minus'
  | 'Home';

export interface LiveGamepadTelemetry {
  connectedName: string | null;
  leftStick: { x: number; y: number };
  rightStick: { x: number; y: number };
  zlValue: number;
  zrValue: number;
  activeButtonIndices: number[];
}

export function readLiveGamepadState(
  leftDeadzonePercent: number,
  rightDeadzonePercent: number,
  triggerDeadzonePercent: number,
): LiveGamepadTelemetry {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const active = Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected)) ?? null;

  if (!active) {
    return {
      connectedName: null,
      leftStick: { x: 0, y: 0 },
      rightStick: { x: 0, y: 0 },
      zlValue: 0,
      zrValue: 0,
      activeButtonIndices: [],
    };
  }

  const left = applyRadialDeadzone(active.axes[0] ?? 0, active.axes[1] ?? 0, leftDeadzonePercent);
  const right = applyRadialDeadzone(active.axes[2] ?? 0, active.axes[3] ?? 0, rightDeadzonePercent);

  const trigDz = Math.max(0.03, Math.min(0.6, (triggerDeadzonePercent || 0) / 100));
  const rawZl = active.buttons[6]?.value ?? (active.buttons[6]?.pressed ? 1 : 0);
  const rawZr = active.buttons[7]?.value ?? (active.buttons[7]?.pressed ? 1 : 0);
  const zlValue = rawZl > trigDz ? Math.min(1, (rawZl - trigDz) / (1 - trigDz)) : 0;
  const zrValue = rawZr > trigDz ? Math.min(1, (rawZr - trigDz) / (1 - trigDz)) : 0;

  const activeButtonIndices: number[] = [];
  active.buttons.forEach((b, idx) => {
    if (idx === 6) {
      if (isTriggerPressed(b.pressed, b.value, triggerDeadzonePercent)) activeButtonIndices.push(idx);
    } else if (idx === 7) {
      if (isTriggerPressed(b.pressed, b.value, triggerDeadzonePercent)) activeButtonIndices.push(idx);
    } else if (b.pressed) {
      activeButtonIndices.push(idx);
    }
  });

  return {
    connectedName: active.id,
    leftStick: { x: Number(left.x.toFixed(2)), y: Number(left.y.toFixed(2)) },
    rightStick: { x: Number(right.x.toFixed(2)), y: Number(right.y.toFixed(2)) },
    zlValue: Number(zlValue.toFixed(2)),
    zrValue: Number(zrValue.toFixed(2)),
    activeButtonIndices,
  };
}

export function readGamepadButtons(
  deadzonePercent: number,
  layout: 'nintendo' | 'standard',
  rightDeadzonePercent?: number,
  triggerDeadzonePercent?: number,
): { connectedName: string | null; buttons: Set<SwitchButton>; stickX: number; stickY: number } {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const active = Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected)) ?? null;
  const pressed = new Set<SwitchButton>();

  if (!active) {
    return { connectedName: null, buttons: pressed, stickX: 0, stickY: 0 };
  }

  const isDown = (idx: number) => Boolean(active.buttons[idx]?.pressed);
  const leftDz = deadzonePercent ?? 10;
  const rightDz = rightDeadzonePercent ?? leftDz;
  const trigDz = triggerDeadzonePercent ?? leftDz;

  const leftVec = applyRadialDeadzone(active.axes[0] ?? 0, active.axes[1] ?? 0, leftDz);
  const leftCard = extractCardinalsFromStick(active.axes[0] ?? 0, active.axes[1] ?? 0, leftDz, 0.36);
  const rightCard = extractCardinalsFromStick(
    active.axes[2] ?? 0,
    active.axes[3] ?? 0,
    rightDz,
    0.5,
  );

  if (isDown(12) || leftCard.up || rightCard.up) pressed.add('DUp');
  if (isDown(13) || leftCard.down || rightCard.down) pressed.add('DDown');
  if (isDown(14) || leftCard.left || rightCard.left) pressed.add('DLeft');
  if (isDown(15) || leftCard.right || rightCard.right) pressed.add('DRight');

  if (layout === 'nintendo') {
    // Nintendo physical layout: Right=A(1), Bottom=B(0), Top=X(3), Left=Y(2)
    if (isDown(1)) pressed.add('A');
    if (isDown(0)) pressed.add('B');
    if (isDown(3)) pressed.add('X');
    if (isDown(2)) pressed.add('Y');
  } else {
    // Xbox / Standard W3C layout: Bottom=A(0), Right=B(1), Left=X(2), Top=Y(3)
    if (isDown(0)) pressed.add('A');
    if (isDown(1)) pressed.add('B');
    if (isDown(2)) pressed.add('X');
    if (isDown(3)) pressed.add('Y');
  }

  if (isDown(4)) pressed.add('L');
  if (isDown(5)) pressed.add('R');
  if (isTriggerPressed(active.buttons[6]?.pressed, active.buttons[6]?.value, trigDz)) {
    pressed.add('ZL');
  }
  if (isTriggerPressed(active.buttons[7]?.pressed, active.buttons[7]?.value, trigDz)) {
    pressed.add('ZR');
  }
  if (isDown(8)) pressed.add('Minus');
  if (isDown(9)) pressed.add('Plus');
  if (isDown(10)) pressed.add('L3');
  if (isDown(11)) pressed.add('R3');
  if (isDown(17)) pressed.add('Capture');

  return {
    connectedName: active.id,
    buttons: pressed,
    stickX: leftVec.x,
    stickY: leftVec.y,
  };
}

interface UseGamepadNavOptions {
  enabled: boolean;
  deadzonePercent: number;
  rightDeadzonePercent?: number;
  triggerDeadzonePercent?: number;
  layout: 'nintendo' | 'standard';
  onAction: (action: GamepadNavAction) => void;
  onCaptureDown?: () => void;
  onCaptureUp?: () => void;
}

export function useGamepadNavigation({
  enabled,
  deadzonePercent,
  rightDeadzonePercent,
  triggerDeadzonePercent,
  layout,
  onAction,
  onCaptureDown,
  onCaptureUp,
}: UseGamepadNavOptions): string | null {
  const [connectedName, setConnectedName] = useState<string | null>(null);
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const onCaptureDownRef = useRef(onCaptureDown);
  onCaptureDownRef.current = onCaptureDown;
  const onCaptureUpRef = useRef(onCaptureUp);
  onCaptureUpRef.current = onCaptureUp;

  useEffect(() => {
    const onConnect = (e: GamepadEvent) => setConnectedName(e.gamepad.id);
    const onDisconnect = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const active = Array.from(pads).find((p) => p && p.connected);
      setConnectedName(active ? active.id : null);
    };
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    return () => {
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    const prevPressed = new Set<GamepadNavAction>();
    const holdTimestamps = new Map<GamepadNavAction, number>();
    let prevCaptureDown = false;
    const REPEAT_INITIAL_MS = 245;
    const REPEAT_INTERVAL_MS = 105;

    const poll = (now: number) => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const active = Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected)) ?? null;

      if (active) {
        setConnectedName((curr) => (curr === active.id ? curr : active.id));
        const { buttons } = readGamepadButtons(
          deadzonePercent,
          layout,
          rightDeadzonePercent,
          triggerDeadzonePercent,
        );
        const currentActions = new Set<GamepadNavAction>();

        if (buttons.has('DUp')) currentActions.add('up');
        if (buttons.has('DDown')) currentActions.add('down');
        if (buttons.has('DLeft')) currentActions.add('left');
        if (buttons.has('DRight')) currentActions.add('right');
        if (buttons.has('A')) currentActions.add('A');
        if (buttons.has('B')) currentActions.add('B');
        if (buttons.has('X')) currentActions.add('X');
        if (buttons.has('Y')) currentActions.add('Y');
        if (buttons.has('L')) currentActions.add('L');
        if (buttons.has('R')) currentActions.add('R');
        if (buttons.has('Plus')) currentActions.add('Plus');
        if (buttons.has('Minus')) currentActions.add('Minus');
        if (active.buttons[16]?.pressed) currentActions.add('Home');

        const captureDown = Boolean(active.buttons[17]?.pressed || active.buttons[18]?.pressed);
        if (captureDown && !prevCaptureDown) {
          prevCaptureDown = true;
          onCaptureDownRef.current?.();
        } else if (!captureDown && prevCaptureDown) {
          prevCaptureDown = false;
          onCaptureUpRef.current?.();
        }

        const dirs: GamepadNavAction[] = ['up', 'down', 'left', 'right'];

        for (const action of currentActions) {
          if (!prevPressed.has(action)) {
            onActionRef.current(action);
            holdTimestamps.set(action, now + REPEAT_INITIAL_MS);
          } else if (dirs.includes(action)) {
            const nextTrigger = holdTimestamps.get(action) ?? Infinity;
            if (now >= nextTrigger) {
              onActionRef.current(action);
              holdTimestamps.set(action, now + REPEAT_INTERVAL_MS);
            }
          }
        }

        for (const old of prevPressed) {
          if (!currentActions.has(old)) {
            holdTimestamps.delete(old);
          }
        }

        prevPressed.clear();
        currentActions.forEach((a) => prevPressed.add(a));
      } else {
        setConnectedName((curr) => (curr === null ? null : null));
        prevPressed.clear();
        holdTimestamps.clear();
        if (prevCaptureDown) {
          prevCaptureDown = false;
          onCaptureUpRef.current?.();
        }
      }

      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(rafId);
      if (prevCaptureDown) {
        prevCaptureDown = false;
        onCaptureUpRef.current?.();
      }
    };
  }, [deadzonePercent, enabled, layout, rightDeadzonePercent, triggerDeadzonePercent]);

  return connectedName;
}
