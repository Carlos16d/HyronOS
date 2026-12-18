import React, { useEffect, useRef, useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { AVATARS, ControllerModeName } from '../data/avatarsAndPalette';
import { GameEntry, SystemDockId, UserProfile } from '../types/skyzu';
import { ControllerMiniSvg } from './SwitchControllerSvgs';

export interface DockItemDef {
  id: SystemDockId;
  label: string;
  animClass: string;
  color: string;
}

export const DOCK_ITEMS: DockItemDef[] = [
  { id: 'controllers', label: 'Controles', animClass: 'anim-joycon', color: '#0096C7' },
  { id: 'display', label: 'Tela e Gráficos', animClass: 'anim-screen', color: '#2196F3' },
  { id: 'drivers', label: 'Drivers GPU', animClass: 'anim-chip', color: '#2ECC71' },
  { id: 'options', label: 'Traduções e Mods', animClass: 'anim-star', color: '#F59E0B' },
  { id: 'album', label: 'Álbum', animClass: 'anim-album', color: '#3B82F6' },
  { id: 'folder', label: 'Importar', animClass: 'anim-folder', color: '#FF7A00' },
  { id: 'settings', label: 'Configurações', animClass: 'anim-gear', color: '#64748B' },
];

interface SwitchHomeScreenProps {
  games: GameEntry[];
  focusedZone: 'profile' | 'games' | 'dock';
  focusedGameIndex: number;
  focusedDockIndex: number;
  executingDockIndex?: number | null;
  suspendedGameId: string | null;
  suspendedProfile?: UserProfile;
  albumCount: number;
  controllerMode: ControllerModeName;
  connectedGamepadName: string | null;
  captureHoldPct?: number;
  isRecordingVideo?: boolean;
  recordingSecondsLeft?: number;
  onFocusGame: (idx: number) => void;
  onFocusDock: (idx: number) => void;
  onDockExecuteSound?: (id: SystemDockId) => void;
  onLaunchGame: (game: GameEntry) => void;
  onCloseSuspendedGame: () => void;
  onOpenOptions: (game: GameEntry) => void;
  onOpenAllSoftware: () => void;
  onOpenDockItem: (id: SystemDockId) => void;
  onCycleControllerMode: () => void;
  onOpenControllers: () => void;
  onImportFiles: (files: FileList | null) => void;
  importTriggerRef?: React.RefObject<HTMLInputElement | null>;
}

function DockSvgIcon({ id }: { id: SystemDockId }) {
  const cls = 'w-[22px] h-[22px] sm:w-[24px] sm:h-[24px] lg:w-[26px] lg:h-[26px] overflow-visible';
  switch (id) {
    case 'controllers':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={cls}>
          <g className="jc-l">
            <path d="M7.2 3.8a3.2 3.2 0 0 0-3.2 3.2v10a3.2 3.2 0 0 0 3.2 3.2h3.1V3.8H7.2zm1 4.2a1.45 1.45 0 1 1 0 2.9 1.45 1.45 0 0 1 0-2.9z" />
          </g>
          <g className="jc-r">
            <path d="M13.7 3.8v16.4h3.1a3.2 3.2 0 0 0 3.2-3.2V7a3.2 3.2 0 0 0-3.2-3.2h-3.1zm2.55 9.1a1.45 1.45 0 1 1 0 2.9 1.45 1.45 0 0 1 0-2.9z" />
          </g>
        </svg>
      );
    case 'display':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls}>
          <defs>
            <clipPath id="sw2-disp-clip">
              <rect x="4.5" y="6.5" width="15" height="9" rx="1" />
            </clipPath>
          </defs>
          <rect x="2.8" y="4.8" width="18.4" height="12.4" rx="2.2" stroke="currentColor" strokeWidth="2.1" fill="currentColor" fillOpacity="0.14" />
          <g clipPath="url(#sw2-disp-clip)">
            <rect className="screen-gleam" x="7" y="5" width="5" height="12" transform="skewX(-20)" fill="currentColor" fillOpacity="0.45" opacity="0" />
          </g>
          <path d="M9 19.5h6M12 17.2v2.3" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'drivers':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls}>
          <rect x="6" y="6" width="12" height="12" rx="2.6" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="2.1" />
          <rect className="chip-core" x="9.5" y="9.5" width="5" height="5" rx="1" fill="currentColor" />
          <path d="M9.5 2.5V6M14.5 2.5V6M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'options':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls}>
          <path
            d="M12 3.2L19.5 7.4v9.2L12 20.8 4.5 16.6V7.4L12 3.2z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="2.05"
            strokeLinejoin="round"
          />
          <path
            d="M12 12v8.8M12 12l7.5-4.6M12 12L4.5 7.4"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <path
            className="mod-sparkle"
            d="M18.6 2.2l.75 1.85 1.85.75-1.85.75-.75 1.85-.75-1.85-1.85-.75 1.85-.75.75-1.85z"
            fill="currentColor"
          />
        </svg>
      );
    case 'album':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls}>
          <rect
            x="3.5"
            y="3.5"
            width="17"
            height="17"
            rx="3.5"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="2.15"
          />
          <circle className="album-sun" cx="8.8" cy="9" r="1.85" fill="currentColor" />
          <path
            d="M5.2 17.8l4.4-5.1 2.7 3 2.5-3.6 4 5.7H5.2z"
            fill="currentColor"
            className="album-peaks"
          />
        </svg>
      );
    case 'folder':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls}>
          <path
            d="M3.5 6.5a2 2 0 0 1 2-2h4.2l1.8 2h7a2 2 0 0 1 2 2v1.5H3.5V6.5z"
            fill="currentColor"
            fillOpacity="0.72"
          />
          <rect
            className="folder-doc"
            x="6.5"
            y="8.2"
            width="11"
            height="5"
            rx="1.2"
            fill="currentColor"
            fillOpacity="0.32"
          />
          <path
            className="folder-flap"
            d="M3 10.2h18v7.6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7.6z"
            fill="currentColor"
          />
        </svg>
      );
    case 'settings':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={cls}>
          <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L2.74 8.87a.49.49 0 0 0 .12.64l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.12.22.37.29.6.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z" />
        </svg>
      );
  }
}

