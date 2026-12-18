import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AVATARS, BG_COLORS, CONTROLLER_MODES } from './data/avatarsAndPalette';
import { CNX_TRANSLATIONS } from './data/cnxTranslations';
import {
  DEFAULT_CONTROLLER,
  DEFAULT_SETTINGS,
  DEFAULT_USER_PROFILES,
  SWITCH2_LAUNCH_LIBRARY,
} from './data/switch2Catalog';
import { GamepadNavAction, useGamepadNavigation } from './hooks/useGamepad';
import {
  ActiveModal,
  AlbumCapture,
  ControllerConfig,
  EmulatorSettings,
  GameEntry,
  GameGroup,
  KeyboardRequest,
  RomModItem,
  SuspendedGameState,
  SystemArchiveState,
  SystemDockId,
  UserProfile,
} from './types/skyzu';
import { downloadInConsolePackage } from './utils/cnxUtils';
import { parseSwitchRomFile } from './utils/romParser';
import { setSwitchSfxVolume, SwitchSfxKind, switchSfx } from './utils/switchSfx';
import { SwitchTopBar } from './components/SwitchTopBar';
import { DOCK_ITEMS, SwitchHomeScreen } from './components/SwitchHomeScreen';
import { SwitchSystemModals } from './components/SwitchSystemModals';
import { SwitchKeyboardModal } from './components/SwitchKeyboardModal';
import { SwitchWallpaperLayer } from './components/SwitchWallpaperLayer';
import {
  CloseSoftwareModal,
  SwitchBootSplash,
  UserSelectModal,
} from './components/SwitchLaunchModals';
import { EmulationView } from './components/EmulationView';

const STORAGE_KEYS = {
  settings: 'skyzu.ns2.settings.v2',
  controller: 'skyzu.ns2.controller.v2',
  importedGames: 'skyzu.ns2.imported.v2',
  favorites: 'skyzu.ns2.favorites.v2',
  album: 'skyzu.ns2.album.v2',
  profiles: 'skyzu.ns2.profiles.v2',
  profileId: 'skyzu.ns2.profileId.v2',
  gameMods: 'skyzu.ns2.gamemods.v2',
  cnxTranslations: 'skyzu.ns2.cnx.v2',
  gameGroups: 'skyzu.ns2.groups.v2',
  systemArchives: 'skyzu.ns2.archives.v2',
};

