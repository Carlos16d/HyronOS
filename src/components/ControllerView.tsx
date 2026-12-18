import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, RotateCcw, Vibrate } from 'lucide-react';
import { GamepadNavAction } from '../hooks/useGamepad';
import { ControllerConfig, SwitchButton } from '../types/skyzu';

interface ControllerViewProps {
  config: ControllerConfig;
  navSignal?: { seq: number; action: GamepadNavAction } | null;
  onUpdate: (patch: Partial<ControllerConfig>) => void;
  onReset: () => void;
}

const BUTTON_LABELS: { button: SwitchButton; label: string }[] = [
  { button: 'A', label: 'A (Confirmar)' },
  { button: 'B', label: 'B (Voltar)' },
  { button: 'X', label: 'X (Opções)' },
  { button: 'Y', label: 'Y (Tema / Sombra)' },
  { button: 'L', label: 'Botão L' },
  { button: 'R', label: 'Botão R' },
  { button: 'ZL', label: 'Gatilho ZL' },
  { button: 'ZR', label: 'Gatilho ZR' },
  { button: 'Plus', label: '+ (Start)' },
  { button: 'Minus', label: '- (Select)' },
  { button: 'DUp', label: 'Direcional Cima' },
  { button: 'DDown', label: 'Direcional Baixo' },
  { button: 'DLeft', label: 'Direcional Esquerda' },
  { button: 'DRight', label: 'Direcional Direita' },
  { button: 'L3', label: 'Clique Analógico Esq.' },
  { button: 'R3', label: 'Clique Analógico Dir.' },
  { button: 'Home', label: 'Botão HOME (Minimizar)' },
];

