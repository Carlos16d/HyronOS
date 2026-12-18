import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Home,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ControllerConfig,
  EmulatorSettings,
  GameEntry,
  PlayableEntity,
  SuspendedGameState,
  SwitchButton,
} from '../types/skyzu';
import { GPU_DRIVER_PROFILES } from '../data/switch2Catalog';
import { GamepadNavAction, readGamepadButtons, useGamepadNavigation } from '../hooks/useGamepad';
import { SwitchSfxKind } from '../utils/switchSfx';

interface EmulationViewProps {
  activeGame: GameEntry;
  initialState: SuspendedGameState | null;
  settings: EmulatorSettings;
  controller: ControllerConfig;
  onUpdateSettings: (patch: Partial<EmulatorSettings>) => void;
  onCaptureToAlbum: (
    dataUrl: string,
    title: string,
    mediaType?: 'image' | 'video',
    durationSec?: number,
  ) => void;
  onPrepareSuspendHome?: (snapshot: SuspendedGameState) => void;
  onSuspendHome: (snapshot: SuspendedGameState) => void;
  onCloseSoftware: () => void;
  onPlayTone?: (kind: SwitchSfxKind) => void;
}

type MiniGameGenre = 'kart' | 'shooter' | 'platform';

function getGenre(game: GameEntry): MiniGameGenre {
  if (game.id === 'ns2-kart-world') return 'kart';
  if (
    game.id === 'ns2-prime-frontier' ||
    game.id === 'ns2-sky-kingdom' ||
    game.simulationMode === 'audio'
  ) {
    return 'shooter';
  }
  return 'platform';
}

function createInitialGameState(
  game: GameEntry,
  genre: MiniGameGenre,
  initial: SuspendedGameState | null,
): SuspendedGameState {
  if (initial && initial.gameId === game.id) {
    return {
      ...initial,
      entities: initial.entities.map((e) => ({ ...e })),
    };
  }
  return {
    gameId: game.id,
    playerX: genre === 'platform' ? -220 : 0,
    playerY: genre === 'platform' ? 120 : genre === 'shooter' ? 110 : 0,
    vx: 0,
    vy: 0,
    score: 0,
    bestScore: 0,
    level: 1,
    speed: genre === 'kart' ? 190 : 240,
    scroll: 0,
    tick: 0,
    frameCounter: 0,
    entities: [],
    spawnTimer: 0.4,
    hitFlash: 0,
  };
}