export const SwitchHomeScreen: React.FC<SwitchHomeScreenProps> = ({
  games,
  focusedZone,
  focusedGameIndex,
  focusedDockIndex,
  executingDockIndex = null,
  suspendedGameId,
  suspendedProfile,
  albumCount,
  controllerMode,
  connectedGamepadName,
  captureHoldPct = 0,
  isRecordingVideo = false,
  recordingSecondsLeft = 0,
  onFocusGame,
  onFocusDock,
  onDockExecuteSound,
  onLaunchGame,
  onCloseSuspendedGame,
  onOpenOptions,
  onOpenAllSoftware,
  onOpenDockItem,
  onCycleControllerMode,
  onOpenControllers,
  onImportFiles,
  importTriggerRef,
}) => {
  const internalFileRef = useRef<HTMLInputElement>(null);
  const fileInputRef = importTriggerRef ?? internalFileRef;

  const gameRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const importSlotRef = useRef<HTMLButtonElement | null>(null);
  const allBtnRef = useRef<HTMLButtonElement | null>(null);
  const dockRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [clickedDockIdx, setClickedDockIdx] = useState<number | null>(null);
  const [dockFocusSeq, setDockFocusSeq] = useState(0);
  const [ctrlPop, setCtrlPop] = useState(false);
  const [showCtrlBubble, setShowCtrlBubble] = useState(false);
  const [isDraggingRom, setIsDraggingRom] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const heldOpenedRef = useRef(false);
  const bubbleTimerRef = useRef<number | null>(null);

  const selectedGame =
    focusedGameIndex < games.length ? games[focusedGameIndex] : null;
  const isSelectedSuspended = Boolean(
    selectedGame && suspendedGameId === selectedGame.id,
  );

  useEffect(() => {
    if (focusedZone === 'games') {
      const target =
        focusedGameIndex < games.length
          ? gameRefs.current[focusedGameIndex]
          : focusedGameIndex === games.length
            ? importSlotRef.current
            : allBtnRef.current;
      target?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [focusedGameIndex, focusedZone, games.length]);

  useEffect(() => {
    if (focusedZone === 'dock') {
      setDockFocusSeq((s) => s + 1);
      dockRefs.current[focusedDockIndex]?.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [focusedDockIndex, focusedZone]);

  const triggerCtrlCycle = () => {
    onCycleControllerMode();
    setCtrlPop(true);
    setShowCtrlBubble(true);
    window.setTimeout(() => setCtrlPop(false), 180);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setShowCtrlBubble(false), 1500);
  };

  return (
    <main
      className="relative z-10 flex flex-1 flex-col justify-between overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingRom(true);
      }}
      onDragLeave={() => setIsDraggingRom(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingRom(false);
        onImportFiles(e.dataTransfer.files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".nsp,.xci,.nro,.nso"
        className="hidden"
        onChange={(e) => {
          onImportFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {isDraggingRom && (
        <div className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--accent)] bg-black/60 text-white backdrop-blur-md">
          <FolderPlus className="mb-2 h-11 w-11 text-[var(--accent)]" />
          <p className="text-base font-extrabold">Solte o arquivo do jogo</p>
        </div>
      )}

      {/* Middle: Switch 2 Game Carousel */}
      <section className="flex flex-1 min-h-0 flex-col justify-center px-3 sm:px-6">
        <div className="no-scrollbar flex items-center gap-2 sm:gap-2.5 overflow-x-auto px-4 pt-7 pb-2">
          {games.map((game, idx) => {
            const focused = focusedZone === 'games' && focusedGameIndex === idx;
            const suspended = suspendedGameId === game.id;
            return (
              <div
                key={game.id}
                className="relative flex flex-none flex-col items-start w-[clamp(154px,42dvh,220px)]"
              >
                {focused && (
                  <div className="pointer-events-none absolute -top-6 left-0.5 max-w-[300px] whitespace-nowrap truncate text-[14.5px] lg:text-[16.5px] font-extrabold text-[var(--accent)]">
                    {game.title}
                  </div>
                )}

                <button
                  ref={(el) => {
                    gameRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => {
                    if (focused) {
                      onLaunchGame(game);
                    } else {
                      onFocusGame(idx);
                    }
                  }}
                  onDoubleClick={() => onLaunchGame(game)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onFocusGame(idx);
                    onOpenOptions(game);
                  }}
                  className={`sw2-btn-polish relative aspect-square w-[clamp(154px,42dvh,220px)] rounded-[11px] p-[2px] cursor-pointer text-left focus:outline-none ${
                    focused
                      ? 'sw2-ring-card bg-white z-10 scale-[1.035]'
                      : 'bg-transparent hover:scale-[1.018]'
                  }`}
                >
                  <div
                    className="relative flex h-full w-full flex-col justify-end overflow-hidden rounded-[9px]"
                    style={{
                      background:
                        game.bgGradient || 'linear-gradient(135deg,#00a8e8,#3a86ff)',
                    }}
                  >
                    {game.coverUrl && (
                      <img
                        src={game.coverUrl}
                        alt={game.title}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                    {suspended && suspendedProfile ? (
                      <div className="relative z-10 flex items-center gap-2 px-2.5 pb-2.5">
                        <div className="sw2-playing-avatar h-8 w-8 lg:h-9 lg:w-9 shrink-0 rounded-full bg-white p-[1.5px]">
                          <div
                            className={`h-full w-full overflow-hidden rounded-full ${
                              suspendedProfile.iconShadow ? 'avatar-shadow' : ''
                            }`}
                            style={{ backgroundColor: suspendedProfile.bgColor }}
                          >
                            <img
                              src={(AVATARS[suspendedProfile.avatarIdx] ?? AVATARS[0]).src}
                              alt={suspendedProfile.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        </div>
                        <div className="flex flex-1 min-w-0 items-center justify-center rounded-full border border-white/20 bg-[#0E1015]/92 px-2.5 py-1 text-[13px] lg:text-[14px] font-extrabold tracking-tight text-white">
                          Jogando
                        </div>
                      </div>
                    ) : (
                      <div className="relative z-10 p-3">
                        <p className="line-clamp-2 text-[15px] lg:text-[16.5px] font-extrabold leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                          {game.title}
                        </p>
                      </div>
                    )}
                  </div>
                </button>
              </div>
            );
          })}

          {/* Import ROM Slot */}
          <div className="relative flex-none w-[clamp(154px,42dvh,220px)]">
            {focusedZone === 'games' && focusedGameIndex === games.length && (
              <div className="pointer-events-none absolute -top-6 left-0.5 whitespace-nowrap text-[14.5px] lg:text-[16.5px] font-extrabold text-[var(--accent)]">
                Importar ROM
              </div>
            )}
            <button
              ref={importSlotRef}
              type="button"
              onClick={() => {
                if (focusedZone === 'games' && focusedGameIndex === games.length) {
                  onOpenDockItem('folder');
                } else {
                  onFocusGame(games.length);
                }
              }}
              title="Importar Jogos, Keys e Firmware"
              className={`sw2-btn-polish relative aspect-square w-[clamp(154px,42dvh,220px)] rounded-[11px] p-[2px] cursor-pointer focus:outline-none ${
                focusedZone === 'games' && focusedGameIndex === games.length
                  ? 'sw2-ring-card bg-white z-10 scale-[1.035]'
                  : 'bg-transparent hover:scale-[1.018]'
              }`}
            >
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-[9px] bg-[var(--slot-empty)]">
                <FolderPlus className="h-8 w-8 text-[var(--text)] opacity-80" />
                <span className="text-[14px] font-extrabold text-[var(--text)] opacity-85">
                  Importar
                </span>
              </div>
            </button>
          </div>

          {/* All Software Circle Button */}
          <div className="relative flex-none ml-2">
            {focusedZone === 'games' && focusedGameIndex >= games.length + 1 && (
              <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap text-[14.5px] lg:text-[16px] font-extrabold text-[var(--accent)]">
                Todos os Softwares
              </div>
            )}
            <button
              ref={allBtnRef}
              type="button"
              onClick={onOpenAllSoftware}
              onMouseEnter={() => onFocusGame(games.length + 1)}
              title="Todos os Softwares"
              className={`sw2-btn-polish flex h-[84px] w-[84px] lg:h-[96px] lg:w-[96px] flex-none items-center justify-center rounded-full border border-[var(--divider)] bg-[var(--surface)] text-[var(--text)] cursor-pointer ${
                focusedZone === 'games' && focusedGameIndex >= games.length + 1
                  ? 'sw2-ring scale-[1.06]'
                  : 'hover:scale-[1.06]'
              }`}
            >
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
                <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
                <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
                <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
              </svg>
            </button>
          </div>
        </div>
      </section>

      {/* Authentic Borderless Switch 2 Dock Pill with focused label cleanly beneath */}
      <section className="mt-auto flex flex-col items-center px-2 pb-0.5 shrink-0">
        <div className="no-scrollbar max-w-full overflow-x-auto px-2 py-1">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-[var(--dock-bg)] px-2.5 py-1.5">
            {DOCK_ITEMS.map((item, idx) => {
              const focused = focusedZone === 'dock' && focusedDockIndex === idx;
              const isExecuting = clickedDockIdx === idx || executingDockIndex === idx;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    dockRefs.current[idx] = el;
                  }}
                  type="button"
                  aria-label={item.label}
                  onMouseEnter={() => onFocusDock(idx)}
                    onClick={() => {
                      onFocusDock(idx);
                      onDockExecuteSound?.(item.id);
                      setClickedDockIdx(idx);
                      window.setTimeout(() => {
                        setClickedDockIdx(null);
                        onOpenDockItem(item.id);
                      }, 120);
                    }}
                    style={{ color: item.color }}
                    className={`sw2-btn-polish relative flex h-[42px] w-[42px] sm:h-[46px] sm:w-[46px] lg:h-[50px] lg:w-[50px] shrink-0 items-center justify-center rounded-full cursor-pointer focus:outline-none ${
                      item.animClass
                    } ${
                      focused
                        ? 'sw2-ring-dock dock-btn-focus bg-[var(--surface)] scale-[1.08] z-10'
                        : 'hover:bg-[var(--surface)]/70'
                    } ${isExecuting ? 'dock-btn-exec scale-95' : ''}`}
                  >
                    <DockSvgIcon key={focused ? `${item.id}-${dockFocusSeq}` : item.id} id={item.id} />
                    {item.id === 'album' && albumCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF4554] px-1 text-[9.5px] font-extrabold text-white">
                        {albumCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

        <div className="mt-0.5 h-[18px] text-[13px] lg:text-[14.5px] font-extrabold text-[var(--accent)]">
          {focusedZone === 'dock' ? DOCK_ITEMS[focusedDockIndex]?.label : ''}
        </div>
      </section>

      {/* Authentic Switch 2 Bottom Bar */}
      <footer className="relative flex items-center justify-between gap-2 px-5 pb-1.5 pt-0 text-[14px] lg:text-[15.5px] font-bold text-[var(--text)] sm:px-8 shrink-0">
        <div className="flex items-center gap-2.5">
          <div
            onPointerDown={() => {
              heldOpenedRef.current = false;
              holdTimerRef.current = window.setTimeout(() => {
                heldOpenedRef.current = true;
                onOpenControllers();
              }, 900);
            }}
            onPointerUp={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              if (!heldOpenedRef.current) triggerCtrlCycle();
            }}
            onPointerLeave={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              onOpenControllers();
            }}
            title={
              connectedGamepadName
                ? `${controllerMode} • ${connectedGamepadName}`
                : 'Alternar controle'
            }
            className={`sw2-btn-polish relative inline-flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[10px] px-2 py-1 ${
              ctrlPop ? 'scale-125' : ''
            }`}
          >
            <div
              className={`pointer-events-none absolute bottom-12 left-0 whitespace-nowrap rounded-[10px] border border-[var(--divider)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-extrabold text-[var(--text)] shadow-[0_6px_18px_rgba(0,0,0,0.22)] transition-all duration-150 ${
                showCtrlBubble ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0'
              }`}
            >
              {controllerMode}
            </div>

            <div className="flex gap-[3px]">
              <span className="h-[4px] w-[4px] rounded-[1px] bg-[#22C55E]" />
              <span
                className={`h-[4px] w-[4px] rounded-[1px] ${
                  connectedGamepadName ? 'bg-[#22C55E]' : 'bg-[var(--muted)] opacity-50'
                }`}
              />
              <span className="h-[4px] w-[4px] rounded-[1px] bg-[var(--muted)] opacity-50" />
              <span className="h-[4px] w-[4px] rounded-[1px] bg-[var(--muted)] opacity-50" />
            </div>

            <ControllerMiniSvg mode={controllerMode} />
          </div>

          {/* Active-only Recording / Hold Progress Indicator (triggered by physical Share/Capture button or F12) */}
          {(isRecordingVideo || captureHoldPct > 0) && (
            <div
              className={`pointer-events-none relative flex h-7 items-center gap-1.5 overflow-hidden rounded-full border px-2.5 text-[11.5px] font-extrabold ${
                isRecordingVideo
                  ? 'border-rose-500/60 bg-rose-500/18 text-rose-400'
                  : 'border-[var(--accent)]/50 bg-[var(--surface)]/90 text-[var(--accent)]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isRecordingVideo ? 'bg-rose-500 animate-pulse' : 'bg-[var(--accent)]'
                }`}
              />
              {isRecordingVideo ? (
                <span className="font-mono tabular-nums">REC {recordingSecondsLeft}s</span>
              ) : (
                <span className="font-mono tabular-nums">
                  Gravando em {Math.max(1, Math.ceil((5 * (100 - captureHoldPct)) / 100))}s
                </span>
              )}
              {captureHoldPct > 0 && !isRecordingVideo && (
                <span
                  className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[var(--accent)]"
                  style={{ width: `${Math.min(100, captureHoldPct)}%` }}
                />
              )}
            </div>
          )}
        </div>

        {/* Right Hint Caps */}
        <div className="flex items-center gap-4 sm:gap-5">
          {isSelectedSuspended && (
            <button
              type="button"
              onClick={onCloseSuspendedGame}
              className="sw2-btn-polish flex cursor-pointer items-center gap-1.5 hover:text-rose-500"
            >
              <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12.5px] font-black leading-none text-[var(--bg)]">
                X
              </span>
              <span>Fechar</span>
            </button>
          )}

          {selectedGame && (
            <button
              type="button"
              onClick={() => onOpenOptions(selectedGame)}
              className="sw2-btn-polish flex cursor-pointer items-center gap-1.5 hover:text-[var(--accent)]"
            >
              <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[var(--bg)]">
                <svg
                  width="12"
                  height="12"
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
              <span>Opções</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (focusedZone === 'games') {
                if (selectedGame) onLaunchGame(selectedGame);
                else if (focusedGameIndex === games.length) onOpenDockItem('folder');
                else onOpenAllSoftware();
              } else if (focusedZone === 'dock') {
                const dock = DOCK_ITEMS[focusedDockIndex];
                if (dock) {
                  onDockExecuteSound?.(dock.id);
                  onOpenDockItem(dock.id);
                }
              }
            }}
            className="sw2-btn-polish flex cursor-pointer items-center gap-1.5 hover:text-[var(--accent)]"
          >
            <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12.5px] font-black leading-none text-[var(--bg)]">
              A
            </span>
            <span>
              {selectedGame && focusedZone === 'games'
                ? isSelectedSuspended
                  ? 'Retomar'
                  : 'Iniciar'
                : 'OK'}
            </span>
          </button>
        </div>
      </footer>
    </main>
  );
};