export const ControllerView: React.FC<ControllerViewProps> = ({
  config,
  navSignal,
  onUpdate,
  onReset,
}) => {
  const [listeningFor, setListeningFor] = useState<SwitchButton | null>(null);
  const [connectedGamepad, setConnectedGamepad] = useState<string | null>(null);
  const [axes, setAxes] = useState<number[]>([0, 0, 0, 0]);
  const [activePadButtons, setActivePadButtons] = useState<number[]>([]);
  const [focusIdx, setFocusIdx] = useState(0); // 0: Deadzone, 1: Rumble, 2: Reset, 3..18: BUTTON_LABELS
  const lastSeqRef = useRef<number>(navSignal?.seq ?? 0);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      itemRefs.current[focusIdx]?.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: 'smooth',
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [focusIdx]);

  useEffect(() => {
    if (!listeningFor) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code !== 'Escape') {
        onUpdate({
          keyBindings: {
            ...config.keyBindings,
            [listeningFor]: e.code,
          },
        });
      }
      setListeningFor(null);
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [listeningFor, config.keyBindings, onUpdate]);

  useEffect(() => {
    let rafId = 0;
    let prevName: string | null = null;
    let prevAxesStr = '';
    let prevBtnsStr = '';
    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const active = pads.find((p) => p && p.connected) ?? null;
      if (active) {
        if (prevName !== active.id) {
          prevName = active.id;
          setConnectedGamepad(active.id);
        }
        const nextAxes = active.axes.slice(0, 4).map((v) => Number(v.toFixed(2)));
        const axesStr = nextAxes.join(',');
        if (axesStr !== prevAxesStr) {
          prevAxesStr = axesStr;
          setAxes(nextAxes);
        }
        const pressed: number[] = [];
        active.buttons.forEach((b, idx) => {
          if (b.pressed) pressed.push(idx);
        });
        const btnsStr = pressed.join(',');
        if (btnsStr !== prevBtnsStr) {
          prevBtnsStr = btnsStr;
          setActivePadButtons(pressed);
        }
      } else {
        if (prevName !== null) {
          prevName = null;
          setConnectedGamepad(null);
        }
        if (prevBtnsStr !== '') {
          prevBtnsStr = '';
          setActivePadButtons([]);
        }
      }
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleTestRumble = async () => {
    if (!config.rumbleEnabled) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const active = pads.find((p) => p && p.connected);
    if (active && 'vibrationActuator' in active && active.vibrationActuator) {
      try {
        await active.vibrationActuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: 240,
          weakMagnitude: 0.5,
          strongMagnitude: 0.8,
        });
      } catch {
        // ignore unsupported browser actuator
      }
    } else if ('vibrate' in navigator) {
      navigator.vibrate(180);
    }
  };

  const navHandlerRef = useRef<(action: GamepadNavAction) => void>(() => {});
  navHandlerRef.current = (action: GamepadNavAction) => {
    const total = 3 + BUTTON_LABELS.length;

    if (action === 'down') {
      setFocusIdx((i) => (i + 1) % total);
    } else if (action === 'up') {
      setFocusIdx((i) => (i - 1 + total) % total);
    } else if (action === 'left') {
      if (focusIdx === 0) {
        onUpdate({ deadzonePercent: Math.max(0, config.deadzonePercent - 5) });
      } else {
        setFocusIdx((i) => (i - 1 + total) % total);
      }
    } else if (action === 'right') {
      if (focusIdx === 0) {
        onUpdate({ deadzonePercent: Math.min(35, config.deadzonePercent + 5) });
      } else {
        setFocusIdx((i) => (i + 1) % total);
      }
    } else if (action === 'A') {
      if (focusIdx === 1) handleTestRumble();
      else if (focusIdx === 2) onReset();
      else if (focusIdx >= 3) {
        const entry = BUTTON_LABELS[focusIdx - 3];
        if (entry) setListeningFor(entry.button);
      }
    }
  };

  useEffect(() => {
    if (!navSignal || navSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = navSignal.seq;
    navHandlerRef.current(navSignal.action);
  }, [navSignal]);

  return (
    <div className="space-y-4 px-2 py-1 text-[var(--text)]">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-3">
          <Gamepad2 className="h-5 w-5 text-[var(--accent)]" />
          <div>
            <h3 className="text-sm font-bold">Mapeamento de Teclado & Gamepad USB/Bluetooth</h3>
            <p className="text-xs text-[var(--muted)]">
              Ajuste zona morta, teste vibração HD Rumble 2 e remapeie teclas ao vivo.
            </p>
          </div>
        </div>
        <button
          ref={(el) => {
            itemRefs.current[2] = el;
          }}
          type="button"
          onClick={onReset}
          className={`inline-flex items-center gap-1.5 rounded-[12px] border border-[var(--divider)] bg-[var(--surface-2)] px-3 py-2 text-xs font-bold transition hover:opacity-90 cursor-pointer ${
            focusIdx === 2 ? 'sw2-ring-row' : ''
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restaurar Padrão
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="space-y-4 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] p-4">
            <label
              ref={(el) => {
                itemRefs.current[0] = el;
              }}
              className={`block rounded-[12px] p-2 ${focusIdx === 0 ? 'sw2-ring-row' : ''}`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-[var(--muted)]">
                <span>Zona Morta dos Analógicos (◀/▶)</span>
                <span className="font-mono tabular-nums text-[var(--accent)]">
                  {config.deadzonePercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={35}
                value={config.deadzonePercent}
                onChange={(e) => onUpdate({ deadzonePercent: Number(e.target.value) })}
                className="mt-2 w-full accent-[var(--accent)]"
              />
            </label>

            <div
              ref={(el) => {
                itemRefs.current[1] = el;
              }}
              className={`flex items-center justify-between rounded-[12px] border border-[var(--divider)] px-3 py-2.5 text-xs font-semibold ${
                focusIdx === 1 ? 'sw2-ring-row' : ''
              }`}
            >
              <span>Testar Vibração HD Rumble 2</span>
              <button
                type="button"
                onClick={handleTestRumble}
                disabled={!config.rumbleEnabled}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer"
              >
                <Vibrate className="h-3 w-3" />
                Testar
              </button>
            </div>
          </div>

          <div className="space-y-2 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] p-4">
            <h4 className="text-xs font-bold">Gamepad Conectado (API do Navegador)</h4>
            {connectedGamepad ? (
              <div className="space-y-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                <p className="font-bold text-emerald-500">{connectedGamepad}</p>
                <p className="font-mono text-[11px] tabular-nums">
                  Eixos: [{axes.join(', ')}]
                </p>
                <p className="font-mono text-[11px]">
                  Botões ativos: {activePadButtons.length ? activePadButtons.join(', ') : 'Nenhum'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)]">
                Nenhum controle físico detectado. Pressione qualquer botão no seu controle Bluetooth/USB para parear.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--divider)] pb-2.5">
            <h4 className="text-sm font-bold">Teclas Mapeadas</h4>
            <span className="text-xs text-[var(--muted)]">
              {listeningFor
                ? `Pressione uma tecla para ${listeningFor} (Esc cancela)`
                : 'Toque ou pressione A para alterar'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {BUTTON_LABELS.map(({ button, label }, idx) => {
              const isListening = listeningFor === button;
              const isFocused = focusIdx === 3 + idx;
              return (
                <div
                  key={button}
                  ref={(el) => {
                    itemRefs.current[3 + idx] = el;
                  }}
                  className={`flex items-center justify-between rounded-[8px] border border-[var(--divider)] px-3 py-2 ${
                    isFocused ? 'sw2-ring-tile' : ''
                  }`}
                >
                  <span className="text-xs font-semibold">{label}</span>
                  <button
                    type="button"
                    onClick={() => setListeningFor(button)}
                    className={`min-w-24 rounded-[8px] px-2.5 py-1 font-mono text-xs font-bold transition cursor-pointer ${
                      isListening
                        ? 'sw2-ring-tile bg-[var(--accent)] text-white'
                        : 'bg-[var(--surface-2)] text-[var(--text)] hover:opacity-90'
                    }`}
                  >
                    {isListening
                      ? 'Aguardando...'
                      : config.keyBindings[button] || (button === 'Home' ? 'KeyH' : '---')}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