export const EmulationView: React.FC<EmulationViewProps> = ({
  activeGame,
  initialState,
  settings,
  controller,
  onUpdateSettings,
  onCaptureToAlbum,
  onPrepareSuspendHome,
  onSuspendHome,
  onCloseSoftware,
  onPlayTone,
}) => {
  const genre = getGenre(activeGame);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const coverImgRef = useRef<HTMLImageElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuFocus, setMenuFocus] = useState(0);
  const [audioActive, setAudioActive] = useState(false);
  const [fps, setFps] = useState(settings.refreshRate120Hz ? 120 : 60);
  const [frameTimeMs, setFrameTimeMs] = useState(8.3);
  const [pressedButtons, setPressedButtons] = useState<Set<SwitchButton>>(new Set());
  const [captureFlash, setCaptureFlash] = useState(false);
  const [captureHoldPct, setCaptureHoldPct] = useState(0);
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [clipSecLeft, setClipSecLeft] = useState(60);
  const [isExitingToHome, setIsExitingToHome] = useState(false);

  const captureHoldIntervalRef = useRef<number | null>(null);
  const captureHoldStartRef = useRef<number>(0);
  const captureLongTriggeredRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordStopTimerRef = useRef<number | null>(null);
  const recordTickIntervalRef = useRef<number | null>(null);

  const pressedRef = useRef<Set<SwitchButton>>(new Set());
  const gamepadPressedRef = useRef<Set<SwitchButton>>(new Set());
  const stickRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const prevActionARef = useRef(false);
  const jumpsUsedRef = useRef(0);
  const shootCooldownRef = useRef(0);
  const menuItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const exitingRef = useRef(false);

  const gameStateRef = useRef<SuspendedGameState>(
    createInitialGameState(activeGame, genre, initialState),
  );
  pressedRef.current = pressedButtons;

  useEffect(() => {
    if (!menuOpen) return;
    const raf = requestAnimationFrame(() => {
      menuItemRefs.current[menuFocus]?.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: 'smooth',
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [menuFocus, menuOpen]);

  // Reset state if game changes
  useEffect(() => {
    gameStateRef.current = createInitialGameState(activeGame, genre, initialState);
    jumpsUsedRef.current = 0;
    shootCooldownRef.current = 0;
  }, [activeGame, genre, initialState]);

  const activeDriver =
    GPU_DRIVER_PROFILES.find((d) => d.id === settings.activeDriverId) ?? GPU_DRIVER_PROFILES[0];

  const getSnapshot = useCallback((): SuspendedGameState => {
    const s = gameStateRef.current;
    return {
      ...s,
      entities: s.entities.map((e) => ({ ...e })),
    };
  }, []);

  const triggerSuspendHome = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    const snap = getSnapshot();
    setMenuOpen(false);
    setIsExitingToHome(true);
    onPrepareSuspendHome?.(snap);
    window.setTimeout(() => {
      onSuspendHome(snap);
    }, 170);
  }, [getSnapshot, onPrepareSuspendHome, onSuspendHome]);

  const playGameBlip = useCallback(
    (kind: 'coin' | 'boost' | 'shoot' | 'hit' | 'jump') => {
      if (settings.audioBackend === 'Null Sink' || settings.audioVolume <= 0) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx({ sampleRate: settings.audioSampleRate });
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const now = ctx.currentTime;
        const vol = (settings.audioVolume / 100) * 0.28;

        if (kind === 'coin') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.exponentialRampToValueAtTime(1318, now + 0.09);
        } else if (kind === 'boost') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.exponentialRampToValueAtTime(987, now + 0.14);
        } else if (kind === 'shoot') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(720, now);
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
        } else if (kind === 'jump') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(360, now);
          osc.frequency.exponentialRampToValueAtTime(640, now + 0.08);
        } else {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(180, now);
          osc.frequency.exponentialRampToValueAtTime(80, now + 0.14);
        }

        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      } catch {
        // ignore audio errors
      }
    },
    [settings.audioBackend, settings.audioSampleRate, settings.audioVolume],
  );

  // Preload cover image for in-game backdrop rendering
  useEffect(() => {
    if (!activeGame.coverUrl) {
      coverImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = activeGame.coverUrl;
    img.onload = () => {
      coverImgRef.current = img;
    };
  }, [activeGame.coverUrl]);

  const toggleAudioTest = async () => {
    if (settings.audioBackend === 'Null Sink') return;

    if (audioActive) {
      if (oscRef.current) {
        try {
          oscRef.current.stop();
        } catch {
          // ignore
        }
        oscRef.current = null;
      }
      setAudioActive(false);
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx({ sampleRate: settings.audioSampleRate });
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = activeGame.simulationMode === 'audio' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    gain.gain.setValueAtTime((settings.audioVolume / 100) * 0.1, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    oscRef.current = osc;
    gainRef.current = gain;
    setAudioActive(true);
  };

  const handleScreenshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onPlayTone?.('shutter');
    const dataUrl = canvas.toDataURL('image/png');
    onCaptureToAlbum(dataUrl, activeGame.title, 'image');
    setCaptureFlash(true);
    setTimeout(() => setCaptureFlash(false), 260);
  }, [activeGame.title, onCaptureToAlbum, onPlayTone]);

  const stopGameplayRecording = useCallback(() => {
    if (recordStopTimerRef.current) window.clearTimeout(recordStopTimerRef.current);
    if (recordTickIntervalRef.current) window.clearInterval(recordTickIntervalRef.current);
    recordStopTimerRef.current = null;
    recordTickIntervalRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        setIsRecordingClip(false);
      }
    } else {
      setIsRecordingClip(false);
    }
  }, []);

  const startGameplayRecording = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (isRecordingClip) {
      stopGameplayRecording();
      return;
    }

    onPlayTone?.('snap');
    const startedAt = Date.now();

    if (typeof canvas.captureStream === 'function' && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = canvas.captureStream(30);
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType: mime });
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const elapsed = Math.max(1, Math.min(60, Math.round((Date.now() - startedAt) / 1000)));
          const blob = new Blob(chunks, { type: 'video/webm' });
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              onPlayTone?.('shutter');
              onCaptureToAlbum(reader.result, `${activeGame.title} (Clipe)`, 'video', elapsed);
            }
          };
          reader.readAsDataURL(blob);
          setIsRecordingClip(false);
          setClipSecLeft(60);
        };

        recorderRef.current = recorder;
        recorder.start(500);
        setIsRecordingClip(true);
        setClipSecLeft(60);

        recordTickIntervalRef.current = window.setInterval(() => {
          const left = Math.max(0, 60 - Math.floor((Date.now() - startedAt) / 1000));
          setClipSecLeft(left);
        }, 500);

        recordStopTimerRef.current = window.setTimeout(() => {
          stopGameplayRecording();
        }, 60000);
        return;
      } catch {
        // Fallback if stream/codec blocked
      }
    }

    // Fallback instant snapshot clip
    const dataUrl = canvas.toDataURL('image/png');
    onCaptureToAlbum(dataUrl, `${activeGame.title} (Clipe)`, 'image', 60);
  }, [activeGame.title, isRecordingClip, onCaptureToAlbum, onPlayTone, stopGameplayRecording]);

  const handleCaptureDown = useCallback(() => {
    if (isRecordingClip) {
      stopGameplayRecording();
      return;
    }
    if (captureHoldIntervalRef.current) return;
    captureLongTriggeredRef.current = false;
    captureHoldStartRef.current = Date.now();
    setCaptureHoldPct(5);
    captureHoldIntervalRef.current = window.setInterval(() => {
      const elapsed = Date.now() - captureHoldStartRef.current;
      const pct = Math.min(100, (elapsed / 5000) * 100);
      setCaptureHoldPct(pct);
      if (elapsed >= 5000) {
        if (captureHoldIntervalRef.current) {
          window.clearInterval(captureHoldIntervalRef.current);
          captureHoldIntervalRef.current = null;
        }
        captureLongTriggeredRef.current = true;
        setCaptureHoldPct(0);
        startGameplayRecording();
      }
    }, 80);
  }, [isRecordingClip, startGameplayRecording, stopGameplayRecording]);

  const handleCaptureUp = useCallback(() => {
    if (captureHoldIntervalRef.current) {
      window.clearInterval(captureHoldIntervalRef.current);
      captureHoldIntervalRef.current = null;
    }
    const hadStart = captureHoldStartRef.current > 0;
    captureHoldStartRef.current = 0;
    setCaptureHoldPct(0);
    if (hadStart && !captureLongTriggeredRef.current && !isRecordingClip) {
      handleScreenshot();
    }
  }, [handleScreenshot, isRecordingClip]);

  useEffect(() => {
    return () => {
      if (captureHoldIntervalRef.current) window.clearInterval(captureHoldIntervalRef.current);
      if (recordStopTimerRef.current) window.clearTimeout(recordStopTimerRef.current);
      if (recordTickIntervalRef.current) window.clearInterval(recordTickIntervalRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const executeMenuAction = (idx: number) => {
    if (idx === 0) {
      onPlayTone?.('back');
      setMenuOpen(false);
    } else if (idx === 1) {
      triggerSuspendHome();
    } else if (idx === 2) {
      handleScreenshot();
    } else if (idx === 3) {
      onPlayTone?.(!settings.dockedMode ? 'toggleOn' : 'toggleOff');
      onUpdateSettings({ dockedMode: !settings.dockedMode });
    } else if (idx === 4) {
      onPlayTone?.(!audioActive ? 'toggleOn' : 'toggleOff');
      toggleAudioTest();
    } else if (idx === 5) {
      onPlayTone?.('snap');
      gameStateRef.current = createInitialGameState(activeGame, genre, null);
      jumpsUsedRef.current = 0;
      setMenuOpen(false);
    } else if (idx === 6) {
      onCloseSoftware();
    }
  };

  const handleQuickMenuNav = (action: GamepadNavAction) => {
    if (action === 'Home') {
      triggerSuspendHome();
      return;
    }
    if (action === 'Plus') {
      setMenuOpen((o) => {
        onPlayTone?.(o ? 'back' : 'select');
        return !o;
      });
      setMenuFocus(0);
      return;
    }
    if (!menuOpen) return;
    const total = 7;
    if (action === 'down') {
      onPlayTone?.('tickList');
      setMenuFocus((i) => (i + 1) % total);
    } else if (action === 'up') {
      onPlayTone?.('tickList');
      setMenuFocus((i) => (i - 1 + total) % total);
    } else if (action === 'B') {
      onPlayTone?.('back');
      setMenuOpen(false);
    } else if (action === 'A') {
      executeMenuAction(menuFocus);
    }
  };

  useGamepadNavigation({
    enabled: menuOpen,
    deadzonePercent: controller.deadzonePercent,
    layout: controller.gamepadLayout,
    onAction: handleQuickMenuNav,
  });

  const handleCaptureDownRef = useRef(handleCaptureDown);
  handleCaptureDownRef.current = handleCaptureDown;
  const handleCaptureUpRef = useRef(handleCaptureUp);
  handleCaptureUpRef.current = handleCaptureUp;

  useEffect(() => {
    const codeToButton = new Map<string, SwitchButton>();
    for (const [btn, code] of Object.entries(controller.keyBindings)) {
      if (btn !== 'Home' && btn !== 'Capture') {
        codeToButton.set(code, btn as SwitchButton);
      }
    }
    const homeCode = controller.keyBindings.Home || 'KeyH';
    const captureCode = controller.keyBindings.Capture || 'F12';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === captureCode || e.code === 'PrintScreen') {
        e.preventDefault();
        if (!e.repeat) handleCaptureDownRef.current();
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        setMenuOpen((o) => {
          onPlayTone?.(o ? 'back' : 'select');
          return !o;
        });
        setMenuFocus(0);
        return;
      }
      if (e.code === homeCode || e.code === 'Home') {
        e.preventDefault();
        triggerSuspendHome();
        return;
      }
      if (menuOpen) {
        if (e.code === 'ArrowDown') {
          e.preventDefault();
          onPlayTone?.('tickList');
          setMenuFocus((i) => (i + 1) % 7);
        } else if (e.code === 'ArrowUp') {
          e.preventDefault();
          onPlayTone?.('tickList');
          setMenuFocus((i) => (i + 6) % 7);
        } else if (e.code === 'Enter' || e.code === 'KeyK') {
          e.preventDefault();
          executeMenuAction(menuFocus);
        } else if (e.key === 'b' || e.key === 'B') {
          e.preventDefault();
          onPlayTone?.('back');
          setMenuOpen(false);
        }
        return;
      }

      const mapped = codeToButton.get(e.code);
      if (mapped) {
        e.preventDefault();
        setPressedButtons((prev) => {
          if (prev.has(mapped)) return prev;
          const next = new Set(prev);
          next.add(mapped);
          return next;
        });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === captureCode || e.code === 'PrintScreen') {
        e.preventDefault();
        handleCaptureUpRef.current();
        return;
      }
      const mapped = codeToButton.get(e.code);
      if (mapped) {
        setPressedButtons((prev) => {
          if (!prev.has(mapped)) return prev;
          const next = new Set(prev);
          next.delete(mapped);
          return next;
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller.keyBindings, getSnapshot, menuFocus, menuOpen, onSuspendHome]);

  useEffect(() => {
    return () => {
      if (oscRef.current) {
        try {
          oscRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (gainRef.current && audioCtxRef.current) {
      gainRef.current.gain.setTargetAtTime(
        (settings.audioVolume / 100) * 0.1,
        audioCtxRef.current.currentTime,
        0.02,
      );
    }
  }, [settings.audioVolume]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let fpsAccumulator = 0;
    let framesInSecond = 0;
    let prevHomePressed = false;
    let prevPlusPressed = false;
    let prevCapturePressed = false;

    const render = (now: number) => {
      const dtMs = Math.min(50, now - lastTs);
      const dt = dtMs * 0.001;
      lastTs = now;

      const gp = readGamepadButtons(
        controller.leftStickDeadzone ?? controller.deadzonePercent,
        controller.gamepadLayout,
        controller.rightStickDeadzone ?? controller.deadzonePercent,
        controller.triggerDeadzone ?? controller.deadzonePercent,
      );
      gamepadPressedRef.current = gp.buttons;
      stickRef.current = { x: gp.stickX, y: gp.stickY };

      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const activePad = Array.from(pads).find((p) => p && p.connected);
      const homeDown = Boolean(activePad?.buttons[16]?.pressed);
      const plusDown = Boolean(activePad?.buttons[9]?.pressed);
      const capDown = Boolean(activePad?.buttons[17]?.pressed || activePad?.buttons[18]?.pressed);

      // Physical Switch/Xbox HOME button immediately suspends game to Switch 2 HOME Menu
      if (homeDown && !prevHomePressed) {
        prevHomePressed = true;
        triggerSuspendHome();
        return;
      }
      if (plusDown && !prevPlusPressed) {
        setMenuOpen((o) => !o);
        setMenuFocus(0);
      }
      if (capDown && !prevCapturePressed) {
        prevCapturePressed = true;
        handleCaptureDownRef.current();
      } else if (!capDown && prevCapturePressed) {
        prevCapturePressed = false;
        handleCaptureUpRef.current();
      }
      prevHomePressed = homeDown;
      prevPlusPressed = plusDown;

      const isBtn = (b: SwitchButton) =>
        pressedRef.current.has(b) || gamepadPressedRef.current.has(b);

      const st = gameStateRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      if (!menuOpen && !exitingRef.current) {
        st.tick += dt;
        framesInSecond++;
        fpsAccumulator += dtMs;
        if (fpsAccumulator >= 500) {
          const measuredFps = Math.min(
            settings.maxFpsLimit,
            Math.round((framesInSecond * 1000) / fpsAccumulator),
          );
          setFps(measuredFps);
          setFrameTimeMs(Number((fpsAccumulator / Math.max(1, framesInSecond)).toFixed(1)));
          st.frameCounter += framesInSecond;
          fpsAccumulator = 0;
          framesInSecond = 0;
        }

        if (st.hitFlash > 0) {
          st.hitFlash = Math.max(0, st.hitFlash - dt * 2.4);
        }
        if (shootCooldownRef.current > 0) {
          shootCooldownRef.current = Math.max(0, shootCooldownRef.current - dt);
        }

        const dirX =
          (isBtn('DRight') ? 1 : 0) - (isBtn('DLeft') ? 1 : 0) ||
          (Math.abs(stickRef.current.x) > 0.15 ? stickRef.current.x : 0);
        const dirY =
          (isBtn('DDown') ? 1 : 0) - (isBtn('DUp') ? 1 : 0) ||
          (Math.abs(stickRef.current.y) > 0.15 ? stickRef.current.y : 0);

        const actionA = isBtn('A');
        const justPressedA = actionA && !prevActionARef.current;
        prevActionARef.current = actionA;

        // Genre-specific real playable simulation loop
        if (genre === 'kart') {
          const turbo = isBtn('A') || isBtn('R');
          const brake = isBtn('B');
          const targetSpeed = turbo ? 360 : brake ? 105 : 220 + st.level * 14;
          st.speed += (targetSpeed - st.speed) * Math.min(1, dt * 4);
          st.scroll = (st.scroll + st.speed * dt) % 1000;

          st.vx = st.vx * 0.8 + dirX * 340 * 0.2;
          st.playerX = Math.max(-210, Math.min(210, st.playerX + st.vx * dt));

          st.spawnTimer -= dt;
          if (st.spawnTimer <= 0) {
            st.spawnTimer = Math.max(0.32, 0.78 - st.level * 0.04);
            const r = Math.random();
            const laneOffset = (Math.random() - 0.5) * 340;
            const kind: PlayableEntity['kind'] =
              r < 0.45 ? 'coin' : r < 0.62 ? 'boost' : 'hazard';
            st.entities.push({
              x: laneOffset,
              y: 0.03,
              vx: 0,
              vy: 1,
              kind,
              radius: kind === 'hazard' ? 28 : 20,
              active: true,
            });
          }

          for (const ent of st.entities) {
            if (!ent.active) continue;
            ent.y += (st.speed / 250) * dt * (0.45 + ent.y * 1.65);
            if (ent.y >= 0.84 && ent.y <= 0.98) {
              const screenEx = cx + ent.x * (0.22 + ent.y * 0.95);
              const playerScreenX = cx + st.playerX;
              if (Math.abs(screenEx - playerScreenX) < 38 + ent.radius * 0.6) {
                ent.active = false;
                if (ent.kind === 'coin') {
                  st.score += 100;
                  playGameBlip('coin');
                } else if (ent.kind === 'boost') {
                  st.score += 150;
                  st.speed = 420;
                  playGameBlip('boost');
                } else {
                  st.score = Math.max(0, st.score - 50);
                  st.speed = 110;
                  st.hitFlash = 1;
                  playGameBlip('hit');
                }
              }
            }
            if (ent.y > 1.15) ent.active = false;
          }
        } else if (genre === 'shooter') {
          st.scroll = (st.scroll + 150 * dt) % 1000;
          st.vx = st.vx * 0.82 + dirX * 340 * 0.18;
          st.vy = st.vy * 0.82 + dirY * 280 * 0.18;
          st.playerX = Math.max(-390, Math.min(390, st.playerX + st.vx * dt));
          st.playerY = Math.max(-180, Math.min(185, st.playerY + st.vy * dt));

          if ((isBtn('A') || isBtn('R')) && shootCooldownRef.current <= 0) {
            shootCooldownRef.current = 0.15;
            st.entities.push({
              x: st.playerX,
              y: st.playerY - 26,
              vx: 0,
              vy: -580,
              kind: 'bolt',
              radius: 7,
              active: true,
            });
            playGameBlip('shoot');
          }

          st.spawnTimer -= dt;
          if (st.spawnTimer <= 0) {
            st.spawnTimer = Math.max(0.32, 0.85 - st.level * 0.05);
            const isCoin = Math.random() < 0.35;
            st.entities.push({
              x: (Math.random() - 0.5) * 760,
              y: -280,
              vx: (Math.random() - 0.5) * 60,
              vy: 145 + st.level * 18,
              kind: isCoin ? 'coin' : 'hazard',
              radius: isCoin ? 15 : 22,
              active: true,
            });
          }

          for (const ent of st.entities) {
            if (!ent.active) continue;
            ent.x += ent.vx * dt;
            ent.y += ent.vy * dt;

            if (ent.kind === 'bolt') {
              for (const target of st.entities) {
                if (
                  target.active &&
                  target.kind === 'hazard' &&
                  Math.hypot(target.x - ent.x, target.y - ent.y) < target.radius + 10
                ) {
                  target.active = false;
                  ent.active = false;
                  st.score += 150;
                  playGameBlip('boost');
                  break;
                }
              }
            } else {
              const dist = Math.hypot(ent.x - st.playerX, ent.y - st.playerY);
              if (dist < ent.radius + 22) {
                ent.active = false;
                if (ent.kind === 'coin') {
                  st.score += 100;
                  playGameBlip('coin');
                } else {
                  st.score = Math.max(0, st.score - 50);
                  st.hitFlash = 1;
                  playGameBlip('hit');
                }
              }
            }

            if (ent.y < -320 || ent.y > 320) ent.active = false;
          }
        } else {
          // Platform / Odyssey Dash
          const dash = isBtn('B') || isBtn('X');
          const moveSpeed = dash ? 360 : 250;
          st.scroll = (st.scroll + (dash ? 310 : 210 + st.level * 14) * dt) % 1000;
          st.vx = st.vx * 0.8 + dirX * moveSpeed * 0.2;
          st.playerX = Math.max(-360, Math.min(360, st.playerX + st.vx * dt));

          const jumpTrigger = justPressedA || (isBtn('DUp') && st.playerY >= 119);
          if (jumpTrigger && jumpsUsedRef.current < 2) {
            st.vy = -510;
            jumpsUsedRef.current += 1;
            playGameBlip('jump');
          }

          st.vy += 1280 * dt;
          st.playerY += st.vy * dt;
          if (st.playerY >= 120) {
            st.playerY = 120;
            st.vy = 0;
            jumpsUsedRef.current = 0;
          }

          st.spawnTimer -= dt;
          if (st.spawnTimer <= 0) {
            st.spawnTimer = Math.max(0.45, 0.95 - st.level * 0.04);
            const isCoin = Math.random() < 0.56;
            st.entities.push({
              x: 500,
              y: isCoin ? 45 - Math.random() * 115 : 124,
              vx: -(230 + st.level * 18),
              vy: 0,
              kind: isCoin ? 'coin' : 'hazard',
              radius: isCoin ? 16 : 22,
              active: true,
            });
          }

          for (const ent of st.entities) {
            if (!ent.active) continue;
            ent.x += ent.vx * dt;
            const dist = Math.hypot(ent.x - st.playerX, ent.y - st.playerY);
            if (dist < ent.radius + 22) {
              ent.active = false;
              if (ent.kind === 'coin') {
                st.score += 100;
                playGameBlip('coin');
              } else {
                st.score = Math.max(0, st.score - 50);
                st.hitFlash = 1;
                playGameBlip('hit');
              }
            }
            if (ent.x < -540) ent.active = false;
          }
        }

        st.entities = st.entities.filter((e) => e.active).slice(-48);
        if (st.score > st.bestScore) st.bestScore = st.score;
        st.level = 1 + Math.floor(st.score / 800);
      }

      // === RENDER SCENE ===
      ctx.fillStyle = '#090B10';
      ctx.fillRect(0, 0, w, h);

      if (coverImgRef.current) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        const scale = 1.06 + Math.sin(st.tick * 0.35) * 0.015;
        const dw = w * scale;
        const dh = h * scale;
        ctx.drawImage(
          coverImgRef.current,
          (w - dw) / 2 - st.playerX * 0.08,
          (h - dh) / 2 - st.playerY * 0.06,
          dw,
          dh,
        );
        ctx.restore();
      }

      const grad = ctx.createRadialGradient(cx, cy, h * 0.14, cx, cy, w * 0.74);
      grad.addColorStop(0, 'rgba(8,10,16,0.22)');
      grad.addColorStop(1, 'rgba(5,7,11,0.9)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const accent = activeGame.accentColor || '#34D2FF';

      if (genre === 'kart') {
        const hy = cy - 22;
        ctx.fillStyle = 'rgba(18, 22, 34, 0.86)';
        ctx.beginPath();
        ctx.moveTo(cx - 80, hy);
        ctx.lineTo(cx + 80, hy);
        ctx.lineTo(cx + 420, h);
        ctx.lineTo(cx - 420, h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 80, hy);
        ctx.lineTo(cx - 420, h);
        ctx.moveTo(cx + 80, hy);
        ctx.lineTo(cx + 420, h);
        ctx.stroke();

        // Moving dashed road lines
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 10; i++) {
          const p = ((i / 10 + (st.scroll / 220) % 1) % 1);
          const y1 = hy + p * p * (h - hy);
          const y2 = hy + Math.min(1, p + 0.04) * Math.min(1, p + 0.04) * (h - hy);
          ctx.beginPath();
          ctx.moveTo(cx, y1);
          ctx.lineTo(cx, y2);
          ctx.stroke();
        }

        // Entities sorted back to front
        const sorted = [...st.entities].sort((a, b) => a.y - b.y);
        for (const ent of sorted) {
          const t = Math.max(0.02, ent.y);
          const ey = hy + t * t * (h - hy);
          const ex = cx + ent.x * (0.22 + t * 0.95);
          const r = ent.radius * (0.28 + t * 0.95);

          if (ent.kind === 'coin') {
            ctx.fillStyle = '#FFD166';
            ctx.beginPath();
            ctx.arc(ex, ey - r * 0.5, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (ent.kind === 'boost') {
            ctx.fillStyle = '#00E5FF';
            ctx.beginPath();
            ctx.roundRect(ex - r, ey - r * 0.4, r * 2, r * 0.8, 6);
            ctx.fill();
          } else {
            ctx.fillStyle = '#FF4554';
            ctx.beginPath();
            ctx.roundRect(ex - r, ey - r * 0.8, r * 2, r * 1.1, 6);
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }

        // Player Kart
        const kx = cx + st.playerX;
        const ky = h - 76;
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(st.vx * 0.0008);
        if (isBtn('A') || isBtn('R')) {
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.ellipse(0, 26, 12, 16 + Math.sin(st.tick * 40) * 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(-26, -16, 52, 34, 10);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(-18, -10, 36, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.fillRect(-31, -12, 8, 12);
        ctx.fillRect(23, -12, 8, 12);
        ctx.fillRect(-31, 4, 8, 14);
        ctx.fillRect(23, 4, 8, 14);
        ctx.restore();
      } else if (genre === 'shooter') {
        // Scrolling starfield grid
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        for (let i = 0; i < 28; i++) {
          const sx = ((i * 197) % w);
          const sy = ((i * 113 + st.scroll * (0.8 + (i % 3) * 0.4)) % h);
          ctx.fillRect(sx, sy, 2.5, 2.5);
        }

        for (const ent of st.entities) {
          const ex = cx + ent.x;
          const ey = cy + ent.y;
          if (ent.kind === 'bolt') {
            ctx.fillStyle = '#4DC3FF';
            ctx.beginPath();
            ctx.roundRect(ex - 3, ey - 11, 6, 22, 3);
            ctx.fill();
          } else if (ent.kind === 'coin') {
            ctx.fillStyle = '#FFD166';
            ctx.beginPath();
            ctx.arc(ex, ey, ent.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            ctx.fillStyle = '#FF4554';
            ctx.beginPath();
            ctx.moveTo(ex, ey + ent.radius);
            ctx.lineTo(ex - ent.radius, ey - ent.radius * 0.7);
            ctx.lineTo(ex + ent.radius, ey - ent.radius * 0.7);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }

        // Player Starfighter
        const sx = cx + st.playerX;
        const sy = cy + st.playerY;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(24, 18);
        ctx.lineTo(0, 10);
        ctx.lineTo(-24, 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(10, 8);
        ctx.lineTo(-10, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        // Platform / Odyssey floor
        const groundY = cy + 144;
        ctx.fillStyle = 'rgba(20, 26, 40, 0.9)';
        ctx.fillRect(0, groundY, w, h - groundY);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(w, groundY);
        ctx.stroke();

        // Moving floor markers
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 16; i++) {
          const mx = ((i * 80 - (st.scroll % 80)) + w) % w;
          ctx.beginPath();
          ctx.moveTo(mx, groundY);
          ctx.lineTo(mx - 28, h);
          ctx.stroke();
        }

        for (const ent of st.entities) {
          const ex = cx + ent.x;
          const ey = cy + ent.y;
          if (ent.kind === 'coin') {
            ctx.fillStyle = '#FFD166';
            ctx.beginPath();
            ctx.arc(ex, ey, ent.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            ctx.fillStyle = '#FF4554';
            ctx.beginPath();
            ctx.roundRect(ex - ent.radius, ey - ent.radius, ent.radius * 2, ent.radius * 2, 6);
            ctx.fill();
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }

        // Player Character Box / Emblem
        const px = cx + st.playerX;
        const py = cy + st.playerY;
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(-22, -22, 44, 44, 10);
        ctx.fill();
        if (coverImgRef.current) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(-19, -19, 38, 38, 8);
          ctx.clip();
          ctx.drawImage(coverImgRef.current, -19, -19, 38, 38);
          ctx.restore();
        } else {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.roundRect(-17, -17, 34, 34, 7);
          ctx.fill();
        }
        ctx.restore();
      }

      if (st.hitFlash > 0) {
        ctx.fillStyle = `rgba(255, 69, 84, ${st.hitFlash * 0.28})`;
        ctx.fillRect(0, 0, w, h);
      }

      // In-Game Score & Controls Bar
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.roundRect(22, h - 68, 330, 50, 12);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${activeGame.title}`, 34, h - 46);

      ctx.fillStyle = '#4DC3FF';
      ctx.font = '700 12px monospace';
      const controlHint =
        genre === 'kart'
          ? `PONTOS ${st.score} · ${Math.round(st.speed)} km/h · A Turbo`
          : genre === 'shooter'
            ? `PONTOS ${st.score} · NV ${st.level} · A Atirar`
            : `PONTOS ${st.score} · NV ${st.level} · A Pular`;
      ctx.fillText(controlHint, 34, h - 27);

      if (oscRef.current && audioCtxRef.current) {
        const targetFreq = isBtn('A')
          ? 440
          : isBtn('B')
            ? 330
            : isBtn('X')
              ? 523.25
              : 220;
        oscRef.current.frequency.setTargetAtTime(targetFreq, audioCtxRef.current.currentTime, 0.03);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    activeGame,
    activeDriver.name,
    controller.deadzonePercent,
    controller.leftStickDeadzone,
    controller.rightStickDeadzone,
    controller.triggerDeadzone,
    controller.gamepadLayout,
    genre,
    getSnapshot,
    menuOpen,
    triggerSuspendHome,
    playGameBlip,
    settings.dockedMode,
    settings.maxFpsLimit,
    settings.upscaler,
  ]);

  const handleTouchButton = (btn: SwitchButton, down: boolean) => {
    setPressedButtons((prev) => {
      const next = new Set(prev);
      if (down) next.add(btn);
      else next.delete(btn);
      return next;
    });
  };

  const quickMenuItems = [
    { label: 'Continuar Jogo', icon: Play, value: '' },
    { label: 'Minimizar para HOME', icon: Minimize2, value: 'Suspender' },
    { label: 'Capturar Tela', icon: Camera, value: '' },
    {
      label: 'Modo de Exibição',
      icon: settings.dockedMode ? Monitor : Smartphone,
      value: settings.dockedMode ? 'Dock 1080p' : 'Portátil',
    },
    {
      label: 'Áudio Core',
      icon: audioActive ? Volume2 : VolumeX,
      value: audioActive ? 'Ativo' : 'Desligado',
    },
    { label: 'Reiniciar Software', icon: RotateCcw, value: '' },
    { label: 'Fechar Software', icon: Home, value: 'Encerrar' },
  ];

  return (
    <div
      className={`relative flex-1 w-full h-full overflow-hidden bg-black text-white ${
        isExitingToHome ? 'game-exit-anim' : 'launch-curtain-anim'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={960}
        height={540}
        className="h-full w-full object-cover"
      />

      {captureFlash && <div className="pointer-events-none absolute inset-0 bg-white/55" />}

      {/* Minimal Top-Left Switch 2 Performance Corner */}
      {settings.showPerfOverlay && !menuOpen && (
        <div className="pointer-events-none absolute top-3.5 left-4 rounded-xl bg-black/65 px-3 py-1.5 font-mono text-[13px] font-bold text-white tabular-nums backdrop-blur-md">
          <span className="text-[#52CAFF]">{fps} FPS</span>
          <span className="mx-2 text-white/35">|</span>
          <span>{frameTimeMs} ms</span>
        </div>
      )}

      {/* Active-only Recording Status + Pause (+) in Top-Right */}
      {!menuOpen && (
        <div className="absolute top-3.5 right-4 z-20 flex items-center gap-2">
          {(isRecordingClip || captureHoldPct > 0) && (
            <div
              className={`pointer-events-none flex h-9 items-center gap-1.5 rounded-full border px-3 text-white shadow-md backdrop-blur-md ${
                isRecordingClip
                  ? 'border-rose-500 bg-rose-600/85'
                  : 'border-[#52CAFF]/70 bg-black/75'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isRecordingClip ? 'bg-white animate-pulse' : 'bg-[#52CAFF]'
                }`}
              />
              {isRecordingClip ? (
                <span className="font-mono text-[11.5px] font-black tabular-nums">
                  REC {clipSecLeft}s
                </span>
              ) : (
                <span className="font-mono text-[11.5px] font-black text-[#52CAFF] tabular-nums">
                  Gravando em {Math.ceil((5 * (100 - captureHoldPct)) / 100)}s
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onPlayTone?.('select');
              setMenuFocus(0);
              setMenuOpen(true);
            }}
            title="Pausa (+ / Esc)"
            aria-label="Pausa"
            className="sw2-btn-polish flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/70 text-white shadow-md backdrop-blur-md hover:border-[#52CAFF] cursor-pointer"
          >
            <Pause className="h-5 w-5 text-[#52CAFF]" />
          </button>
        </div>
      )}

      {/* Optional Translucent On-Screen Joy-Con Overlay */}
      {controller.onScreenControls && !menuOpen && (
        <>
          <div className="absolute bottom-14 left-5 z-10 grid grid-cols-3 gap-1.5 opacity-85">
            <div />
            <button
              type="button"
              onPointerDown={() => handleTouchButton('DUp', true)}
              onPointerUp={() => handleTouchButton('DUp', false)}
              onPointerLeave={() => handleTouchButton('DUp', false)}
              className={`h-11 w-11 rounded-full bg-black/65 text-sm font-extrabold backdrop-blur-sm cursor-pointer ${
                pressedButtons.has('DUp') ? 'ring-2 ring-[#52CAFF] text-[#52CAFF]' : ''
              }`}
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => handleTouchButton('DLeft', true)}
              onPointerUp={() => handleTouchButton('DLeft', false)}
              onPointerLeave={() => handleTouchButton('DLeft', false)}
              className={`h-11 w-11 rounded-full bg-black/65 text-sm font-extrabold backdrop-blur-sm cursor-pointer ${
                pressedButtons.has('DLeft') ? 'ring-2 ring-[#52CAFF] text-[#52CAFF]' : ''
              }`}
            >
              ◀
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => handleTouchButton('DRight', true)}
              onPointerUp={() => handleTouchButton('DRight', false)}
              onPointerLeave={() => handleTouchButton('DRight', false)}
              className={`h-11 w-11 rounded-full bg-black/65 text-sm font-extrabold backdrop-blur-sm cursor-pointer ${
                pressedButtons.has('DRight') ? 'ring-2 ring-[#52CAFF] text-[#52CAFF]' : ''
              }`}
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => handleTouchButton('DDown', true)}
              onPointerUp={() => handleTouchButton('DDown', false)}
              onPointerLeave={() => handleTouchButton('DDown', false)}
              className={`h-11 w-11 rounded-full bg-black/65 text-sm font-extrabold backdrop-blur-sm cursor-pointer ${
                pressedButtons.has('DDown') ? 'ring-2 ring-[#52CAFF] text-[#52CAFF]' : ''
              }`}
            >
              ▼
            </button>
            <div />
          </div>

          <div className="absolute bottom-14 right-5 z-10 grid grid-cols-3 gap-1.5 opacity-85">
            <div />
            <button
              type="button"
              onPointerDown={() => handleTouchButton('X', true)}
              onPointerUp={() => handleTouchButton('X', false)}
              onPointerLeave={() => handleTouchButton('X', false)}
              className={`h-11 w-11 rounded-full bg-black/65 text-sm font-extrabold backdrop-blur-sm cursor-pointer ${
                pressedButtons.has('X') ? 'ring-2 ring-[#52CAFF] text-[#52CAFF]' : ''
              }`}
            >
              X
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => handleTouchButton('Y', true)}
              onPointerUp={() => handleTouchButton('Y', false)}
              onPointerLeave={() => handleTouchButton('Y', false)}
              className={`h-11 w-11 rounded-full bg-black/65 text-sm font-extrabold backdrop-blur-sm cursor-pointer ${
                pressedButtons.has('Y') ? 'ring-2 ring-[#52CAFF] text-[#52CAFF]' : ''
              }`}
            >
              Y
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => handleTouchButton('A', true)}
              onPointerUp={() => handleTouchButton('A', false)}
              onPointerLeave={() => handleTouchButton('A', false)}
              className={`h-11 w-11 rounded-full bg-black/65 text-sm font-extrabold backdrop-blur-sm cursor-pointer ${
                pressedButtons.has('A') ? 'ring-2 ring-[#52CAFF] text-[#52CAFF]' : ''
              }`}
            >
              A
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => handleTouchButton('B', true)}
              onPointerUp={() => handleTouchButton('B', false)}
              onPointerLeave={() => handleTouchButton('B', false)}
              className={`h-11 w-11 rounded-full bg-black/65 text-sm font-extrabold backdrop-blur-sm cursor-pointer ${
                pressedButtons.has('B') ? 'ring-2 ring-[#52CAFF] text-[#52CAFF]' : ''
              }`}
            >
              B
            </button>
            <div />
          </div>
        </>
      )}

      {/* Nintendo Switch 2 In-Game Quick Menu Overlay (synced with active OS theme) */}
      {menuOpen && (
        <div className="ov-anim absolute inset-0 z-30 flex flex-col bg-[var(--bg)]/95 px-5 py-3.5 text-[var(--text)] backdrop-blur-xl sm:px-8">
          <div className="flex items-center justify-between border-b border-[var(--divider)] pb-2.5 shrink-0">
            <div className="flex items-center gap-3">
              <div className="h-6 w-1.5 rounded-[2px] bg-[var(--accent)]" />
              <span className="text-[19px] sm:text-[21px] font-extrabold">
                Menu do Jogo
              </span>
            </div>
          </div>

          <div className="flex flex-1 flex-col sm:flex-row items-center gap-5 overflow-hidden py-2">
            <div className="hidden sm:flex w-[32%] flex-col items-center justify-center gap-2.5 text-center">
              <div className="sw2-ring-card rounded-[14px] bg-white p-[2.5px]">
                <div
                  className="relative h-28 w-28 overflow-hidden rounded-[11.5px]"
                  style={{ background: activeGame.bgGradient || '#00a8e8' }}
                >
                  {activeGame.coverUrl && (
                    <img
                      src={activeGame.coverUrl}
                      alt={activeGame.title}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
              </div>
              <p className="text-[16px] font-extrabold text-[var(--text)]">{activeGame.title}</p>
              <p className="font-mono text-[13px] font-bold text-[var(--accent)]">
                {gameStateRef.current.score} pts · Nível {gameStateRef.current.level}
              </p>
              <p className="font-mono text-[12px] font-bold text-[var(--muted)]">
                {fps} FPS · {activeDriver.name}
              </p>
            </div>

            <div className="flex w-full flex-1 flex-col gap-2.5 overflow-y-auto px-3 py-2 max-h-full">
              {quickMenuItems.map((item, idx) => {
                const Icon = item.icon;
                const focused = menuFocus === idx;
                return (
                  <button
                    key={item.label}
                    ref={(el) => {
                      menuItemRefs.current[idx] = el;
                    }}
                    type="button"
                    onMouseEnter={() => setMenuFocus(idx)}
                    onClick={() => {
                      setMenuFocus(idx);
                      executeMenuAction(idx);
                    }}
                    style={{ animationDelay: `${idx * 24}ms` }}
                    className={`sw2-stagger sw2-btn-polish flex items-center justify-between gap-3 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3 text-left cursor-pointer ${
                      focused ? 'sw2-ring-row' : 'hover:bg-[var(--surface-2)]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Icon className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                      <span className="truncate text-[15.5px] sm:text-[16.5px] font-extrabold text-[var(--text)]">
                        {item.label}
                      </span>
                    </div>
                    {item.value && (
                      <span className="shrink-0 text-[13.5px] font-extrabold text-[var(--accent)]">
                        {item.value}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--divider)] pt-2.5 text-[13.5px] font-bold text-[var(--muted)] shrink-0">
            <span>H: Minimizar para HOME</span>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  onPlayTone?.('back');
                  setMenuOpen(false);
                }}
                className="sw2-btn-polish flex items-center gap-1.5 font-bold text-[var(--text)] hover:text-[var(--accent)] cursor-pointer"
              >
                <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12px] font-black leading-none text-[var(--bg)]">
                  B
                </span>
                <span>Continuar</span>
              </button>
              <button
                type="button"
                onClick={() => executeMenuAction(menuFocus)}
                className="sw2-btn-polish flex items-center gap-1.5 font-bold text-[var(--text)] hover:text-[var(--accent)] cursor-pointer"
              >
                <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12px] font-black leading-none text-[var(--bg)]">
                  A
                </span>
                <span>OK</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
