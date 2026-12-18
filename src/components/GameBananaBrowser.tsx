import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import { GamepadNavAction } from '../hooks/useGamepad';
import { KeyboardRequest, RomModItem } from '../types/skyzu';
import { downloadInConsolePackage } from '../utils/cnxUtils';
import { formatBytes } from '../utils/romParser';
import {
  fetchGameBananaModDetail,
  fetchGameBananaMods,
  GAMEBANANA_SWITCH_GAMES,
  GameBananaModDetail,
  GameBananaModSummary,
  guessGameBananaPresetForTitle,
} from '../utils/gamebananaApi';
import { stepIndex } from '../utils/menuNav';
import { SwitchSfxKind } from '../utils/switchSfx';

interface GameBananaBrowserProps {
  gameTitle?: string;
  installedMods: RomModItem[];
  active: boolean;
  navSignal?: { seq: number; action: GamepadNavAction } | null;
  navHandlerRef?: React.MutableRefObject<((action: GamepadNavAction) => void) | null>;
  onRequestKeyboard: (req: KeyboardRequest) => void;
  onInstallMod: (modName: string) => void;
  onShowToast?: (msg: string) => void;
  onExitToParent?: () => void;
  onPlayTone: (kind?: SwitchSfxKind) => void;
}

export const GameBananaBrowser: React.FC<GameBananaBrowserProps> = ({
  gameTitle,
  installedMods,
  active,
  navSignal,
  navHandlerRef,
  onRequestKeyboard,
  onInstallMod,
  onShowToast,
  onExitToParent,
  onPlayTone,
}) => {
  const [selectedGameId, setSelectedGameId] = useState<number>(() =>
    guessGameBananaPresetForTitle(gameTitle),
  );
  const [quickMode, setQuickMode] = useState<'all' | 'cheats'>('all');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [items, setItems] = useState<GameBananaModSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [detail, setDetail] = useState<GameBananaModDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [activeYoutubeId, setActiveYoutubeId] = useState<string | null>(null);
  const [dlProgress, setDlProgress] = useState<Record<string, number>>({});
  const [downloadedFiles, setDownloadedFiles] = useState<Record<string, boolean>>({});

  // Full Switch 2 Controller Navigation states
  const [listZone, setListZone] = useState<'search' | 'games' | 'grid'>('grid');
  const [searchBtnIdx, setSearchBtnIdx] = useState(0); // 0: Search Box (opens SwitchKeyboard), 1: Cheats/60FPS
  const [gamePillIdx, setGamePillIdx] = useState(() =>
    Math.max(
      0,
      GAMEBANANA_SWITCH_GAMES.findIndex((g) => g.id === guessGameBananaPresetForTitle(gameTitle)),
    ),
  );
  const [gridIdx, setGridIdx] = useState(0);
  const [detailFocusIdx, setDetailFocusIdx] = useState(0); // 0: Back, 1: Install, 2..N: Files

  const rootRef = useRef<HTMLDivElement>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const lastSeqRef = useRef<number>(navSignal?.seq ?? 0);
  const focusedElRef = useRef<HTMLElement | null>(null);
  focusedElRef.current = null;

  const setFocusRef = (isFocused: boolean) => (el: HTMLElement | null) => {
    if (isFocused && el) focusedElRef.current = el;
  };

  useEffect(() => {
    if (detail) {
      detailScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [detail]);

  useEffect(() => {
    focusedElRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  }, [listZone, searchBtnIdx, gamePillIdx, gridIdx, detailFocusIdx, detail, items.length]);

  const loadMods = useCallback(
    async (gameId: number, query: string, mode: 'all' | 'cheats', signal?: AbortSignal) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const effectiveQuery =
          mode === 'cheats'
            ? query.trim()
              ? `${query.trim()} cheat`
              : '60fps'
            : query.trim();
        const rows = await fetchGameBananaMods({
          gameId,
          query: effectiveQuery,
          signal,
        });
        setItems(rows);
        setGridIdx(0);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setErrorMsg('Não foi possível conectar ao GameBanana agora.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadMods(selectedGameId, appliedQuery, quickMode, controller.signal);
    return () => controller.abort();
  }, [appliedQuery, loadMods, quickMode, selectedGameId]);

  const openDetail = useCallback(
    async (mod: GameBananaModSummary) => {
      onPlayTone('select');
      setActiveImageIdx(0);
      setActiveYoutubeId(null);
      setDetailFocusIdx(1);
      setDetail({
        ...mod,
        version: '',
        descriptionText: 'Carregando detalhes, imagens e vídeos...',
        downloadCount: 0,
        videos: [],
        files: [],
      });
      setDetailLoading(true);
      try {
        const full = await fetchGameBananaModDetail(mod.id);
        setDetail(full);
      } catch {
        setDetail((prev) =>
          prev ? { ...prev, descriptionText: 'Erro ao carregar detalhes completos.' } : null,
        );
      } finally {
        setDetailLoading(false);
      }
    },
    [onPlayTone],
  );

  const handleDirectDownloadFile = useCallback(
    async (fileId: string, fileName: string, downloadUrl: string, modName: string) => {
      onPlayTone('select');
      setDlProgress((p) => ({ ...p, [fileId]: 12 }));
      const mode = await downloadInConsolePackage({
        url: downloadUrl,
        filename: fileName,
        metadata: { modName, source: 'GameBanana' },
        onProgress: (pct) => setDlProgress((p) => ({ ...p, [fileId]: pct })),
      });
      onPlayTone('snap');
      setDownloadedFiles((d) => ({ ...d, [fileId]: true }));
      onInstallMod(modName);
      onShowToast?.(
        mode === 'remote'
          ? `Baixado no console: ${fileName}`
          : `Pacote ${fileName} salvo e ativado no Skyzu!`,
      );
      window.setTimeout(() => {
        setDlProgress((p) => {
          const next = { ...p };
          delete next[fileId];
          return next;
        });
      }, 900);
    },
    [onInstallMod, onPlayTone, onShowToast],
  );

  const handleActionRef = useRef<(action: GamepadNavAction) => void>(() => {});
  handleActionRef.current = (action: GamepadNavAction) => {
    if (detail) {
      const filesSlice = detail.files.slice(0, 5);
      const totalDetailItems = 2 + filesSlice.length;
      if (action === 'B') {
        onPlayTone('back');
        setDetail(null);
        return;
      }
      if (action === 'down') {
        onPlayTone('tickList');
        setDetailFocusIdx((i) => stepIndex(i, 1, totalDetailItems));
      } else if (action === 'up') {
        onPlayTone('tickList');
        setDetailFocusIdx((i) => stepIndex(i, -1, totalDetailItems));
      } else if (action === 'right' && detail.imageUrls.length > 1) {
        onPlayTone('tickList');
        setActiveYoutubeId(null);
        setActiveImageIdx((i) => (i + 1) % detail.imageUrls.length);
      } else if (action === 'left' && detail.imageUrls.length > 1) {
        onPlayTone('tickList');
        setActiveYoutubeId(null);
        setActiveImageIdx((i) => (i - 1 + detail.imageUrls.length) % detail.imageUrls.length);
      } else if (action === 'A') {
        if (detailFocusIdx === 0) {
          onPlayTone('back');
          setDetail(null);
        } else if (detailFocusIdx === 1) {
          onPlayTone('snap');
          onInstallMod(detail.name);
        } else {
          const file = filesSlice[detailFocusIdx - 2];
          if (file) {
            handleDirectDownloadFile(
              String(file.id || file.fileName),
              file.fileName,
              file.downloadUrl,
              detail.name,
            );
          }
        }
      }
      return;
    }

    if (action === 'B') {
      onExitToParent?.();
      return;
    }
    if (action === 'L' || action === 'R') {
      const delta = action === 'R' ? 1 : -1;
      const nextPill = stepIndex(gamePillIdx, delta, GAMEBANANA_SWITCH_GAMES.length);
      onPlayTone('tickList');
      setGamePillIdx(nextPill);
      setSelectedGameId(GAMEBANANA_SWITCH_GAMES[nextPill].id);
      return;
    }
    if (action === 'Y') {
      onPlayTone('select');
      onRequestKeyboard({
        prompt: 'Buscar mods e cheats no GameBanana',
        initialValue: appliedQuery,
        allowEmpty: true,
        maxLength: 32,
        onConfirm: (val) => {
          setAppliedQuery(val);
        },
      });
      return;
    }
    if (action === 'X' && listZone === 'grid' && items[gridIdx]) {
      onPlayTone('snap');
      onInstallMod(items[gridIdx].name);
      return;
    }

    const cols = window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1;

    if (listZone === 'search') {
      if (action === 'left' || action === 'right') {
        onPlayTone('tickList');
        setSearchBtnIdx((i) => (i === 0 ? 1 : 0));
      } else if (action === 'down') {
        onPlayTone('tickList');
        setListZone('games');
      } else if (action === 'A') {
        if (searchBtnIdx === 0) {
          onPlayTone('select');
          onRequestKeyboard({
            prompt: 'Buscar mods e cheats no GameBanana',
            initialValue: appliedQuery,
            allowEmpty: true,
            maxLength: 32,
            onConfirm: (val) => setAppliedQuery(val),
          });
        } else {
          onPlayTone('tickList');
          setQuickMode((m) => (m === 'all' ? 'cheats' : 'all'));
        }
      }
      return;
    }

    if (listZone === 'games') {
      if (action === 'right') {
        onPlayTone('tickList');
        setGamePillIdx((i) => stepIndex(i, 1, GAMEBANANA_SWITCH_GAMES.length));
      } else if (action === 'left') {
        onPlayTone('tickList');
        setGamePillIdx((i) => stepIndex(i, -1, GAMEBANANA_SWITCH_GAMES.length));
      } else if (action === 'up') {
        onPlayTone('tickList');
        setListZone('search');
      } else if (action === 'down' && items.length > 0) {
        onPlayTone('tickList');
        setListZone('grid');
      } else if (action === 'A') {
        onPlayTone('snap');
        setSelectedGameId(GAMEBANANA_SWITCH_GAMES[gamePillIdx].id);
      }
      return;
    }

    // listZone === 'grid'
    if (items.length === 0) {
      if (action === 'up') {
        onPlayTone('tickList');
        setListZone('games');
      }
      return;
    }

    if (action === 'right') {
      onPlayTone('tickList');
      setGridIdx((i) => stepIndex(i, 1, items.length));
    } else if (action === 'left') {
      onPlayTone('tickList');
      setGridIdx((i) => stepIndex(i, -1, items.length));
    } else if (action === 'down') {
      onPlayTone('tickList');
      setGridIdx((i) => Math.min(items.length - 1, i + cols));
    } else if (action === 'up') {
      if (gridIdx < cols) {
        onPlayTone('tickList');
        setListZone('games');
      } else {
        onPlayTone('tickList');
        setGridIdx((i) => Math.max(0, i - cols));
      }
    } else if (action === 'A') {
      const target = items[gridIdx];
      if (target) openDetail(target);
    }
  };

  useEffect(() => {
    if (!navHandlerRef) return;
    if (!active) {
      navHandlerRef.current = null;
      return;
    }
    navHandlerRef.current = (action) => handleActionRef.current(action);
    return () => {
      if (navHandlerRef.current) {
        navHandlerRef.current = null;
      }
    };
  }, [active, navHandlerRef]);

  useEffect(() => {
    if (!active || !navSignal) return;
    if (navSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = navSignal.seq;
    handleActionRef.current(navSignal.action);
  }, [active, navSignal]);

  if (detail) {
    const images =
      detail.imageUrls.length > 0
        ? detail.imageUrls
        : detail.fullImageUrl
          ? [detail.fullImageUrl]
          : [];
    const currentImage = images[activeImageIdx] ?? images[0] ?? null;
    const isInstalled = installedMods.some((m) => m.name === detail.name);

    return (
      <div ref={rootRef} className="pane-anim flex flex-1 min-h-0 flex-col gap-2.5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 px-1 pt-0.5">
          <button
            ref={setFocusRef(detailFocusIdx === 0)}
            type="button"
            onClick={() => {
              onPlayTone('back');
              setDetail(null);
            }}
            className={`sw2-btn-polish inline-flex items-center gap-2 rounded-full border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-1.5 text-[13.5px] font-extrabold text-[var(--text)] cursor-pointer ${
              detailFocusIdx === 0 ? 'sw2-ring z-10' : ''
            }`}
          >
            ← Voltar à Lista
          </button>

          <button
            ref={setFocusRef(detailFocusIdx === 1)}
            type="button"
            onClick={() => {
              onPlayTone('snap');
              onInstallMod(detail.name);
            }}
            className={`sw2-btn-polish inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13.5px] font-extrabold cursor-pointer ${
              isInstalled ? 'bg-emerald-600 text-white' : 'bg-[var(--accent)] text-white'
            } ${detailFocusIdx === 1 ? 'sw2-ring z-10' : ''}`}
          >
            {isInstalled ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {isInstalled ? 'Instalado no Jogo' : 'Instalar no Skyzu'}
          </button>
        </div>

        {/* Scrollable Detail Card */}
        <div
          ref={detailScrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-1.5 pb-3"
        >
        <div className="rounded-2xl border border-[var(--divider)] bg-[var(--surface)] p-4 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[11.5px] font-extrabold text-amber-500">
                  {detail.gameName}
                </span>
                {detail.version && (
                  <span className="font-mono text-[12px] font-bold text-[var(--muted)]">
                    v{detail.version}
                  </span>
                )}
              </div>
              <h3 className="mt-1 text-[17px] sm:text-[19px] font-extrabold leading-snug">
                {detail.name}
              </h3>
              <p className="mt-0.5 text-[13px] font-bold text-[var(--muted)]">
                Por {detail.authorName} · {detail.likeCount} curtidas
                {detail.downloadCount > 0
                  ? ` · ${detail.downloadCount.toLocaleString('pt-BR')} downloads`
                  : ''}
              </p>
            </div>
            {detailLoading && <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />}
          </div>

          {activeYoutubeId ? (
            <div className="space-y-2">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${activeYoutubeId}?autoplay=1`}
                  title={detail.name}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
              <button
                type="button"
                onClick={() => setActiveYoutubeId(null)}
                className="text-[12.5px] font-extrabold text-[var(--accent)] cursor-pointer"
              >
                Voltar para fotos
              </button>
            </div>
          ) : (
            currentImage && (
              <div className="overflow-hidden rounded-xl border border-[var(--divider)] bg-black/40">
                <img
                  src={currentImage}
                  alt={detail.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[240px] w-full object-contain mx-auto"
                />
              </div>
            )
          )}

          {images.length > 1 && (
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => {
                    onPlayTone('tickList');
                    setActiveYoutubeId(null);
                    setActiveImageIdx(i);
                  }}
                  className={`h-14 w-24 shrink-0 overflow-hidden rounded-lg border-2 cursor-pointer ${
                    activeImageIdx === i && !activeYoutubeId
                      ? 'border-[var(--accent)]'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={src}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {detail.videos.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2 text-[13.5px] font-extrabold text-[var(--accent)]">
                <Film className="h-4 w-4" />
                <span>Vídeos ({detail.videos.length})</span>
              </div>
              <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1">
                {detail.videos.map((vid, idx) =>
                  vid.youtubeId ? (
                    <button
                      key={`${vid.youtubeId}-${idx}`}
                      type="button"
                      onClick={() => {
                        onPlayTone('select');
                        setActiveYoutubeId(vid.youtubeId);
                      }}
                      className="sw2-btn-polish group relative h-20 w-36 shrink-0 overflow-hidden rounded-xl border border-[var(--divider)] bg-black cursor-pointer"
                    >
                      {vid.thumbUrl && (
                        <img
                          src={vid.thumbUrl}
                          alt="Vídeo"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover opacity-85 group-hover:opacity-100"
                        />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-600 text-white shadow">
                          <Play className="h-4 w-4 fill-white" />
                        </span>
                      </span>
                    </button>
                  ) : null,
                )}
              </div>
            </div>
          )}

          {detail.descriptionText && (
            <p className="text-[13.5px] leading-relaxed font-medium text-[var(--muted)] whitespace-pre-line">
              {detail.descriptionText}
            </p>
          )}

          {/* Direct In-Console Downloadable Files (NO external browser!) */}
          {detail.files.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-[13.5px] font-extrabold text-[var(--text)]">
                Arquivos para Download Direto no Console
              </p>
              <div className="space-y-1.5">
                {detail.files.slice(0, 5).map((f, fIdx) => {
                  const key = String(f.id || f.fileName);
                  const pct = dlProgress[key];
                  const done = downloadedFiles[key];
                  const focused = detailFocusIdx === 2 + fIdx;
                  return (
                    <div
                      key={key}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--divider)] bg-[var(--surface-2)] px-3.5 py-2.5 ${
                        focused ? 'sw2-ring-row z-10' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-[13px] font-extrabold">{f.fileName}</p>
                        <p className="text-[12px] font-semibold text-[var(--muted)]">
                          {formatBytes(f.fileSize)} · {f.downloadCount.toLocaleString('pt-BR')} downloads
                        </p>
                      </div>
                      <button
                        ref={setFocusRef(focused)}
                        type="button"
                        disabled={pct !== undefined}
                        onClick={() => {
                          setDetailFocusIdx(2 + fIdx);
                          handleDirectDownloadFile(key, f.fileName, f.downloadUrl, detail.name);
                        }}
                        className={`sw2-btn-polish inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-extrabold text-white cursor-pointer ${
                          done ? 'bg-emerald-600' : 'bg-[var(--accent)]'
                        }`}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>
                          {pct !== undefined ? `${pct}%` : done ? 'Baixado ✓' : 'Baixar'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="pane-anim flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
      {/* Pinned Search via Switch 2 Virtual Keyboard + Game Filter Pills */}
      <div className="flex flex-col gap-1.5 shrink-0 px-1.5 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        <button
          ref={setFocusRef(listZone === 'search' && searchBtnIdx === 0)}
          type="button"
          onClick={() => {
            setListZone('search');
            setSearchBtnIdx(0);
            onPlayTone('select');
            onRequestKeyboard({
              prompt: 'Buscar mods e cheats no GameBanana',
              initialValue: appliedQuery,
              allowEmpty: true,
              maxLength: 32,
              onConfirm: (val) => setAppliedQuery(val),
            });
          }}
          className={`sw2-btn-polish flex flex-1 min-w-[210px] items-center gap-2.5 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 text-left cursor-pointer ${
            listZone === 'search' && searchBtnIdx === 0 ? 'sw2-ring-row z-10' : ''
          }`}
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span
            className={`flex-1 truncate text-[14px] font-bold ${
              appliedQuery ? 'text-[var(--text)]' : 'text-[var(--muted)]'
            }`}
          >
            {appliedQuery || 'Pesquisar mods ou cheats (Teclado Switch 2)...'}
          </span>
          {appliedQuery && (
            <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
              Y
            </span>
          )}
        </button>

        <button
          ref={setFocusRef(listZone === 'search' && searchBtnIdx === 1)}
          type="button"
          onClick={() => {
            setListZone('search');
            setSearchBtnIdx(1);
            onPlayTone('tickList');
            setQuickMode((m) => (m === 'all' ? 'cheats' : 'all'));
          }}
          className={`sw2-btn-polish inline-flex items-center gap-1.5 rounded-[12px] border px-3.5 py-2 text-[13px] font-extrabold cursor-pointer ${
            quickMode === 'cheats'
              ? 'border-transparent bg-amber-500 text-black'
              : 'border-[var(--divider)] bg-[var(--surface)] text-[var(--text)]'
          } ${listZone === 'search' && searchBtnIdx === 1 ? 'sw2-ring-row z-10' : ''}`}
        >
          <Sparkles className="h-4 w-4" />
          Cheats / 60FPS
        </button>
      </div>

      {/* Switch Games Filter Pills */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-1.5 py-1.5">
        {GAMEBANANA_SWITCH_GAMES.map((g, idx) => {
          const activeGame = selectedGameId === g.id;
          const focused = listZone === 'games' && gamePillIdx === idx;
          return (
            <button
              key={g.id}
              ref={setFocusRef(focused)}
              type="button"
              onClick={() => {
                setListZone('games');
                setGamePillIdx(idx);
                onPlayTone('tickList');
                setSelectedGameId(g.id);
              }}
              className={`sw2-btn-polish shrink-0 rounded-full border px-3.5 py-1 text-[12.5px] font-extrabold cursor-pointer ${
                activeGame
                  ? 'border-transparent bg-[var(--accent)] text-white'
                  : 'border-[var(--divider)] bg-[var(--surface)] text-[var(--text)]'
              } ${focused ? 'sw2-ring z-10' : ''}`}
            >
              {g.shortLabel}
            </button>
          );
        })}
      </div>
      </div>

      {/* Scrollable Results Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2">
      {loading ? (
        <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-[var(--divider)] bg-[var(--surface)] py-10">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--accent)]" />
          <p className="text-[14.5px] font-bold text-[var(--muted)]">
            Buscando mods e cheats no GameBanana...
          </p>
        </div>
      ) : errorMsg ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-center text-[14.5px] font-bold text-rose-400">
          {errorMsg}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--divider)] bg-[var(--surface)] p-6 text-center text-[14.5px] font-bold text-[var(--muted)]">
          Nenhum mod ou cheat encontrado para esse filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-1.5">
          {items.map((mod, idx) => {
            const isInstalled = installedMods.some((m) => m.name === mod.name);
            const focused = listZone === 'grid' && gridIdx === idx;
            return (
              <div
                key={mod.id}
                ref={setFocusRef(focused)}
                className={`flex flex-col rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] ${
                  focused ? 'sw2-ring-row z-10' : ''
                }`}
              >
                <div className="flex flex-1 flex-col overflow-hidden rounded-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      setListZone('grid');
                      setGridIdx(idx);
                      openDetail(mod);
                    }}
                    className="group relative aspect-video max-h-[94px] sm:max-h-[102px] w-full overflow-hidden bg-[var(--surface-2)] text-left cursor-pointer"
                  >
                    {mod.thumbUrl ? (
                      <img
                        src={mod.thumbUrl}
                        alt={mod.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--muted)]">
                        <ImageIcon className="h-8 w-8 opacity-50" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <span className="absolute top-1.5 left-1.5 rounded-md bg-amber-400 px-2 py-0.5 text-[10.5px] font-extrabold text-black">
                      {mod.categoryName}
                    </span>
                    {mod.imageUrls.length > 1 && (
                      <span className="absolute top-1.5 right-1.5 rounded-md bg-black/70 px-2 py-0.5 text-[10.5px] font-bold text-white">
                        {mod.imageUrls.length} fotos
                      </span>
                    )}
                    <span className="absolute bottom-1.5 left-2 right-2 truncate text-[11.5px] font-bold text-white/90">
                      {mod.gameName}
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                    <div>
                      <h4 className="line-clamp-2 text-[13.5px] font-extrabold leading-snug">
                        {mod.name}
                      </h4>
                      <div className="mt-0.5 flex items-center gap-3 text-[11.5px] font-bold text-[var(--muted)]">
                        <span className="truncate">{mod.authorName}</span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <ThumbsUp className="h-3 w-3" /> {mod.likeCount}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openDetail(mod)}
                        className="sw2-btn-polish flex-1 rounded-full border border-[var(--divider)] bg-[var(--surface-2)] py-1 text-[12px] font-extrabold text-[var(--text)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        Fotos / Vídeos
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPlayTone('snap');
                          onInstallMod(mod.name);
                        }}
                        className={`sw2-btn-polish rounded-full px-3 py-1 text-[12px] font-extrabold cursor-pointer ${
                          isInstalled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[var(--accent)] text-white'
                        }`}
                      >
                        {isInstalled ? 'Ativo ✓' : 'Instalar'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
};
