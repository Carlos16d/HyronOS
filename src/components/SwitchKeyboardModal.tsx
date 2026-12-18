import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { GamepadNavAction } from '../hooks/useGamepad';
import { backspaceAtCursor, insertAtCursor, moveCursor } from '../utils/keyboardMath';

interface SwitchKeyboardModalProps {
  isOpen: boolean;
  initialValue: string;
  prompt?: string;
  maxLength?: number;
  allowEmpty?: boolean;
  gamepadSignal?: { seq: number; action: GamepadNavAction } | null;
  onConfirm: (value: string) => void;
  onCancel: () => void;
  onKeyTone: () => void;
}

const KEY_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '⌫'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '/', 'Enter'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ':', '◀', '▶'],
  ['⇧', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', 'Espaço', 'OK'],
];

const FLAT_KEYS = KEY_ROWS.flat();

export const SwitchKeyboardModal: React.FC<SwitchKeyboardModalProps> = ({
  isOpen,
  initialValue,
  prompt = 'Novo apelido',
  maxLength = 32,
  allowEmpty = false,
  gamepadSignal,
  onConfirm,
  onCancel,
  onKeyTone,
}) => {
  const [textState, setTextState] = useState({
    text: initialValue,
    cursor: initialValue.length,
  });
  const [shift, setShift] = useState(false);
  const [focusIdx, setFocusIdx] = useState(47); // OK key default
  const lastSeqRef = useRef<number>(gamepadSignal?.seq ?? 0);

  useEffect(() => {
    if (isOpen) {
      setTextState({
        text: initialValue.slice(0, maxLength),
        cursor: Math.min(initialValue.length, maxLength),
      });
      setShift(false);
      setFocusIdx(47);
      lastSeqRef.current = gamepadSignal?.seq ?? 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialValue, maxLength]);

  const submitValue = useCallback(() => {
    const trimmed = textState.text.trim();
    if (allowEmpty) {
      onConfirm(trimmed);
    } else {
      onConfirm(trimmed || initialValue || 'Jogador 1');
    }
  }, [allowEmpty, initialValue, onConfirm, textState.text]);

  const handleKeyPress = useCallback(
    (k: string) => {
      if (k === '⌫') {
        onKeyTone();
        setTextState((s) => backspaceAtCursor(s.text, s.cursor));
        return;
      }
      if (k === '◀') {
        onKeyTone();
        setTextState((s) => ({ ...s, cursor: moveCursor(s.text, s.cursor, -1) }));
        return;
      }
      if (k === '▶') {
        onKeyTone();
        setTextState((s) => ({ ...s, cursor: moveCursor(s.text, s.cursor, 1) }));
        return;
      }
      if (k === '⇧') {
        onKeyTone();
        setShift((s) => !s);
        return;
      }
      if (k === 'Espaço') {
        onKeyTone();
        setTextState((s) => insertAtCursor(s.text, s.cursor, ' ', maxLength));
        return;
      }
      if (k === 'OK' || k === 'Enter') {
        submitValue();
        return;
      }
      onKeyTone();
      const char = shift && /^[a-z]$/.test(k) ? k.toUpperCase() : k;
      setTextState((s) => insertAtCursor(s.text, s.cursor, char, maxLength));
    },
    [maxLength, onKeyTone, shift, submitValue],
  );

  // Physical keyboard typing with ArrowLeft / ArrowRight cursor control
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitValue();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onKeyTone();
        setTextState((s) => ({ ...s, cursor: moveCursor(s.text, s.cursor, -1) }));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onKeyTone();
        setTextState((s) => ({ ...s, cursor: moveCursor(s.text, s.cursor, 1) }));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        onKeyTone();
        setTextState((s) => backspaceAtCursor(s.text, s.cursor));
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        onKeyTone();
        const ch = shift && /^[a-zA-Z]$/.test(e.key) ? e.key.toUpperCase() : e.key;
        setTextState((s) => insertAtCursor(s.text, s.cursor, ch, maxLength));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, maxLength, onCancel, onKeyTone, shift, submitValue]);

  const handleGamepadActionRef = useRef<(action: GamepadNavAction) => void>(() => {});
  handleGamepadActionRef.current = (action: GamepadNavAction) => {
    if (action === 'right') {
      onKeyTone();
      setFocusIdx((i) => (i + 1) % FLAT_KEYS.length);
    } else if (action === 'left') {
      onKeyTone();
      setFocusIdx((i) => (i - 1 + FLAT_KEYS.length) % FLAT_KEYS.length);
    } else if (action === 'down') {
      onKeyTone();
      setFocusIdx((i) => (i + 12) % FLAT_KEYS.length);
    } else if (action === 'up') {
      onKeyTone();
      setFocusIdx((i) => (i - 12 + FLAT_KEYS.length) % FLAT_KEYS.length);
    } else if (action === 'A') {
      handleKeyPress(FLAT_KEYS[focusIdx]);
    } else if (action === 'B') {
      onCancel();
    } else if (action === 'X') {
      onKeyTone();
      setTextState((s) => backspaceAtCursor(s.text, s.cursor));
    } else if (action === 'Y') {
      onKeyTone();
      setTextState((s) => insertAtCursor(s.text, s.cursor, ' ', maxLength));
    } else if (action === 'L') {
      onKeyTone();
      setTextState((s) => ({ ...s, cursor: moveCursor(s.text, s.cursor, -1) }));
    } else if (action === 'R') {
      onKeyTone();
      setTextState((s) => ({ ...s, cursor: moveCursor(s.text, s.cursor, 1) }));
    } else if (action === 'Minus') {
      onKeyTone();
      setShift((s) => !s);
    } else if (action === 'Plus') {
      submitValue();
    }
  };

  useEffect(() => {
    if (!isOpen || !gamepadSignal) return;
    if (gamepadSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = gamepadSignal.seq;
    handleGamepadActionRef.current(gamepadSignal.action);
  }, [isOpen, gamepadSignal]);

  if (!isOpen) return null;

  const beforeCursor = textState.text.slice(0, textState.cursor);
  const afterCursor = textState.text.slice(textState.cursor);

  return (
    <div className="ov-anim absolute inset-0 z-50 flex flex-col justify-between bg-[#0B0E16]/45 backdrop-blur-[6px]">
      {/* Translucent top input area with Switch 2 Left/Right cursor navigation */}
      <div className="flex flex-1 flex-col justify-center px-5 pt-2 pb-1 text-white sm:px-14">
        <div className="mx-auto w-full max-w-[720px] rounded-2xl border border-white/18 bg-[#0C1018]/72 px-4 py-2.5 backdrop-blur-md sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13.5px] sm:text-[15px] font-bold text-white/90 truncate">{prompt}</p>
            <span className="text-[12px] font-bold text-white/75 tabular-nums shrink-0">
              {textState.text.length}/{maxLength}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2 border-b-2 border-white/75 pb-1.5">
            <button
              type="button"
              onClick={() => {
                onKeyTone();
                setTextState((s) => ({ ...s, cursor: moveCursor(s.text, s.cursor, -1) }));
              }}
              aria-label="Mover cursor para trás"
              className="sw2-btn-polish flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white/12 px-2 text-[12px] font-extrabold text-white hover:bg-white/22 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 text-[#4DC3FF]" />
              <span className="text-[10.5px] opacity-80">L</span>
            </button>

            <div className="flex min-h-[32px] flex-1 items-center overflow-x-auto whitespace-pre text-[21px] sm:text-[24px] font-extrabold no-scrollbar">
              <span>{beforeCursor}</span>
              <span className="kbd-cursor mx-[1px] inline-block h-6 w-[2.5px] shrink-0 bg-[#4DC3FF]" />
              <span>{afterCursor}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                onKeyTone();
                setTextState((s) => ({ ...s, cursor: moveCursor(s.text, s.cursor, 1) }));
              }}
              aria-label="Mover cursor para frente"
              className="sw2-btn-polish flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white/12 px-2 text-[12px] font-extrabold text-white hover:bg-white/22 cursor-pointer"
            >
              <span className="text-[10.5px] opacity-80">R</span>
              <ChevronRight className="h-4 w-4 text-[#4DC3FF]" />
            </button>
          </div>
        </div>
      </div>

      {/* Compact Switch 2 Keyboard Tray */}
      <div className="mx-auto w-full max-w-[740px] rounded-t-[18px] border-x border-t border-white/15 bg-[var(--kbd-bg)]/95 px-2.5 pt-3 pb-2.5 backdrop-blur-md sm:px-5">
        <div className="grid grid-cols-12 gap-1.5">
          {FLAT_KEYS.map((k, idx) => {
            const display = shift && /^[a-z]$/.test(k) ? k.toUpperCase() : k;
            const isOk = k === 'OK';
            const isShiftKey = k === '⇧';
            const isCursorKey = k === '◀' || k === '▶';
            const isSpecial =
              k === 'Enter' || k === 'Espaço' || k === '⌫' || isShiftKey || isCursorKey;
            const isFocused = idx === focusIdx;
            return (
              <button
                key={`${k}-${idx}`}
                type="button"
                aria-label={
                  k === '◀'
                    ? 'Cursor para trás'
                    : k === '▶'
                      ? 'Cursor para frente'
                      : k === '⇧'
                        ? 'Alternar maiúsculas'
                        : display
                }
                onClick={() => {
                  setFocusIdx(idx);
                  handleKeyPress(k);
                }}
                className={`sw2-btn-polish h-10 sm:h-11 rounded-[9px] border border-[var(--divider)] font-extrabold cursor-pointer ${
                  isSpecial ? 'text-[12.5px] sm:text-[14px]' : 'text-[16.5px] sm:text-[18.5px]'
                } ${
                  isOk
                    ? 'bg-[#006CE0] border-transparent text-white text-[14.5px] sm:text-[16px]'
                    : isShiftKey && shift
                      ? 'bg-[var(--accent)] border-transparent text-white'
                      : isCursorKey
                        ? 'bg-[var(--surface-2)] text-[var(--accent)]'
                        : 'bg-[var(--kbd-key)] text-[var(--text)] hover:brightness-110'
                } ${isFocused ? 'sw2-ring-tile z-10' : ''}`}
              >
                {display}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 text-[13px] font-bold text-[var(--muted)]">
          <button
            type="button"
            onClick={() => {
              onKeyTone();
              setShift((s) => !s);
            }}
            className={`sw2-btn-polish flex items-center gap-1.5 rounded-lg border px-3 py-1 font-extrabold cursor-pointer ${
              shift
                ? 'border-transparent bg-[var(--accent)] text-white'
                : 'border-[var(--divider)] bg-[var(--surface)] text-[var(--text)]'
            }`}
          >
            <span>⇧</span>
            <span>Maiúscula {shift ? 'ATIVA' : ''}</span>
          </button>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => {
                onKeyTone();
                setTextState((s) => insertAtCursor(s.text, s.cursor, ' ', maxLength));
              }}
              className="sw2-btn-polish flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer"
            >
              <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12px] font-black leading-none text-[var(--bg)]">
                Y
              </span>
              <span>Espaço</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onKeyTone();
                setTextState((s) => backspaceAtCursor(s.text, s.cursor));
              }}
              className="sw2-btn-polish flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer"
            >
              <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12px] font-black leading-none text-[var(--bg)]">
                X
              </span>
              <span>Excluir</span>
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="sw2-btn-polish flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer"
            >
              <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12px] font-black leading-none text-[var(--bg)]">
                B
              </span>
              <span>Voltar</span>
            </button>

            <button
              type="button"
              onClick={submitValue}
              className="sw2-btn-polish flex items-center gap-1.5 font-extrabold text-[var(--accent)] cursor-pointer"
            >
              <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white">
                <svg
                  width="11"
                  height="11"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M7 2.2V11.8M2.2 7H11.8" />
                </svg>
              </span>
              <span>OK</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