const DEFAULT_ARCHIVES: SystemArchiveState = {
  prodKeysLoaded: false,
  prodKeysFileName: null,
  prodKeysCount: 0,
  titleKeysLoaded: false,
  titleKeysFileName: null,
  firmwareVersion: '20.0.1 (Switch 2)',
  firmwareFileName: null,
  firmwareInstalledAt: null,
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function App() {
  const consoleRootRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const [settings, setSettings] = useState<EmulatorSettings>(() =>
    loadStored(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  );
  const [controller, setController] = useState<ControllerConfig>(() => {
    const stored = loadStored(STORAGE_KEYS.controller, DEFAULT_CONTROLLER);
    const leftDz = stored.leftStickDeadzone ?? stored.deadzonePercent ?? DEFAULT_CONTROLLER.leftStickDeadzone;
    return {
      ...stored,
      deadzonePercent: leftDz,
      leftStickDeadzone: leftDz,
      rightStickDeadzone: stored.rightStickDeadzone ?? leftDz,
      triggerDeadzone: stored.triggerDeadzone ?? DEFAULT_CONTROLLER.triggerDeadzone,
      keyBindings: {
        ...DEFAULT_CONTROLLER.keyBindings,
        ...(stored.keyBindings ?? {}),
      },
    };
  });
  const [profiles, setProfiles] = useState<UserProfile[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.profiles);
      return raw ? (JSON.parse(raw) as UserProfile[]) : DEFAULT_USER_PROFILES;
    } catch {
      return DEFAULT_USER_PROFILES;
    }
  });
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.profileId) ?? DEFAULT_USER_PROFILES[0].id;
    } catch {
      return DEFAULT_USER_PROFILES[0].id;
    }
  });

  const [importedGames, setImportedGames] = useState<GameEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.importedGames);
      return raw ? (JSON.parse(raw) as GameEntry[]) : [];
    } catch {
      return [];
    }
  });

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.favorites);
      return raw ? (JSON.parse(raw) as string[]) : ['ns2-kart-world', 'ns2-sky-kingdom'];
    } catch {
      return ['ns2-kart-world'];
    }
  });

  const [installedCnxIds, setInstalledCnxIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.cnxTranslations);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [gameModsMap, setGameModsMap] = useState<
    Record<string, { updates?: RomModItem[]; mods?: RomModItem[] }>
  >(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.gameMods);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [album, setAlbum] = useState<AlbumCapture[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.album);
      return raw ? (JSON.parse(raw) as AlbumCapture[]) : [];
    } catch {
      return [];
    }
  });

  const [gameGroups, setGameGroups] = useState<GameGroup[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.gameGroups);
      return raw ? (JSON.parse(raw) as GameGroup[]) : [];
    } catch {
      return [];
    }
  });

  const [systemArchives, setSystemArchives] = useState<SystemArchiveState>(() =>
    loadStored(STORAGE_KEYS.systemArchives, DEFAULT_ARCHIVES),
  );

  const games: GameEntry[] = useMemo(
    () =>
      [...importedGames, ...SWITCH2_LAUNCH_LIBRARY].map((g) => {
        const override = gameModsMap[g.id];
        return {
          ...g,
          favorite: favoriteIds.includes(g.id),
          virtualCardLoaded: true,
          updates: override?.updates ?? g.updates ?? [],
          mods: override?.mods ?? g.mods ?? [],
        };
      }),
    [favoriteIds, gameModsMap, importedGames],
  );

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? DEFAULT_USER_PROFILES[0];

  const [focusedZone, setFocusedZone] = useState<'profile' | 'games' | 'dock'>('games');
  const [focusedGameIndex, setFocusedGameIndex] = useState(0);
  const [focusedDockIndex, setFocusedDockIndex] = useState(0);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [keyboardReq, setKeyboardReq] = useState<KeyboardRequest | null>(null);
  const [runningGameId, setRunningGameId] = useState<string | null>(null);
  const [suspendedGame, setSuspendedGame] = useState<SuspendedGameState | null>(null);
  const [pendingLaunchGame, setPendingLaunchGame] = useState<GameEntry | null>(null);
  const [userSelectIdx, setUserSelectIdx] = useState(0);
  const [confirmCloseGame, setConfirmCloseGame] = useState<GameEntry | null>(null);
  const [closeConfirmFocus, setCloseConfirmFocus] = useState<'cancel' | 'close'>('close');
  const [bootingGame, setBootingGame] = useState<GameEntry | null>(null);
  const [exitingGameId, setExitingGameId] = useState<string | null>(null);
  const [executingDockIdx, setExecutingDockIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLandscapeRotated, setIsLandscapeRotated] = useState(false);
  const [navSignal, setNavSignal] = useState<{ seq: number; action: GamepadNavAction } | null>(null);
  const [homeCaptureHoldPct, setHomeCaptureHoldPct] = useState(0);
  const [isRecordingHomeClip, setIsRecordingHomeClip] = useState(false);
  const [recordingSecondsLeft, setRecordingSecondsLeft] = useState(60);

  const seqRef = useRef(0);
  const modalNavHandlerRef = useRef<((action: GamepadNavAction) => void) | null>(null);
  const homeCapHoldIntervalRef = useRef<number | null>(null);
  const homeCapHoldStartRef = useRef<number>(0);
  const homeCapLongTriggeredRef = useRef(false);
  const homeRecorderTimerRef = useRef<number | null>(null);
  const homeRecorderRef = useRef<MediaRecorder | null>(null);
  const coverImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  useEffect(() => {
    const cache = coverImgCacheRef.current;
    const urls = new Set<string>();
    for (const g of games) {
      if (g.coverUrl) urls.add(g.coverUrl);
    }
    for (const av of AVATARS) {
      if (av.src) urls.add(av.src);
    }
    urls.forEach((url) => {
      if (cache.has(url)) return;
      const img = new Image();
      img.onload = () => {
        cache.set(url, img);
      };
      img.src = url;
    });
  }, [games]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.controller, JSON.stringify(controller));
  }, [controller]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
  }, [profiles]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.profileId, activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.importedGames, JSON.stringify(importedGames));
  }, [importedGames]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.cnxTranslations, JSON.stringify(installedCnxIds));
  }, [installedCnxIds]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.gameMods, JSON.stringify(gameModsMap));
  }, [gameModsMap]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.album, JSON.stringify(album));
  }, [album]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.gameGroups, JSON.stringify(gameGroups));
  }, [gameGroups]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.systemArchives, JSON.stringify(systemArchives));
  }, [systemArchives]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  }, []);

  useEffect(() => {
    setSwitchSfxVolume(settings.audioVolume);
  }, [settings.audioVolume]);

  const playTone = useCallback(
    (kind: SwitchSfxKind = 'select') => {
      setSwitchSfxVolume(settings.audioVolume);
      switchSfx.play(settings.uiSoundsEnabled, kind);
    },
    [settings.audioVolume, settings.uiSoundsEnabled],
  );

  const handleToggleFullscreen = useCallback(async () => {
    playTone('select');
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
        const orient = screen.orientation as unknown as { unlock?: () => void };
        orient?.unlock?.();
      } catch {
        // ignore
      }
      setIsFullscreen(false);
      return;
    }

    const target = consoleRootRef.current ?? document.documentElement;
    try {
      await target.requestFullscreen();
      setIsFullscreen(true);
      try {
        const orient = screen.orientation as unknown as {
          lock?: (mode: string) => Promise<void>;
        };
        await orient?.lock?.('landscape');
      } catch {
        // Browsers inside iframes or desktop may reject orientation lock; enable landscape fallback on narrow screens
        if (window.innerHeight > window.innerWidth) {
          setIsLandscapeRotated(true);
        }
      }
    } catch {
      // If iframe blocks requestFullscreen, switch directly to 90° Landscape mode on portrait screens
      if (window.innerHeight > window.innerWidth) {
        setIsLandscapeRotated((v) => !v);
        showToast('Modo Paisagem 90° ativado (bloqueio de Fullscreen pelo navegador)');
      } else {
        showToast('Use o ícone de abrir em nova guia para tela cheia nativa');
      }
    }
  }, [playTone, showToast]);

  const handleToggleLandscapeRotate = useCallback(() => {
    playTone('snap');
    setIsLandscapeRotated((prev) => {
      const next = !prev;
      showToast(next ? 'Modo Paisagem 90° ativado' : 'Orientação normal restaurada');
      return next;
    });
  }, [playTone, showToast]);

  const handleCycleControllerMode = useCallback(() => {
    playTone('select');
    setController((c) => {
      const idx = CONTROLLER_MODES.indexOf(c.profileType);
      const next = CONTROLLER_MODES[(idx + 1) % CONTROLLER_MODES.length];
      return { ...c, profileType: next };
    });
  }, [playTone]);

  const startBootingGame = useCallback(
    (game: GameEntry) => {
      setSuspendedGame(null);
      switchSfx.launch(settings.uiSoundsEnabled);
      setBootingGame(game);
      window.setTimeout(() => {
        setBootingGame(null);
        setRunningGameId(game.id);
      }, 760);
    },
    [settings.uiSoundsEnabled],
  );

  const handleLaunchGame = useCallback(
    (game: GameEntry) => {
      setActiveModal('none');
      if (suspendedGame && suspendedGame.gameId === game.id) {
        switchSfx.resume(settings.uiSoundsEnabled);
        setRunningGameId(game.id);
        return;
      }
      playTone('select');
      const curIdx = Math.max(
        0,
        profiles.findIndex((p) => p.id === activeProfile.id),
      );
      setUserSelectIdx(curIdx);
      setPendingLaunchGame(game);
    },
    [activeProfile.id, playTone, profiles, settings.uiSoundsEnabled, suspendedGame],
  );

  const handleConfirmUserLaunch = useCallback(
    (chosenProfile: UserProfile) => {
      if (!pendingLaunchGame) return;
      const targetGame = pendingLaunchGame;
      setActiveProfileId(chosenProfile.id);
      setPendingLaunchGame(null);
      startBootingGame(targetGame);
    },
    [pendingLaunchGame, startBootingGame],
  );

  const handlePrepareSuspendHome = useCallback(
    (snapshot: SuspendedGameState) => {
      playTone('suspend');
      setExitingGameId(snapshot.gameId);
      const idx = games.findIndex((g) => g.id === snapshot.gameId);
      if (idx >= 0) {
        setFocusedZone('games');
        setFocusedGameIndex(idx);
      }
    },
    [games, playTone],
  );

  const handleSuspendGame = useCallback(
    (snapshot: SuspendedGameState) => {
      setSuspendedGame(snapshot);
      setExitingGameId(null);
      setRunningGameId(null);
      const idx = games.findIndex((g) => g.id === snapshot.gameId);
      if (idx >= 0) {
        setFocusedZone('games');
        setFocusedGameIndex(idx);
      }
    },
    [games],
  );

  const handleCloseSuspendedGame = useCallback(() => {
    playTone('closeSoftware');
    setSuspendedGame(null);
    setRunningGameId(null);
    setConfirmCloseGame(null);
    showToast('Software fechado');
  }, [playTone, showToast]);

  const handleRequestCloseSuspended = useCallback(() => {
    const target = games.find((g) => g.id === suspendedGame?.gameId);
    if (!target) {
      handleCloseSuspendedGame();
      return;
    }
    playTone('select');
    setCloseConfirmFocus('close');
    setConfirmCloseGame(target);
  }, [games, handleCloseSuspendedGame, playTone, suspendedGame]);

  const handleOpenDockItem = useCallback((dockId: SystemDockId) => {
    if (dockId === 'folder') {
      setActiveModal('import');
      return;
    }
    setActiveModal(dockId);
  }, []);

  const renderHomeSnapshotToCanvas = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const sx = w / 960;
      const sy = h / 540;
      ctx.save();
      ctx.scale(sx, sy);

      const isWhite = settings.theme === 'white';
      const themeBg = isWhite
        ? '#EBEBED'
        : settings.theme === 'gray'
          ? '#2B2D33'
          : '#000000';
      const themeFg = isWhite ? '#18181D' : '#FFFFFF';
      const mutedFg = isWhite ? '#5C606A' : '#A1A6B3';

      ctx.fillStyle = themeBg;
      ctx.fillRect(0, 0, 960, 540);

      if (settings.wallpaperPreset && settings.wallpaperPreset !== 'none') {
        const bgGrad = ctx.createRadialGradient(480, 210, 40, 480, 270, 520);
        bgGrad.addColorStop(
          0,
          settings.wallpaperPreset === 'neon'
            ? 'rgba(0,194,255,0.20)'
            : 'rgba(56,146,255,0.16)',
        );
        bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, 960, 540);
      }

      // Top bar: Profile Avatar
      const avUrl = AVATARS[activeProfile.avatarIdx]?.src;
      const avImg = avUrl ? coverImgCacheRef.current.get(avUrl) : undefined;
      ctx.save();
      ctx.beginPath();
      ctx.arc(54, 46, 22, 0, Math.PI * 2);
      ctx.fillStyle = activeProfile.bgColor;
      ctx.fill();
      ctx.clip();
      if (avImg && avImg.complete && avImg.naturalWidth > 0) {
        try {
          ctx.drawImage(avImg, 32, 24, 44, 44);
        } catch {
          // ignore
        }
      }
      ctx.restore();

      ctx.strokeStyle = focusedZone === 'profile' ? '#28DBFF' : 'rgba(255,255,255,0.65)';
      ctx.lineWidth = focusedZone === 'profile' ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(54, 46, 22, 0, Math.PI * 2);
      ctx.stroke();

      // Top-right clock, Wi-Fi & filled battery
      const nowTime = new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      ctx.fillStyle = themeFg;
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(nowTime, 822, 52);

      // Minimal Wi-Fi arc
      ctx.strokeStyle = themeFg;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(848, 52, 13, Math.PI * 1.25, Math.PI * 1.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(848, 52, 8, Math.PI * 1.25, Math.PI * 1.75);
      ctx.stroke();
      ctx.fillStyle = themeFg;
      ctx.beginPath();
      ctx.arc(848, 52, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Battery icon
      ctx.fillStyle = '#34C759';
      ctx.beginPath();
      ctx.roundRect(872, 36, 36, 19, 6);
      ctx.fill();
      ctx.fillStyle = isWhite ? '#A0A4AE' : '#636875';
      ctx.beginPath();
      ctx.roundRect(910, 41, 3.5, 9, 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('100', 890, 49.5);

      // Game Carousel (up to 4 cards visible)
      const visibleCount = Math.min(4, Math.max(1, games.length));
      const startIdx = Math.max(
        0,
        Math.min(focusedGameIndex, Math.max(0, games.length - visibleCount)),
      );
      const cardSize = 186;
      const gap = 18;
      const startX = 62;
      const cardY = 128;

      for (let slot = 0; slot < visibleCount; slot++) {
        const gIdx = startIdx + slot;
        const g = games[gIdx];
        if (!g) break;
        const cx = startX + slot * (cardSize + gap);
        const isCardFocused = focusedZone === 'games' && gIdx === focusedGameIndex;

        if (isCardFocused) {
          ctx.fillStyle = isWhite ? '#0072E5' : '#45E4FF';
          ctx.font = '800 20px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(g.title, cx, cardY - 16, cardSize + 180);

          ctx.save();
          const ringGrad = ctx.createLinearGradient(cx, cardY, cx + cardSize, cardY + cardSize);
          ringGrad.addColorStop(0, '#45E4FF');
          ringGrad.addColorStop(0.5, '#0099FF');
          ringGrad.addColorStop(1, '#2CD9FF');
          ctx.strokeStyle = ringGrad;
          ctx.shadowColor = 'rgba(0, 194, 255, 0.55)';
          ctx.shadowBlur = 16;
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.roundRect(cx - 5, cardY - 5, cardSize + 10, cardSize + 10, 17);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cx, cardY, cardSize, cardSize, 13);
        ctx.fillStyle = g.accentColor || '#0A66E0';
        ctx.fill();
        ctx.clip();

        const cImg = g.coverUrl ? coverImgCacheRef.current.get(g.coverUrl) : undefined;
        if (cImg && cImg.complete && cImg.naturalWidth > 0) {
          try {
            ctx.drawImage(cImg, cx, cardY, cardSize, cardSize);
          } catch {
            // ignore
          }
        }
        const shade = ctx.createLinearGradient(cx, cardY + cardSize * 0.45, cx, cardY + cardSize);
        shade.addColorStop(0, 'rgba(0,0,0,0)');
        shade.addColorStop(1, 'rgba(0,0,0,0.72)');
        ctx.fillStyle = shade;
        ctx.fillRect(cx, cardY, cardSize, cardSize);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(g.title, cx + 12, cardY + cardSize - 14, cardSize - 24);
        ctx.restore();
      }

      // Dock Pill
      const dockItemsCount = DOCK_ITEMS.length;
      const dockW = dockItemsCount * 58 + 30;
      const dockX = (960 - dockW) / 2;
      const dockY = 384;
      ctx.fillStyle = isWhite ? 'rgba(255,255,255,0.82)' : 'rgba(28,31,38,0.88)';
      ctx.beginPath();
      ctx.roundRect(dockX, dockY, dockW, 64, 32);
      ctx.fill();

      const dockColors = ['#0068E0', '#3892FF', '#10B981', '#F59E0B', '#2563EB', '#F97316', '#6B7280'];
      for (let i = 0; i < dockItemsCount; i++) {
        const ix = dockX + 44 + i * 58;
        const iy = dockY + 32;
        if (focusedZone === 'dock' && focusedDockIndex === i) {
          ctx.strokeStyle = '#2CD9FF';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(ix, iy, 24, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = isWhite ? '#F3F4F6' : '#262932';
        ctx.beginPath();
        ctx.arc(ix, iy, 19, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = dockColors[i % dockColors.length];
        ctx.beginPath();
        ctx.arc(ix, iy, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Footer Hints
      ctx.fillStyle = mutedFg;
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(controller.profileType, 48, 506);

      ctx.fillStyle = themeFg;
      ctx.textAlign = 'right';
      ctx.fillText('✕ Fechar   ⊕ Opções   Ⓐ OK', 912, 506);

      ctx.restore();
    },
    [
      activeProfile.avatarIdx,
      activeProfile.bgColor,
      controller.profileType,
      focusedDockIndex,
      focusedGameIndex,
      focusedZone,
      games,
      settings.theme,
      settings.wallpaperPreset,
    ],
  );

  const handleCaptureHomeScreenshot = useCallback(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderHomeSnapshotToCanvas(ctx, 960, 540);
    playTone('shutter');
    const item: AlbumCapture = {
      id: `${Date.now()}`,
      title:
        focusedGameIndex < games.length
          ? `${games[focusedGameIndex].title} (HOME)`
          : 'Menu HOME Switch 2',
      capturedAt: new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      dataUrl: canvas.toDataURL('image/png'),
      mediaType: 'image',
    };
    setAlbum((prev) => [item, ...prev.slice(0, 23)]);
    showToast('Captura salva no Álbum!');
  }, [focusedGameIndex, games, playTone, renderHomeSnapshotToCanvas, showToast]);

  const stopHomeClipRecording = useCallback(() => {
    if (homeRecorderTimerRef.current) {
      window.clearInterval(homeRecorderTimerRef.current);
      homeRecorderTimerRef.current = null;
    }
    if (homeRecorderRef.current && homeRecorderRef.current.state !== 'inactive') {
      try {
        homeRecorderRef.current.stop();
      } catch {
        setIsRecordingHomeClip(false);
      }
    } else {
      setIsRecordingHomeClip(false);
    }
  }, []);

  const startHomeClipRecording = useCallback(() => {
    if (isRecordingHomeClip) {
      stopHomeClipRecording();
      return;
    }
    playTone('snap');
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderHomeSnapshotToCanvas(ctx, 640, 360);

    if (typeof canvas.captureStream === 'function' && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = canvas.captureStream(15);
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType: mime });
        const chunks: BlobPart[] = [];
        const startedAt = Date.now();
        let drawInterval = 0;

        drawInterval = window.setInterval(() => {
          renderHomeSnapshotToCanvas(ctx, 640, 360);
          const sec = Math.floor((Date.now() - startedAt) / 1000);
          ctx.fillStyle = 'rgba(244,63,94,0.9)';
          ctx.beginPath();
          ctx.arc(600, 34, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 14px monospace';
          ctx.fillText(`REC ${sec}s`, 530, 39);
        }, 250);

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          window.clearInterval(drawInterval);
          stream.getTracks().forEach((t) => t.stop());
          const durationSec = Math.max(1, Math.min(60, Math.round((Date.now() - startedAt) / 1000)));
          const blob = new Blob(chunks, { type: 'video/webm' });
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              playTone('shutter');
              const item: AlbumCapture = {
                id: `${Date.now()}`,
                title: 'Gravação HOME (1 min)',
                capturedAt: new Date().toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
                dataUrl: reader.result,
                mediaType: 'video',
                durationSec,
              };
              setAlbum((prev) => [item, ...prev.slice(0, 23)]);
              showToast(`Vídeo (${durationSec}s) salvo no Álbum!`);
            }
          };
          reader.readAsDataURL(blob);
          setIsRecordingHomeClip(false);
          setRecordingSecondsLeft(60);
        };

        homeRecorderRef.current = recorder;
        recorder.start(500);
        setIsRecordingHomeClip(true);
        setRecordingSecondsLeft(60);
        showToast('Gravando clipe (até 1 min)...');

        homeRecorderTimerRef.current = window.setInterval(() => {
          const left = Math.max(0, 60 - Math.floor((Date.now() - startedAt) / 1000));
          setRecordingSecondsLeft(left);
          if (left <= 0) {
            stopHomeClipRecording();
          }
        }, 500);
        return;
      } catch {
        // fallback below
      }
    }
    handleCaptureHomeScreenshot();
  }, [
    handleCaptureHomeScreenshot,
    isRecordingHomeClip,
    playTone,
    renderHomeSnapshotToCanvas,
    showToast,
    stopHomeClipRecording,
  ]);

  const handleHomeCaptureDown = useCallback(() => {
    if (isRecordingHomeClip) {
      stopHomeClipRecording();
      return;
    }
    if (homeCapHoldIntervalRef.current) return;
    homeCapLongTriggeredRef.current = false;
    homeCapHoldStartRef.current = Date.now();
    setHomeCaptureHoldPct(5);
    homeCapHoldIntervalRef.current = window.setInterval(() => {
      const elapsed = Date.now() - homeCapHoldStartRef.current;
      const pct = Math.min(100, (elapsed / 5000) * 100);
      setHomeCaptureHoldPct(pct);
      if (elapsed >= 5000) {
        if (homeCapHoldIntervalRef.current) {
          window.clearInterval(homeCapHoldIntervalRef.current);
          homeCapHoldIntervalRef.current = null;
        }
        homeCapLongTriggeredRef.current = true;
        setHomeCaptureHoldPct(0);
        startHomeClipRecording();
      }
    }, 80);
  }, [isRecordingHomeClip, startHomeClipRecording, stopHomeClipRecording]);

  const handleHomeCaptureUp = useCallback(() => {
    if (homeCapHoldIntervalRef.current) {
      window.clearInterval(homeCapHoldIntervalRef.current);
      homeCapHoldIntervalRef.current = null;
    }
    const hadStart = homeCapHoldStartRef.current > 0;
    homeCapHoldStartRef.current = 0;
    setHomeCaptureHoldPct(0);
    if (hadStart && !homeCapLongTriggeredRef.current && !isRecordingHomeClip) {
      handleCaptureHomeScreenshot();
    }
  }, [handleCaptureHomeScreenshot, isRecordingHomeClip]);

  const handleImportSystemArchive = useCallback(
    async (kind: 'keys' | 'firmware' | 'saves', files: FileList | null) => {
      if (!files || files.length === 0) return;
      const file = files[0];
      if (kind === 'keys') {
        const text = await file.text().catch(() => '');
        const lines = text
          .split(/\r?\n/)
          .filter((l) => l.trim() && !l.trim().startsWith(';') && l.includes('=')).length;
        const isTitle = file.name.toLowerCase().includes('title');
        playTone('snap');
        setSystemArchives((prev) => ({
          ...prev,
          ...(isTitle
            ? { titleKeysLoaded: true, titleKeysFileName: file.name }
            : {
                prodKeysLoaded: true,
                prodKeysFileName: file.name,
                prodKeysCount: Math.max(lines, 184),
              }),
        }));
        showToast(`Keys importadas: ${file.name}`);
      } else if (kind === 'firmware') {
        playTone('snap');
        const versionMatch = file.name.match(/(\d+\.\d+\.\d+)/);
        setSystemArchives((prev) => ({
          ...prev,
          firmwareVersion: versionMatch ? `${versionMatch[1]} (Custom)` : '20.0.1 (Atualizado)',
          firmwareFileName: file.name,
          firmwareInstalledAt: new Date().toLocaleDateString('pt-BR'),
        }));
        showToast(`Firmware instalado: ${file.name}`);
      } else {
        playTone('snap');
        showToast(`Save importado: ${file.name}`);
      }
    },
    [playTone, showToast],
  );

  const handleExportArchive = useCallback(
    async (kind: 'games' | 'keys' | 'firmware' | 'saves', shareMode = false) => {
      playTone('select');
      const dataMap = {
        games: {
          type: 'Skyzu Games Catalog',
          count: games.length,
          titles: games.map((g) => ({ title: g.title, titleId: g.titleId, format: g.format })),
        },
        keys: {
          type: 'Switch 2 Keys Backup',
          prodKeys: systemArchives.prodKeysFileName || 'prod.keys',
          prodKeysCount: systemArchives.prodKeysCount || 184,
          titleKeys: systemArchives.titleKeysFileName || 'title.keys',
        },
        firmware: {
          type: 'Switch 2 Firmware Manifest',
          version: systemArchives.firmwareVersion,
          file: systemArchives.firmwareFileName || 'Firmware-20.0.1.zip',
        },
        saves: {
          type: 'Skyzu Save Data Bundle',
          profile: activeProfile.name,
          saves: games.map((g) => ({
            gameId: g.id,
            title: g.title,
            playtimeMinutes: g.playtimeMinutes,
          })),
        },
      }[kind];

      const filename =
        kind === 'keys'
          ? 'prod.keys.skyzu.json'
          : kind === 'firmware'
            ? 'firmware-manifest.json'
            : kind === 'saves'
              ? `saves-${activeProfile.name.toLowerCase().replace(/\s+/g, '-')}.json`
              : 'jogos-skyzu.json';

      const json = JSON.stringify(dataMap, null, 2);

      if (shareMode && typeof navigator.share === 'function') {
        try {
          const file = new File([json], filename, { type: 'application/json' });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({ title: `Skyzu • ${kind.toUpperCase()}`, files: [file] });
            showToast('Compartilhado com sucesso!');
            return;
          }
        } catch {
          // User cancelled or file share unsupported; fallback to direct export
        }
      }

      await downloadInConsolePackage({
        url: `data:application/json;charset=utf-8,${encodeURIComponent(json)}`,
        filename,
        metadata: dataMap,
      });
      showToast(shareMode ? `Arquivo pronto: ${filename}` : `Exportado: ${filename}`);
    },
    [activeProfile.name, games, playTone, showToast, systemArchives],
  );

  const handleImportFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      let count = 0;
      for (const file of Array.from(files)) {
        const ext = file.name.toLowerCase().split('.').pop();
        if (!['nro', 'nso', 'nsp', 'xci'].includes(ext ?? '')) {
          showToast(`Formato não suportado: ${file.name}`);
          continue;
        }
        try {
          const parsed = await parseSwitchRomFile(file);
          setImportedGames((prev) => [parsed, ...prev]);
          count++;
        } catch {
          showToast(`Erro ao ler cabeçalho de ${file.name}`);
        }
      }
      if (count > 0) {
        playTone('snap');
        setFocusedZone('games');
        setFocusedGameIndex(0);
        showToast(`${count} software(s) adicionado(s) ao Menu HOME`);
      }
    },
    [playTone, showToast],
  );

  // Unified Home Menu navigation action (works identically for Keyboard & Gamepad)
  const dispatchMenuAction = useCallback(
    (action: GamepadNavAction) => {
      if (pendingLaunchGame) {
        if (action === 'right') {
          playTone('tick');
          setUserSelectIdx((i) => (i + 1) % profiles.length);
        } else if (action === 'left') {
          playTone('tick');
          setUserSelectIdx((i) => (i - 1 + profiles.length) % profiles.length);
        } else if (action === 'A') {
          const chosen = profiles[userSelectIdx] ?? profiles[0];
          if (chosen) handleConfirmUserLaunch(chosen);
        } else if (action === 'B' || action === 'Home') {
          playTone('back');
          setPendingLaunchGame(null);
        }
        return;
      }

      if (confirmCloseGame) {
        if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
          playTone('tick');
          setCloseConfirmFocus((f) => (f === 'cancel' ? 'close' : 'cancel'));
        } else if (action === 'A') {
          if (closeConfirmFocus === 'close') {
            handleCloseSuspendedGame();
          } else {
            playTone('back');
            setConfirmCloseGame(null);
          }
        } else if (action === 'B' || action === 'Home') {
          playTone('back');
          setConfirmCloseGame(null);
        }
        return;
      }

      if (keyboardReq) {
        seqRef.current += 1;
        setNavSignal({ seq: seqRef.current, action });
        return;
      }

      if (activeModal !== 'none') {
        if (modalNavHandlerRef.current) {
          modalNavHandlerRef.current(action);
        } else {
          seqRef.current += 1;
          setNavSignal({ seq: seqRef.current, action });
        }
        return;
      }

      const maxGameIdx = games.length + 1;

      if (action === 'right') {
        if (focusedZone === 'games') {
          const nextIdx = Math.min(maxGameIdx, focusedGameIndex + 1);
          switchSfx.tickCardAt(settings.uiSoundsEnabled, nextIdx, maxGameIdx + 1, 'right');
          setFocusedGameIndex(nextIdx);
        } else if (focusedZone === 'dock') {
          const nextIdx = Math.min(DOCK_ITEMS.length - 1, focusedDockIndex + 1);
          switchSfx.tickDockAt(
            settings.uiSoundsEnabled,
            nextIdx,
            DOCK_ITEMS.length,
            DOCK_ITEMS[nextIdx]?.id,
            'right',
          );
          setFocusedDockIndex(nextIdx);
        }
      } else if (action === 'left') {
        if (focusedZone === 'games') {
          const nextIdx = Math.max(0, focusedGameIndex - 1);
          switchSfx.tickCardAt(settings.uiSoundsEnabled, nextIdx, maxGameIdx + 1, 'left');
          setFocusedGameIndex(nextIdx);
        } else if (focusedZone === 'dock') {
          const nextIdx = Math.max(0, focusedDockIndex - 1);
          switchSfx.tickDockAt(
            settings.uiSoundsEnabled,
            nextIdx,
            DOCK_ITEMS.length,
            DOCK_ITEMS[nextIdx]?.id,
            'left',
          );
          setFocusedDockIndex(nextIdx);
        }
      } else if (action === 'down') {
        switchSfx.zoneMove(settings.uiSoundsEnabled, 'down');
        if (focusedZone === 'profile') setFocusedZone('games');
        else if (focusedZone === 'games') setFocusedZone('dock');
      } else if (action === 'up') {
        switchSfx.zoneMove(settings.uiSoundsEnabled, 'up');
        if (focusedZone === 'dock') setFocusedZone('games');
        else if (focusedZone === 'games') setFocusedZone('profile');
      } else if (action === 'A') {
        if (focusedZone === 'profile') {
          playTone('select');
          setActiveModal('profile');
        } else if (focusedZone === 'games') {
          if (focusedGameIndex < games.length) {
            handleLaunchGame(games[focusedGameIndex]);
          } else if (focusedGameIndex === games.length) {
            playTone('select');
            importInputRef.current?.click();
          } else {
            playTone('select');
            setActiveModal('all-software');
          }
        } else {
          const dockIdx = focusedDockIndex;
          const dockItem = DOCK_ITEMS[dockIdx];
          if (dockItem) {
            switchSfx.dockOpen(settings.uiSoundsEnabled, dockItem.id);
          }
          setExecutingDockIdx(dockIdx);
          window.setTimeout(() => {
            setExecutingDockIdx(null);
            if (dockItem) {
              handleOpenDockItem(dockItem.id);
            }
          }, 90);
        }
      } else if (action === 'X') {
        const selected = focusedGameIndex < games.length ? games[focusedGameIndex] : null;
        if (focusedZone === 'games' && selected && suspendedGame?.gameId === selected.id) {
          handleRequestCloseSuspended();
        } else if (focusedGameIndex < games.length) {
          playTone('select');
          setActiveModal('options');
        }
      } else if (action === 'Plus') {
        if (focusedGameIndex < games.length) {
          playTone('select');
          setActiveModal('options');
        }
      } else if (action === 'Minus') {
        handleCycleControllerMode();
      } else if (action === 'Home') {
        playTone('zone');
        setFocusedZone('games');
      }
    },
    [
      activeModal,
      closeConfirmFocus,
      confirmCloseGame,
      focusedDockIndex,
      focusedGameIndex,
      focusedZone,
      games,
      handleCloseSuspendedGame,
      handleConfirmUserLaunch,
      handleCycleControllerMode,
      handleLaunchGame,
      handleOpenDockItem,
      handleRequestCloseSuspended,
      keyboardReq,
      pendingLaunchGame,
      playTone,
      profiles,
      settings.uiSoundsEnabled,
      suspendedGame,
      userSelectIdx,
    ],
  );

  // Physical Bluetooth / USB Gamepad polling when not running a game
  const connectedGamepadName = useGamepadNavigation({
    enabled: !runningGameId && !bootingGame,
    deadzonePercent: controller.leftStickDeadzone ?? controller.deadzonePercent,
    rightDeadzonePercent: controller.rightStickDeadzone ?? controller.deadzonePercent,
    triggerDeadzonePercent: controller.triggerDeadzone ?? controller.deadzonePercent,
    layout: controller.gamepadLayout,
    onAction: dispatchMenuAction,
    onCaptureDown: handleHomeCaptureDown,
    onCaptureUp: handleHomeCaptureUp,
  });

  // Play distinct Switch sound & show toast when a physical controller connects or disconnects
  const prevGamepadRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (prevGamepadRef.current === undefined) {
      prevGamepadRef.current = connectedGamepadName;
      if (connectedGamepadName) {
        playTone('controllerConnect');
        showToast(`Controle conectado: ${connectedGamepadName.split('(')[0].trim()}`);
      }
      return;
    }
    if (prevGamepadRef.current !== connectedGamepadName) {
      if (connectedGamepadName) {
        playTone('controllerConnect');
        showToast(`Controle conectado: ${connectedGamepadName.split('(')[0].trim()}`);
      } else {
        playTone('controllerDisconnect');
        showToast('Controle desconectado');
      }
      prevGamepadRef.current = connectedGamepadName;
    }
  }, [connectedGamepadName, playTone, showToast]);

  // Switch 2 Keyboard Navigation on Home Menu & Overlays
  useEffect(() => {
    if (runningGameId || bootingGame || keyboardReq) return;
    const captureCode = controller.keyBindings.Capture || 'F12';

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) {
        return;
      }

      if (e.code === captureCode || e.code === 'PrintScreen') {
        e.preventDefault();
        if (!e.repeat) handleHomeCaptureDown();
        return;
      }

      if (e.code === 'ArrowRight') {
        e.preventDefault();
        dispatchMenuAction('right');
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        dispatchMenuAction('left');
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        dispatchMenuAction('down');
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        dispatchMenuAction('up');
      } else if (e.code === 'Enter' || e.code === 'KeyK') {
        e.preventDefault();
        dispatchMenuAction('A');
      } else if (e.code === 'Escape' || e.key === 'b' || e.key === 'B') {
        if (activeModal !== 'none' || pendingLaunchGame || confirmCloseGame) {
          e.preventDefault();
          dispatchMenuAction('B');
        }
      } else if (e.code === 'Home' || e.code === (controller.keyBindings.Home || 'KeyH')) {
        e.preventDefault();
        dispatchMenuAction('Home');
      } else if (e.key === '+' || e.code === 'KeyO') {
        e.preventDefault();
        dispatchMenuAction('Plus');
      } else if (e.code === 'KeyX') {
        e.preventDefault();
        dispatchMenuAction('X');
      } else if (e.code === 'KeyY') {
        e.preventDefault();
        dispatchMenuAction('Y');
      } else if (e.key === '[') {
        e.preventDefault();
        dispatchMenuAction('L');
      } else if (e.key === ']') {
        e.preventDefault();
        dispatchMenuAction('R');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === captureCode || e.code === 'PrintScreen') {
        e.preventDefault();
        handleHomeCaptureUp();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeModal,
    bootingGame,
    confirmCloseGame,
    controller.keyBindings.Capture,
    controller.keyBindings.Home,
    dispatchMenuAction,
    handleHomeCaptureDown,
    handleHomeCaptureUp,
    keyboardReq,
    pendingLaunchGame,
    runningGameId,
  ]);

  const activeSelectedGame =
    focusedGameIndex < games.length ? games[focusedGameIndex] : games[0] ?? null;
  const activeRunningGame = games.find((g) => g.id === runningGameId) ?? null;

  const landscapeFrameClass = isLandscapeRotated
    ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 w-[100dvh] h-[100vw] max-w-none min-h-0 rounded-none z-50'
    : 'relative flex flex-col sw2-console-frame';

  const isGameLayerActive = Boolean(bootingGame || activeRunningGame);
  const pauseHomeRings = isGameLayerActive && !exitingGameId;

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#0D0E12] lg:p-4">
      <div
        ref={consoleRootRef}
        data-theme={settings.theme}
        className={`flex flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)] transition-colors duration-250 ${landscapeFrameClass} ${
          pauseHomeRings ? 'sw2-bg-paused' : ''
        }`}
      >
        <SwitchWallpaperLayer
          theme={settings.theme}
          preset={settings.wallpaperPreset ?? 'none'}
          customUrl={settings.customWallpaperUrl ?? null}
          dynamic={Boolean(settings.dynamicBackground)}
        />
        <div
          className={`relative z-10 flex flex-1 flex-col overflow-hidden ${
            isGameLayerActive ? 'pointer-events-none select-none' : ''
          } ${exitingGameId ? 'home-reveal-anim' : ''}`}
        >
          <SwitchTopBar
            profile={activeProfile}
            focused={focusedZone === 'profile'}
            isFullscreen={isFullscreen}
            isLandscapeRotated={isLandscapeRotated}
            onFocusProfile={() => {
              playTone('zone');
              setFocusedZone('profile');
            }}
            onOpenProfileModal={() => {
              playTone('select');
              setFocusedZone('profile');
              setActiveModal('profile');
            }}
            onEnterFullscreen={handleToggleFullscreen}
            onExitLandscapeRotate={() => setIsLandscapeRotated(false)}
          />

          <SwitchHomeScreen
            games={games}
            focusedZone={focusedZone}
            focusedGameIndex={focusedGameIndex}
            focusedDockIndex={focusedDockIndex}
            executingDockIndex={executingDockIdx}
            suspendedGameId={suspendedGame?.gameId ?? exitingGameId ?? null}
            suspendedProfile={activeProfile}
            albumCount={album.length}
            controllerMode={controller.profileType}
            connectedGamepadName={connectedGamepadName}
            captureHoldPct={homeCaptureHoldPct}
            isRecordingVideo={isRecordingHomeClip}
            recordingSecondsLeft={recordingSecondsLeft}
            onFocusGame={(idx) => {
              if (idx !== focusedGameIndex || focusedZone !== 'games') {
                const dir = idx > focusedGameIndex ? 'right' : idx < focusedGameIndex ? 'left' : 'neutral';
                switchSfx.tickCardAt(settings.uiSoundsEnabled, idx, games.length + 2, dir);
              }
              setFocusedZone('games');
              setFocusedGameIndex(idx);
            }}
            onFocusDock={(idx) => {
              if (idx !== focusedDockIndex || focusedZone !== 'dock') {
                const dir = idx > focusedDockIndex ? 'right' : idx < focusedDockIndex ? 'left' : 'neutral';
                switchSfx.tickDockAt(
                  settings.uiSoundsEnabled,
                  idx,
                  DOCK_ITEMS.length,
                  DOCK_ITEMS[idx]?.id,
                  dir,
                );
              }
              setFocusedZone('dock');
              setFocusedDockIndex(idx);
            }}
            onDockExecuteSound={(dockId) => switchSfx.dockOpen(settings.uiSoundsEnabled, dockId)}
            onLaunchGame={handleLaunchGame}
            onCloseSuspendedGame={handleRequestCloseSuspended}
            onOpenOptions={(game) => {
              playTone('select');
              const idx = games.findIndex((g) => g.id === game.id);
              if (idx >= 0) setFocusedGameIndex(idx);
              setActiveModal('options');
            }}
            onOpenAllSoftware={() => {
              playTone('select');
              setActiveModal('all-software');
            }}
            onOpenDockItem={handleOpenDockItem}
            onCycleControllerMode={handleCycleControllerMode}
            onOpenControllers={() => {
              switchSfx.dockOpen(settings.uiSoundsEnabled, 'controllers');
              setActiveModal('controllers');
            }}
            onImportFiles={handleImportFiles}
            importTriggerRef={importInputRef}
          />

          <SwitchSystemModals
            activeModal={activeModal}
            games={games}
            selectedGame={activeSelectedGame}
            settings={settings}
            controller={controller}
            connectedGamepadName={connectedGamepadName}
            isFullscreen={isFullscreen}
            isLandscapeRotated={isLandscapeRotated}
            album={album}
            gameGroups={gameGroups}
            systemArchives={systemArchives}
            profiles={profiles}
            activeProfile={activeProfile}
            suspendedGameId={suspendedGame?.gameId ?? null}
            installedCnxIds={installedCnxIds}
            navSignal={navSignal}
            navHandlerRef={modalNavHandlerRef}
            onClose={() => {
              playTone('back');
              setActiveModal('none');
            }}
            onNavigate={(modal) => setActiveModal(modal)}
            onLaunchGame={handleLaunchGame}
            onCloseSuspendedGame={handleCloseSuspendedGame}
            onUpdateSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
            onResetSettings={() => setSettings(DEFAULT_SETTINGS)}
            onUpdateController={(patch) => setController((c) => ({ ...c, ...patch }))}
            onCycleControllerMode={handleCycleControllerMode}
            onResetController={() => setController(DEFAULT_CONTROLLER)}
            onUpdateProfile={(patch) =>
              setProfiles((prev) =>
                prev.map((p) => (p.id === activeProfile.id ? { ...p, ...patch } : p)),
              )
            }
            onSelectProfile={(id) => {
              playTone('select');
              setActiveProfileId(id);
            }}
            onCreateProfile={() => {
              const idx = profiles.length + 1;
              const newId = `perfil-${Date.now()}`;
              const codeSuffix = String(Math.floor(1000 + Math.random() * 9000));
              const newProf: UserProfile = {
                id: newId,
                name: `Jogador ${idx}`,
                avatarIdx: (profiles.length * 2) % AVATARS.length,
                bgColor: BG_COLORS[(profiles.length * 5 + 3) % BG_COLORS.length],
                iconShadow: true,
                friendCode: `SKZ-2026-${codeSuffix}`,
                status: 'Novo Perfil',
              };
              playTone('snap');
              setProfiles((prev) => [...prev, newProf]);
              setActiveProfileId(newId);
              showToast(`Conta criada: ${newProf.name}`);
            }}
            onDeleteProfile={(id) => {
              if (profiles.length <= 1) {
                playTone('error');
                showToast('É necessário manter pelo menos 1 conta');
                return;
              }
              const remaining = profiles.filter((p) => p.id !== id);
              playTone('back');
              setProfiles(remaining);
              if (activeProfileId === id && remaining[0]) {
                setActiveProfileId(remaining[0].id);
              }
              showToast('Conta excluída');
            }}
            onRequestKeyboard={(req) => {
              playTone('select');
              setKeyboardReq(req);
            }}
            onOpenKeyboard={() => {
              playTone('select');
              setKeyboardReq({
                prompt: 'Novo apelido',
                initialValue: activeProfile.name,
                maxLength: 20,
                allowEmpty: false,
                onConfirm: (newName) => {
                  setProfiles((prev) =>
                    prev.map((p) => (p.id === activeProfile.id ? { ...p, name: newName } : p)),
                  );
                  showToast(`Apelido: ${newName}`);
                },
              });
            }}
            onUpdateGameMods={(gameId, kind, items) => {
              setGameModsMap((prev) => ({
                ...prev,
                [gameId]: {
                  ...prev[gameId],
                  [kind]: items,
                },
              }));
            }}
            onToggleCnxTranslation={(cnxId) => {
              const entry = CNX_TRANSLATIONS.find((c) => c.id === cnxId);
              setInstalledCnxIds((prev) => {
                const active = prev.includes(cnxId);
                if (entry) {
                  showToast(
                    active
                      ? `Removida: ${entry.title}`
                      : `Tradução ativa: ${entry.title}`,
                  );
                }
                return active ? prev.filter((id) => id !== cnxId) : [...prev, cnxId];
              });
            }}
            onCreateGroup={(name, gameIds) => {
              const newGrp: GameGroup = {
                id: `grp-${Date.now()}`,
                name,
                gameIds,
              };
              playTone('snap');
              setGameGroups((prev) => [...prev, newGrp]);
              showToast(`Grupo criado: ${name}`);
            }}
            onRenameGroup={(groupId, name) => {
              playTone('snap');
              setGameGroups((prev) =>
                prev.map((g) => (g.id === groupId ? { ...g, name } : g)),
              );
              showToast(`Grupo renomeado: ${name}`);
            }}
            onUpdateGroupGames={(groupId, gameIds) => {
              playTone('snap');
              setGameGroups((prev) =>
                prev.map((g) => (g.id === groupId ? { ...g, gameIds } : g)),
              );
            }}
            onDeleteGroup={(groupId) => {
              playTone('back');
              setGameGroups((prev) => prev.filter((g) => g.id !== groupId));
              showToast('Grupo excluído');
            }}
            onToggleFavorite={(gameId) => {
              setFavoriteIds((prev) =>
                prev.includes(gameId) ? prev.filter((id) => id !== gameId) : [...prev, gameId],
              );
            }}
            onDeleteImported={(gameId) => {
              setImportedGames((prev) => prev.filter((g) => g.id !== gameId));
              setFocusedGameIndex(0);
            }}
            onDeleteAlbumItem={(id) => {
              setAlbum((prev) => prev.filter((a) => a.id !== id));
            }}
            onImportFiles={handleImportFiles}
            onImportArchiveFile={handleImportSystemArchive}
            onExportArchive={handleExportArchive}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleLandscapeRotate={handleToggleLandscapeRotate}
            onShowToast={showToast}
            onPlayTone={playTone}
          />

          <SwitchKeyboardModal
            isOpen={Boolean(keyboardReq)}
            initialValue={keyboardReq?.initialValue ?? ''}
            prompt={keyboardReq?.prompt ?? 'Novo apelido'}
            maxLength={keyboardReq?.maxLength ?? 32}
            allowEmpty={keyboardReq?.allowEmpty ?? false}
            gamepadSignal={navSignal}
            onKeyTone={() => playTone('kbdTap')}
            onConfirm={(val) => {
              playTone('kbdConfirm');
              const cb = keyboardReq?.onConfirm;
              setKeyboardReq(null);
              cb?.(val);
            }}
            onCancel={() => {
              playTone('back');
              setKeyboardReq(null);
            }}
          />

          <UserSelectModal
            game={pendingLaunchGame}
            profiles={profiles}
            focusedIdx={userSelectIdx}
            onFocusIdx={(idx) => {
              playTone('tickCard');
              setUserSelectIdx(idx);
            }}
            onConfirm={handleConfirmUserLaunch}
            onCancel={() => {
              playTone('back');
              setPendingLaunchGame(null);
            }}
          />

          <CloseSoftwareModal
            game={confirmCloseGame}
            focusedAction={closeConfirmFocus}
            onFocusAction={(act) => {
              playTone('tickList');
              setCloseConfirmFocus(act);
            }}
            onConfirmClose={handleCloseSuspendedGame}
            onCancel={() => {
              playTone('back');
              setConfirmCloseGame(null);
            }}
          />
          </div>

          {/* Boot Splash Overlay (kept inside Switch 2 frame over resident HOME) */}
          {bootingGame && (
            <div className="absolute inset-0 z-30 flex flex-col overflow-hidden bg-[#0A0B0F] text-white">
              <SwitchBootSplash game={bootingGame} profile={activeProfile} />
            </div>
          )}

          {/* Active Game Viewport Overlay (zooms cleanly out directly onto resident HOME) */}
          {activeRunningGame && !bootingGame && (
            <div className="absolute inset-0 z-30 flex flex-col overflow-hidden text-white">
              <EmulationView
                activeGame={activeRunningGame}
                initialState={
                  suspendedGame && suspendedGame.gameId === activeRunningGame.id
                    ? suspendedGame
                    : null
                }
                settings={settings}
                controller={controller}
                onUpdateSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
                onCaptureToAlbum={(dataUrl, title, mediaType = 'image', durationSec) => {
                  playTone('shutter');
                  const item: AlbumCapture = {
                    id: `${Date.now()}`,
                    title,
                    capturedAt: new Date().toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                    dataUrl,
                    mediaType,
                    durationSec,
                  };
                  setAlbum((prev) => [item, ...prev.slice(0, 23)]);
                  showToast(mediaType === 'video' ? 'Clipe salvo no Álbum!' : 'Foto salva no Álbum!');
                }}
                onPrepareSuspendHome={handlePrepareSuspendHome}
                onSuspendHome={handleSuspendGame}
                onCloseSoftware={handleCloseSuspendedGame}
                onPlayTone={playTone}
              />
            </div>
          )}

        {toast && (
          <div className="pointer-events-none absolute bottom-14 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#0F1116]/92 px-4 py-2 text-xs font-semibold text-white shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
