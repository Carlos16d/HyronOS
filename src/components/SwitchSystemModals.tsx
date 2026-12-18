import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  Film,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Languages,
  Moon,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AVATARS, BG_COLORS, CONTROLLER_MODES } from '../data/avatarsAndPalette';
import { CNX_TRANSLATIONS } from '../data/cnxTranslations';
import { AVAILABLE_LOCALES, GPU_DRIVER_PROFILES } from '../data/switch2Catalog';
import {
  GamepadNavAction,
  LiveGamepadTelemetry,
  readLiveGamepadState,
} from '../hooks/useGamepad';
import {
  ActiveModal,
  AlbumCapture,
  ControllerConfig,
  EmulatorSettings,
  GameEntry,
  GameGroup,
  KeyboardRequest,
  RomModItem,
  SwitchButton,
  SwitchTheme,
  SystemArchiveState,
  UserProfile,
  WallpaperPreset,
} from '../types/skyzu';
import { formatBytes } from '../utils/romParser';
import { downloadInConsolePackage, filterCnxTranslations } from '../utils/cnxUtils';
import {
  getControllerMapColumns,
  matchesSearchQuery,
  MenuPane,
  resolveIndexAfterRemoval,
  resolveTwoLevelBack,
  resolveTwoLevelEnter,
  stepArrayValue,
  stepClampedValue,
  stepIndex,
  toggleGroupMember,
} from '../utils/menuNav';
import { setSwitchSfxVolume, switchSfx, SwitchSfxKind } from '../utils/switchSfx';
import { GameBananaBrowser } from './GameBananaBrowser';
import { ControllerLargeSvg, Switch2HandheldSvg } from './SwitchControllerSvgs';

interface SwitchSystemModalsProps {
  activeModal: ActiveModal;
  games: GameEntry[];
  gameGroups: GameGroup[];
  selectedGame: GameEntry | null;
  settings: EmulatorSettings;
  controller: ControllerConfig;
  systemArchives: SystemArchiveState;
  connectedGamepadName: string | null;
  isFullscreen: boolean;
  isLandscapeRotated: boolean;
  album: AlbumCapture[];
  profiles: UserProfile[];
  activeProfile: UserProfile;
  suspendedGameId?: string | null;
  installedCnxIds: string[];
  navSignal: { seq: number; action: GamepadNavAction } | null;
  navHandlerRef?: React.MutableRefObject<((action: GamepadNavAction) => void) | null>;
  onClose: () => void;
  onNavigate: (modal: ActiveModal) => void;
  onLaunchGame: (game: GameEntry) => void;
  onCloseSuspendedGame?: () => void;
  onUpdateSettings: (patch: Partial<EmulatorSettings>) => void;
  onResetSettings: () => void;
  onUpdateController: (patch: Partial<ControllerConfig>) => void;
  onCycleControllerMode: () => void;
  onResetController: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => void;
  onDeleteProfile: (id: string) => void;
  onOpenKeyboard: () => void;
  onRequestKeyboard: (req: KeyboardRequest) => void;
  onUpdateGameMods: (gameId: string, kind: 'updates' | 'mods', items: RomModItem[]) => void;
  onToggleCnxTranslation: (id: string) => void;
  onCreateGroup: (name: string, gameIds: string[]) => void;
  onRenameGroup: (groupId: string, name: string) => void;
  onUpdateGroupGames: (groupId: string, gameIds: string[]) => void;
  onDeleteGroup: (groupId: string) => void;
  onToggleFavorite: (gameId: string) => void;
  onDeleteImported: (gameId: string) => void;
  onDeleteAlbumItem: (id: string) => void;
  onImportFiles: (files: FileList | null) => void;
  onImportArchiveFile: (kind: 'keys' | 'firmware' | 'saves', files: FileList | null) => void;
  onExportArchive: (kind: 'games' | 'keys' | 'firmware' | 'saves', shareMode?: boolean) => void;
  onToggleFullscreen: () => void;
  onToggleLandscapeRotate: () => void;
  onShowToast: (msg: string) => void;
  onPlayTone: (kind?: SwitchSfxKind) => void;
}

type ProfileTab = 'profile' | 'invites' | 'friends' | 'add' | 'settings';
type ProfileSub = 'main' | 'icon' | 'char' | 'bg';
type OptionsSub = 'main' | 'cnx' | 'banana' | 'updates' | 'mods' | 'header';
type SettingsTab = 'theme' | 'display' | 'audio' | 'language' | 'system';

const PROFILE_TABS: { id: ProfileTab; label: string }[] = [
  { id: 'profile', label: 'Perfil' },
  { id: 'invites', label: 'Convites' },
  { id: 'friends', label: 'Amigos' },
  { id: 'add', label: 'Adicionar' },
  { id: 'settings', label: 'Editar Perfil' },
];

const SETTINGS_TABS: { id: SettingsTab; label: string }[] = [
  { id: 'theme', label: 'Temas' },
  { id: 'display', label: 'Tela e Gráficos' },
  { id: 'audio', label: 'Áudio' },
  { id: 'language', label: 'Idioma' },
  { id: 'system', label: 'Console' },
];

const UPSCALERS: EmulatorSettings['upscaler'][] = ['Desligado', 'Bilinear', 'AMD FSR 1.0'];
const FSR_PRESETS: EmulatorSettings['fsrPreset'][] = [
  'Desempenho',
  'Qualidade',
  'Nitidez Máxima',
];
const AA_MODES: EmulatorSettings['antiAliasing'][] = ['Desligado', 'FXAA'];
const OUTPUT_SCALES: EmulatorSettings['outputScale'][] = [
  '1.0x (Nativa)',
  '1.25x',
  '1.5x',
  '1.75x',
  '2.0x',
  '2.5x',
  '3.0x',
  '3.5x',
  '4.0x',
];
const SYSTEM_REGIONS: EmulatorSettings['systemRegion'][] = [
  'Américas',
  'Europa',
  'Japão',
  'Coreia',
  'Taiwan',
];
const FPS_LIMITS: EmulatorSettings['maxFpsLimit'][] = [30, 60, 120];

const MAP_LABEL_TO_SWITCH: Record<string, SwitchButton> = {
  ZL: 'ZL',
  L: 'L',
  '-': 'Minus',
  L3: 'L3',
  '▲': 'DUp',
  '◀': 'DLeft',
  '▼': 'DDown',
  '▶': 'DRight',
  'SL (E)': 'SL_L',
  'SR (E)': 'SR_L',
  Captura: 'Capture',
  GL: 'GL',
  ZR: 'ZR',
  R: 'R',
  '+': 'Plus',
  HOME: 'Home',
  X: 'X',
  Y: 'Y',
  A: 'A',
  B: 'B',
  R3: 'R3',
  C: 'C',
  'SL (D)': 'SL_R',
  'SR (D)': 'SR_R',
  GR: 'GR',
};

function formatKeyBindingShort(code?: string): string {
  if (!code) return '---';
  return code
    .replace('Key', '')
    .replace('Arrow', '')
    .replace('Digit', '')
    .replace('Backspace', 'Bksp');
}

function SwitchTogglePill({ checked, label }: { checked: boolean; label?: string }) {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      {label && (
        <span
          className={`text-[13.5px] font-extrabold ${
            checked ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
          }`}
        >
          {label}
        </span>
      )}
      <span
        aria-hidden="true"
        className={`sw2-toggle-track ${
          checked ? 'bg-[var(--accent)]' : 'bg-[var(--surface-2)] border border-[var(--divider)]'
        }`}
      >
        <span
          className="sw2-toggle-thumb"
          style={{ transform: checked ? 'translateX(24px)' : 'translateX(0px)' }}
        />
      </span>
    </div>
  );
}

export const SwitchSystemModals: React.FC<SwitchSystemModalsProps> = ({
  activeModal,
  games,
  gameGroups,
  selectedGame,
  settings,
  controller,
  systemArchives,
  connectedGamepadName,
  isFullscreen,
  isLandscapeRotated,
  album,
  profiles,
  activeProfile,
  suspendedGameId,
  installedCnxIds,
  navSignal,
  navHandlerRef,
  onClose,
  onNavigate,
  onLaunchGame,
  onCloseSuspendedGame,
  onUpdateSettings,
  onResetSettings,
  onUpdateController,
  onCycleControllerMode,
  onResetController,
  onUpdateProfile,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onOpenKeyboard,
  onRequestKeyboard,
  onUpdateGameMods,
  onToggleCnxTranslation,
  onCreateGroup,
  onRenameGroup,
  onUpdateGroupGames,
  onDeleteGroup,
  onToggleFavorite,
  onDeleteImported,
  onDeleteAlbumItem,
  onImportFiles,
  onImportArchiveFile,
  onExportArchive,
  onToggleFullscreen,
  onToggleLandscapeRotate,
  onShowToast,
  onPlayTone,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);
  const keysInputRef = useRef<HTMLInputElement>(null);
  const fwInputRef = useRef<HTMLInputElement>(null);
  const saveInputRef = useRef<HTMLInputElement>(null);

  const [profTab, setProfTab] = useState<ProfileTab>('profile');
  const [profSub, setProfSub] = useState<ProfileSub>('main');
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState(false);
  const [profilePillIdx, setProfilePillIdx] = useState(0);
  const [optSub, setOptSub] = useState<OptionsSub>('main');
  const [cnxFilter, setCnxFilter] = useState<'all' | 'active'>('all');
  const [cnxQuery, setCnxQuery] = useState('');
  const [cnxSubFocus, setCnxSubFocus] = useState<'search' | 'rows'>('rows');
  const [cnxRowBtn, setCnxRowBtn] = useState<0 | 1>(0);
  const [cnxDlProgress, setCnxDlProgress] = useState<Record<string, number>>({});
  const [cnxDlDone, setCnxDlDone] = useState<Record<string, boolean>>({});
  const [allTab, setAllTab] = useState<'softwares' | 'groups'>('softwares');
  const [allGroupView, setAllGroupView] = useState<'list' | 'select' | 'detail'>('list');
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [draftGroupIds, setDraftGroupIds] = useState<string[]>([]);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupSearchQuery, setGroupSearchQuery] = useState('');
  const [groupSelectPane, setGroupSelectPane] = useState<'grid' | 'sidebar'>('grid');
  const [groupSidebarIdx, setGroupSidebarIdx] = useState<0 | 1>(1);
  const [albumViewerIdx, setAlbumViewerIdx] = useState<number | null>(null);
  const [importTab, setImportTab] = useState<'games' | 'keys' | 'firmware' | 'saves'>('games');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('theme');
  const [menuPane, setMenuPane] = useState<MenuPane>('sidebar');
  const [wallpaperChipFocus, setWallpaperChipFocus] = useState<number | null>(null);
  const [langPicker, setLangPicker] = useState<'language' | 'region' | null>(null);
  const [langPickerIdx, setLangPickerIdx] = useState(0);
  const [focusIdx, setFocusIdx] = useState<number>(0);
  const [mapFocus, setMapFocus] = useState<string>('A');
  const [mapSide, setMapSide] = useState<'diagram' | 'actions'>('diagram');
  const [mapActionIdx, setMapActionIdx] = useState<number>(0);
  const [diagramListeningBtn, setDiagramListeningBtn] = useState<SwitchButton | null>(null);
  const [livePad, setLivePad] = useState<LiveGamepadTelemetry>({
    connectedName: null,
    leftStick: { x: 0, y: 0 },
    rightStick: { x: 0, y: 0 },
    zlValue: 0,
    zrValue: 0,
    activeButtonIndices: [],
  });

  const lastSeqRef = useRef<number>(navSignal?.seq ?? 0);
  const bananaNavRef = useRef<((action: GamepadNavAction) => void) | null>(null);
  const focusedElRef = useRef<HTMLElement | null>(null);
  focusedElRef.current = null;

  const setFocusRef = (isFocused: boolean) => (el: HTMLElement | null) => {
    if (isFocused && el) {
      focusedElRef.current = el;
    }
  };

  const filteredCnx = useMemo(
    () => filterCnxTranslations(CNX_TRANSLATIONS, cnxFilter, cnxQuery, installedCnxIds),
    [cnxFilter, cnxQuery, installedCnxIds],
  );

  const filteredGroupGames = useMemo(
    () => games.filter((g) => matchesSearchQuery(g.title, groupSearchQuery)),
    [games, groupSearchQuery],
  );

  const selectedGroup = useMemo(
    () => gameGroups.find((g) => g.id === activeGroupId) ?? null,
    [activeGroupId, gameGroups],
  );

  const handleDownloadCnx = useCallback(
    async (entry: (typeof CNX_TRANSLATIONS)[number]) => {
      onPlayTone('select');
      setCnxDlProgress((p) => ({ ...p, [entry.id]: 15 }));
      const mode = await downloadInConsolePackage({
        url: entry.url,
        filename: `${entry.title.replace(/[^a-z0-9]+/gi, '_')}_PTBR.zip`,
        metadata: {
          title: entry.title,
          titleId: entry.titleId,
          size: entry.size,
          desc: entry.desc,
          source: 'CNX Updater',
        },
        onProgress: (pct) => {
          setCnxDlProgress((p) => ({ ...p, [entry.id]: pct }));
        },
      });
      setCnxDlDone((d) => ({ ...d, [entry.id]: true }));
      onPlayTone('snap');
      onShowToast(
        mode === 'remote'
          ? `Baixado no console: ${entry.title}`
          : `Pacote PT-BR salvo no console: ${entry.title}`,
      );
    },
    [onPlayTone, onShowToast],
  );

  const handleShareAlbumItem = useCallback(
    async (cap: AlbumCapture) => {
      onPlayTone('select');
      try {
        const res = await fetch(cap.dataUrl);
        const blob = await res.blob();
        const isVideo = cap.mediaType === 'video';
        const filename = isVideo ? `skyzu-clipe-${cap.id}.webm` : `skyzu-captura-${cap.id}.png`;
        if (typeof navigator.share === 'function') {
          const file = new File([blob], filename, {
            type: isVideo ? 'video/webm' : 'image/png',
          });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({ title: cap.title, files: [file] });
            onShowToast('Compartilhado!');
            return;
          }
        }
        const a = document.createElement('a');
        a.href = cap.dataUrl;
        a.download = filename;
        a.click();
        onShowToast(`Arquivo salvo para envio: ${filename}`);
      } catch {
        onShowToast('Pronto no Álbum para envio');
      }
    },
    [onPlayTone, onShowToast],
  );

  useEffect(() => {
    setProfSub('main');
    setConfirmDeleteProfile(false);
    setMenuPane('sidebar');
    setWallpaperChipFocus(null);
    setLangPicker(null);
    if (activeModal === 'settings') {
      setSettingsTab('theme');
    }
    setOptSub('main');
    setCnxFilter('all');
    setCnxQuery('');
    setCnxSubFocus('rows');
    setCnxRowBtn(0);
    setAllTab('softwares');
    setAllGroupView('list');
    setActiveGroupId(null);
    setDraftGroupIds([]);
    setEditingGroupId(null);
    setGroupSearchQuery('');
    setGroupSelectPane('grid');
    setGroupSidebarIdx(1);
    setAlbumViewerIdx(null);
    setDiagramListeningBtn(null);
    setMapSide('diagram');
    setMapFocus(controller.profileType === 'Joy-Con 2 (E)' ? 'ZL' : 'A');
    setMapActionIdx(0);
    setFocusIdx(0);
    lastSeqRef.current = navSignal?.seq ?? 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModal]);

  useEffect(() => {
    setConfirmDeleteProfile(false);
  }, [activeProfile.id, profTab, profSub]);

  // Live gamepad telemetry monitor inside unified mapping overlay
  useEffect(() => {
    if (activeModal !== 'mapping') return;
    let rafId = 0;
    let prevSig = '';
    const leftDz = controller.leftStickDeadzone ?? controller.deadzonePercent;
    const rightDz = controller.rightStickDeadzone ?? controller.deadzonePercent;
    const trigDz = controller.triggerDeadzone ?? controller.deadzonePercent;

    const poll = () => {
      const state = readLiveGamepadState(leftDz, rightDz, trigDz);
      const sig = `${state.connectedName ?? ''}|${state.leftStick.x},${state.leftStick.y}|${state.rightStick.x},${state.rightStick.y}|${state.zlValue},${state.zrValue}|${state.activeButtonIndices.join(',')}`;
      if (sig !== prevSig) {
        prevSig = sig;
        setLivePad(state);
      }
      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [
    activeModal,
    controller.deadzonePercent,
    controller.leftStickDeadzone,
    controller.rightStickDeadzone,
    controller.triggerDeadzone,
  ]);

  const handleTestRumble = useCallback(async () => {
    if (!controller.rumbleEnabled) {
      onShowToast('Ative a Vibração em Controles para testar');
      return;
    }
    onPlayTone('snap');
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const active = Array.from(pads).find((p) => p && p.connected);
    if (active && 'vibrationActuator' in active && active.vibrationActuator) {
      try {
        await active.vibrationActuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: 240,
          weakMagnitude: 0.5,
          strongMagnitude: 0.8,
        });
        onShowToast('HD Rumble 2 testado!');
        return;
      } catch {
        // ignore unsupported browser actuator
      }
    } else if ('vibrate' in navigator) {
      navigator.vibrate(180);
      onShowToast('Vibração testada!');
      return;
    }
    onShowToast('Vibração simulada');
  }, [controller.rumbleEnabled, onPlayTone, onShowToast]);

  const handleWallpaperFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          onPlayTone('snap');
          onUpdateSettings({ wallpaperPreset: 'custom', customWallpaperUrl: dataUrl });
          onShowToast('Plano de fundo aplicado');
        }
      };
      img.onerror = () => {
        onPlayTone('error');
        onShowToast('Não foi possível carregar a imagem');
      };
      img.src = result;
    };
    reader.readAsDataURL(f);
  };

  useEffect(() => {
    if (!diagramListeningBtn) return;
    const onCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code !== 'Escape') {
        onPlayTone('snap');
        onUpdateController({
          keyBindings: {
            ...controller.keyBindings,
            [diagramListeningBtn]: e.code,
          },
        });
        onShowToast(`${diagramListeningBtn}: ${e.code}`);
      }
      setDiagramListeningBtn(null);
    };
    window.addEventListener('keydown', onCaptureKey, true);
    return () => window.removeEventListener('keydown', onCaptureKey, true);
  }, [controller.keyBindings, diagramListeningBtn, onPlayTone, onShowToast, onUpdateController]);

  useEffect(() => {
    setFocusIdx(0);
    setWallpaperChipFocus(null);
    setLangPicker(null);
  }, [profSub, profTab, optSub, cnxFilter, cnxQuery, settingsTab, allTab]);

  useEffect(() => {
    if (activeModal === 'none') return;
    const raf = requestAnimationFrame(() => {
      const el = focusedElRef.current;
      if (!el) return;

      // Find nearest vertically scrollable container so top/bottom focus rings never clip
      let scroller: HTMLElement | null = el.parentElement;
      while (scroller) {
        const style = window.getComputedStyle(scroller);
        if (
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          scroller.scrollHeight > scroller.clientHeight + 2
        ) {
          break;
        }
        scroller = scroller.parentElement;
      }

      if (scroller) {
        const scrollerRect = scroller.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const elTopInScroll = elRect.top - scrollerRect.top + scroller.scrollTop;
        const elBottomInScroll = elTopInScroll + elRect.height;

        if (elTopInScroll < 36) {
          scroller.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (elBottomInScroll > scroller.scrollHeight - 44) {
          scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
          return;
        }
      }

      el.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'smooth',
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [
    activeModal,
    focusIdx,
    menuPane,
    wallpaperChipFocus,
    langPicker,
    langPickerIdx,
    profilePillIdx,
    profSub,
    profTab,
    optSub,
    cnxFilter,
    settingsTab,
    allTab,
    allGroupView,
    groupSearchQuery,
    groupSelectPane,
    groupSidebarIdx,
    albumViewerIdx,
    activeProfile.avatarIdx,
    activeProfile.bgColor,
    mapFocus,
    mapSide,
    mapActionIdx,
  ]);

  const handleProfileBack = useCallback(() => {
    if (profSub === 'char' || profSub === 'bg') {
      onPlayTone('back');
      setProfSub('icon');
    } else if (profSub === 'icon') {
      onPlayTone('back');
      setProfSub('main');
    } else {
      const res = resolveTwoLevelBack(menuPane);
      if (res.shouldClose) {
        onClose();
      } else {
        onPlayTone('back');
        setMenuPane(res.pane);
      }
    }
  }, [menuPane, onClose, onPlayTone, profSub]);

  const handleOptionsBack = useCallback(() => {
    if (optSub !== 'main') {
      onPlayTone('back');
      setOptSub('main');
    } else {
      onClose();
    }
  }, [onClose, onPlayTone, optSub]);

  const handleNavActionRef = useRef<(action: GamepadNavAction) => void>(() => {});
  handleNavActionRef.current = (action: GamepadNavAction) => {
    if (activeModal === 'none') return;

    if (action === 'Home') {
      onClose();
      return;
    }

    if (activeModal === 'sleep') {
      if (action === 'A' || action === 'B') onClose();
      return;
    }

    if (activeModal === 'profile') {
      if (action === 'B') {
        handleProfileBack();
        return;
      }
      if (profSub !== 'main' && action === 'Y') {
        onPlayTone(!activeProfile.iconShadow ? 'toggleOn' : 'toggleOff');
        onUpdateProfile({ iconShadow: !activeProfile.iconShadow });
        return;
      }
      if (profSub === 'main') {
        if (action === 'L' || action === 'R') {
          onPlayTone('tickList');
          const cur = PROFILE_TABS.findIndex((t) => t.id === profTab);
          const next = stepIndex(cur, action === 'R' ? 1 : -1, PROFILE_TABS.length);
          setProfTab(PROFILE_TABS[next].id);
          return;
        }

        if (menuPane === 'sidebar') {
          const cur = PROFILE_TABS.findIndex((t) => t.id === profTab);
          if (action === 'down' || action === 'up') {
            onPlayTone('tickList');
            const next = stepIndex(cur, action === 'down' ? 1 : -1, PROFILE_TABS.length);
            setProfTab(PROFILE_TABS[next].id);
          } else if (action === 'A' || action === 'right') {
            const res = resolveTwoLevelEnter(menuPane);
            if (res.changed) {
              onPlayTone('select');
              setMenuPane(res.pane);
              setFocusIdx(0);
              const activeIdx = Math.max(0, profiles.findIndex((p) => p.id === activeProfile.id));
              setProfilePillIdx(activeIdx);
            }
          }
          return;
        }

        // menuPane === 'content'
        if (profTab === 'settings') {
          const total = profiles.length > 1 ? 5 : 4;
          if (action === 'down') {
            onPlayTone('tickList');
            setConfirmDeleteProfile(false);
            setFocusIdx((i) => stepIndex(i, 1, total));
          } else if (action === 'up') {
            onPlayTone('tickList');
            setConfirmDeleteProfile(false);
            setFocusIdx((i) => stepIndex(i, -1, total));
          } else if (action === 'left') {
            onPlayTone('back');
            setMenuPane('sidebar');
          } else if (action === 'A') {
            if (focusIdx === 0) {
              onPlayTone('select');
              setProfSub('icon');
            } else if (focusIdx === 1) {
              onPlayTone('select');
              onOpenKeyboard();
            } else if (focusIdx === 2) {
              onPlayTone('select');
              galleryInputRef.current?.click();
            } else if (focusIdx === 3) {
              onCreateProfile();
            } else if (focusIdx === 4 && profiles.length > 1) {
              if (!confirmDeleteProfile) {
                onPlayTone('tickList');
                setConfirmDeleteProfile(true);
              } else {
                setConfirmDeleteProfile(false);
                onDeleteProfile(activeProfile.id);
              }
            }
          }
        } else if (profTab === 'profile') {
          const totalPills = profiles.length + 1; // profiles + "Criar Conta"
          if (action === 'right') {
            onPlayTone('tickList');
            setProfilePillIdx((i) => stepIndex(i, 1, totalPills));
          } else if (action === 'left') {
            onPlayTone('tickList');
            setProfilePillIdx((i) => stepIndex(i, -1, totalPills));
          } else if (action === 'A') {
            if (profilePillIdx < profiles.length) {
              const target = profiles[profilePillIdx];
              if (target) onSelectProfile(target.id);
            } else {
              onCreateProfile();
            }
          }
        }
      } else if (profSub === 'icon') {
        if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i + 1) % 3);
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i + 2) % 3);
        } else if (action === 'A') {
          onPlayTone('select');
          if (focusIdx === 0) setProfSub('char');
          else if (focusIdx === 1) setProfSub('bg');
          else setProfSub('main');
        }
      } else if (profSub === 'char') {
        const cur = activeProfile.avatarIdx;
        const cols = window.innerWidth >= 640 ? 6 : 4;
        if (action === 'right') {
          onPlayTone('tickList');
          onUpdateProfile({ avatarIdx: (cur + 1) % AVATARS.length });
        } else if (action === 'left') {
          onPlayTone('tickList');
          onUpdateProfile({ avatarIdx: (cur - 1 + AVATARS.length) % AVATARS.length });
        } else if (action === 'down') {
          onPlayTone('tickList');
          onUpdateProfile({ avatarIdx: (cur + cols) % AVATARS.length });
        } else if (action === 'up') {
          onPlayTone('tickList');
          onUpdateProfile({ avatarIdx: (cur - cols + AVATARS.length) % AVATARS.length });
        } else if (action === 'A') {
          onPlayTone('snap');
          setProfSub('icon');
        }
      } else if (profSub === 'bg') {
        const cur = Math.max(0, BG_COLORS.indexOf(activeProfile.bgColor));
        const cols = 6;
        if (action === 'right') {
          onPlayTone('tickList');
          onUpdateProfile({ bgColor: BG_COLORS[(cur + 1) % BG_COLORS.length] });
        } else if (action === 'left') {
          onPlayTone('tickList');
          onUpdateProfile({
            bgColor: BG_COLORS[(cur - 1 + BG_COLORS.length) % BG_COLORS.length],
          });
        } else if (action === 'down') {
          onPlayTone('tickList');
          onUpdateProfile({ bgColor: BG_COLORS[(cur + cols) % BG_COLORS.length] });
        } else if (action === 'up') {
          onPlayTone('tickList');
          onUpdateProfile({
            bgColor: BG_COLORS[(cur - cols + BG_COLORS.length) % BG_COLORS.length],
          });
        } else if (action === 'A') {
          onPlayTone('snap');
          setProfSub('icon');
        }
      }
      return;
    }

    if (activeModal === 'controllers') {
      if (action === 'B') {
        onClose();
        return;
      }
      if (action === 'L' || action === 'R') {
        const curIdx = CONTROLLER_MODES.indexOf(controller.profileType);
        const nextMode =
          CONTROLLER_MODES[stepIndex(curIdx, action === 'R' ? 1 : -1, CONTROLLER_MODES.length)];
        onPlayTone('snap');
        onUpdateController({ profileType: nextMode });
        return;
      }
      const total = 6;
      if (action === 'down') {
        onPlayTone('tickList');
        setFocusIdx((i) => (i + 1) % total);
      } else if (action === 'up') {
        onPlayTone('tickList');
        setFocusIdx((i) => (i - 1 + total) % total);
      } else if (action === 'A' || action === 'left' || action === 'right') {
        if (focusIdx === 0) {
          onPlayTone('snap');
          onCycleControllerMode();
        } else if (focusIdx === 1) {
          onPlayTone('select');
          onUpdateController({
            gamepadLayout: controller.gamepadLayout === 'nintendo' ? 'standard' : 'nintendo',
          });
        } else if (focusIdx === 2 && action === 'A') {
          onPlayTone('select');
          onNavigate('mapping');
        } else if (focusIdx === 3) {
          onPlayTone(!controller.autoMap ? 'toggleOn' : 'toggleOff');
          onUpdateController({ autoMap: !controller.autoMap });
        } else if (focusIdx === 4) {
          onPlayTone(!controller.onScreenControls ? 'toggleOn' : 'toggleOff');
          onUpdateController({ onScreenControls: !controller.onScreenControls });
        } else if (focusIdx === 5) {
          onPlayTone(!controller.rumbleEnabled ? 'toggleOn' : 'toggleOff');
          onUpdateController({ rumbleEnabled: !controller.rumbleEnabled });
        }
      }
      return;
    }

    if (activeModal === 'mapping') {
      if (action === 'B') {
        onPlayTone('back');
        if (diagramListeningBtn) setDiagramListeningBtn(null);
        else onNavigate('controllers');
        return;
      }

      if (action === 'L' || action === 'R') {
        const curIdx = CONTROLLER_MODES.indexOf(controller.profileType);
        const nextMode =
          CONTROLLER_MODES[stepIndex(curIdx, action === 'R' ? 1 : -1, CONTROLLER_MODES.length)];
        const cols = getControllerMapColumns(nextMode);
        onPlayTone('snap');
        onUpdateController({ profileType: nextMode });
        setMapSide('diagram');
        setMapFocus(nextMode === 'Joy-Con 2 (E)' ? cols.leftBtns[0] : cols.rightBtns[0]);
        setDiagramListeningBtn(null);
        return;
      }

      const { leftBtns, rightBtns } = getControllerMapColumns(controller.profileType);

      if (mapSide === 'diagram') {
        const inLeft = leftBtns.indexOf(mapFocus);
        const inRight = rightBtns.indexOf(mapFocus);
        if (action === 'down') {
          onPlayTone('tickList');
          if (inLeft >= 0) setMapFocus(leftBtns[stepIndex(inLeft, 1, leftBtns.length)]);
          else {
            const r = Math.max(0, inRight);
            setMapFocus(rightBtns[stepIndex(r, 1, rightBtns.length)]);
          }
        } else if (action === 'up') {
          onPlayTone('tickList');
          if (inLeft >= 0) setMapFocus(leftBtns[stepIndex(inLeft, -1, leftBtns.length)]);
          else {
            const r = Math.max(0, inRight);
            setMapFocus(rightBtns[stepIndex(r, -1, rightBtns.length)]);
          }
        } else if (action === 'right') {
          onPlayTone('tickList');
          if (inLeft >= 0) {
            setMapFocus(rightBtns[Math.min(inLeft, rightBtns.length - 1)]);
          } else {
            setMapSide('actions');
            setMapActionIdx(0);
          }
        } else if (action === 'left') {
          onPlayTone('tickList');
          if (inRight >= 0) {
            setMapFocus(leftBtns[Math.min(inRight, leftBtns.length - 1)]);
          }
        } else if (action === 'A') {
          onPlayTone('select');
          const mappedBtn = MAP_LABEL_TO_SWITCH[mapFocus];
          if (mappedBtn) {
            setDiagramListeningBtn(mappedBtn);
          }
        }
      } else {
        const totalActions = 6; // 0: L-Stick DZ, 1: R-Stick DZ, 2: Trigger DZ, 3: Test Rumble, 4: Reset, 5: Save
        const leftDz = controller.leftStickDeadzone ?? controller.deadzonePercent;
        const rightDz = controller.rightStickDeadzone ?? controller.deadzonePercent;
        const trigDz = controller.triggerDeadzone ?? 10;

        if (action === 'down') {
          onPlayTone('tickList');
          setMapActionIdx((i) => stepIndex(i, 1, totalActions));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setMapActionIdx((i) => stepIndex(i, -1, totalActions));
        } else if (action === 'left') {
          if (mapActionIdx === 0) {
            const next = stepClampedValue(leftDz, -2, 0, 40);
            onPlayTone('tickList');
            onUpdateController({ leftStickDeadzone: next, deadzonePercent: next });
          } else if (mapActionIdx === 1) {
            const next = stepClampedValue(rightDz, -2, 0, 40);
            onPlayTone('tickList');
            onUpdateController({ rightStickDeadzone: next });
          } else if (mapActionIdx === 2) {
            const next = stepClampedValue(trigDz, -2, 0, 40);
            onPlayTone('tickList');
            onUpdateController({ triggerDeadzone: next });
          } else {
            onPlayTone('tickList');
            setMapSide('diagram');
            setMapFocus(rightBtns[0]);
          }
        } else if (action === 'right') {
          if (mapActionIdx === 0) {
            const next = stepClampedValue(leftDz, 2, 0, 40);
            onPlayTone('tickList');
            onUpdateController({ leftStickDeadzone: next, deadzonePercent: next });
          } else if (mapActionIdx === 1) {
            const next = stepClampedValue(rightDz, 2, 0, 40);
            onPlayTone('tickList');
            onUpdateController({ rightStickDeadzone: next });
          } else if (mapActionIdx === 2) {
            const next = stepClampedValue(trigDz, 2, 0, 40);
            onPlayTone('tickList');
            onUpdateController({ triggerDeadzone: next });
          }
        } else if (action === 'A') {
          if (mapActionIdx === 3) {
            handleTestRumble();
          } else if (mapActionIdx === 4) {
            onPlayTone('snap');
            onResetController();
            onShowToast('Controle restaurado para o padrão');
          } else if (mapActionIdx === 5) {
            onPlayTone('snap');
            onShowToast('Mapeamento e calibração salvos!');
            onNavigate('controllers');
          }
        }
      }
      return;
    }

    const applyGraphicsItemStep = (idx: number, dir: 1 | -1) => {
      if (idx === 0) {
        onPlayTone(!settings.dockedMode ? 'toggleOn' : 'toggleOff');
        onUpdateSettings({ dockedMode: !settings.dockedMode });
      } else if (idx === 1) {
        onPlayTone('select');
        onUpdateSettings({
          outputScale: stepArrayValue(OUTPUT_SCALES, settings.outputScale, dir),
        });
      } else if (idx === 2) {
        onPlayTone('select');
        onUpdateSettings({
          upscaler: stepArrayValue(UPSCALERS, settings.upscaler, dir),
        });
      } else if (idx === 3) {
        onPlayTone('select');
        onUpdateSettings({
          fsrPreset: stepArrayValue(FSR_PRESETS, settings.fsrPreset, dir),
        });
      } else if (idx === 4) {
        onPlayTone('select');
        onUpdateSettings({
          antiAliasing: stepArrayValue(AA_MODES, settings.antiAliasing, dir),
        });
      } else if (idx === 5) {
        onPlayTone('select');
        onUpdateSettings({
          maxFpsLimit: stepArrayValue(FPS_LIMITS, settings.maxFpsLimit, dir),
        });
      } else if (idx === 6) {
        onPlayTone(!settings.hdrOutput ? 'toggleOn' : 'toggleOff');
        onUpdateSettings({ hdrOutput: !settings.hdrOutput });
      } else if (idx === 7) {
        onPlayTone(!settings.refreshRate120Hz ? 'toggleOn' : 'toggleOff');
        onUpdateSettings({ refreshRate120Hz: !settings.refreshRate120Hz });
      } else if (idx === 8) {
        onToggleFullscreen();
      } else if (idx === 9) {
        onToggleLandscapeRotate();
      }
    };

    if (activeModal === 'display') {
      if (action === 'B') {
        onClose();
        return;
      }
      const total = 10;
      if (action === 'down') {
        onPlayTone('tickList');
        setFocusIdx((i) => stepIndex(i, 1, total));
      } else if (action === 'up') {
        onPlayTone('tickList');
        setFocusIdx((i) => stepIndex(i, -1, total));
      } else if (action === 'left') {
        applyGraphicsItemStep(focusIdx, -1);
      } else if (action === 'right' || action === 'A') {
        applyGraphicsItemStep(focusIdx, 1);
      }
      return;
    }

    if (activeModal === 'drivers') {
      if (action === 'B') {
        onClose();
        return;
      }
      const total = GPU_DRIVER_PROFILES.length + 1;
      if (action === 'down') {
        onPlayTone('tickList');
        setFocusIdx((i) => (i + 1) % total);
      } else if (action === 'up') {
        onPlayTone('tickList');
        setFocusIdx((i) => (i - 1 + total) % total);
      } else if (action === 'A') {
        if (focusIdx < GPU_DRIVER_PROFILES.length) {
          onPlayTone('snap');
          const drv = GPU_DRIVER_PROFILES[focusIdx];
          onUpdateSettings({ activeDriverId: drv.id });
          onShowToast(`Driver: ${drv.name}`);
        } else {
          onPlayTone(!settings.bcnTextureDecompression ? 'toggleOn' : 'toggleOff');
          onUpdateSettings({ bcnTextureDecompression: !settings.bcnTextureDecompression });
        }
      }
      return;
    }

    if (activeModal === 'options' && selectedGame) {
      if (optSub === 'banana') {
        if (bananaNavRef.current) {
          bananaNavRef.current(action);
        } else if (action === 'B') {
          handleOptionsBack();
        }
        return;
      }
      if (action === 'B') {
        handleOptionsBack();
        return;
      }
      if (optSub === 'main') {
        const isSusp = suspendedGameId === selectedGame.id;
        const extraClose = isSusp && onCloseSuspendedGame ? 1 : 0;
        const total = 8 + extraClose + (selectedGame.isUserImported ? 1 : 0);
        if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i + 1) % total);
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i - 1 + total) % total);
        } else if (action === 'A') {
          if (focusIdx === 0) onLaunchGame(selectedGame);
          else if (focusIdx === 1) {
            onPlayTone('select');
            setOptSub('banana');
          } else if (focusIdx === 2) {
            onPlayTone('select');
            setOptSub('cnx');
          } else if (focusIdx === 3) {
            onPlayTone('select');
            setOptSub('updates');
          } else if (focusIdx === 4) {
            onPlayTone('select');
            setOptSub('mods');
          } else if (focusIdx === 5) {
            onPlayTone('select');
            onNavigate('display');
          } else if (focusIdx === 6) {
            onPlayTone('select');
            setOptSub('header');
          } else if (focusIdx === 7) {
            onPlayTone(!selectedGame.favorite ? 'toggleOn' : 'toggleOff');
            onToggleFavorite(selectedGame.id);
          } else if (isSusp && onCloseSuspendedGame && focusIdx === 8) {
            onCloseSuspendedGame();
            onClose();
          } else if (selectedGame.isUserImported) {
            onPlayTone('back');
            onDeleteImported(selectedGame.id);
            onClose();
          }
        }
      } else if (optSub === 'cnx') {
        if (action === 'L' || action === 'R') {
          onPlayTone('tickList');
          setCnxFilter((f) => (f === 'all' ? 'active' : 'all'));
          setFocusIdx(0);
          setCnxSubFocus('rows');
        } else if (action === 'up') {
          onPlayTone('tickList');
          if (cnxSubFocus === 'rows' && focusIdx === 0) {
            setCnxSubFocus('search');
          } else if (cnxSubFocus === 'rows') {
            setFocusIdx((i) => Math.max(0, i - 1));
          }
        } else if (action === 'down') {
          onPlayTone('tickList');
          if (cnxSubFocus === 'search') {
            if (filteredCnx.length > 0) {
              setCnxSubFocus('rows');
              setFocusIdx(0);
            }
          } else if (filteredCnx.length > 0) {
            setFocusIdx((i) => Math.min(filteredCnx.length - 1, i + 1));
          }
        } else if (action === 'left' || action === 'right') {
          onPlayTone('tickList');
          if (cnxSubFocus === 'search') {
            setCnxFilter((f) => (f === 'all' ? 'active' : 'all'));
          } else {
            setCnxRowBtn((b) => (b === 0 ? 1 : 0));
          }
        } else if (action === 'Y') {
          if (cnxSubFocus === 'rows') {
            const target = filteredCnx[focusIdx];
            if (target) void handleDownloadCnx(target);
          }
        } else if (action === 'A') {
          if (cnxSubFocus === 'search') {
            onPlayTone('select');
            onRequestKeyboard({
              prompt: 'Buscar tradução CNX (título ou Title ID)',
              initialValue: cnxQuery,
              maxLength: 32,
              allowEmpty: true,
              onConfirm: (val) => {
                setCnxQuery(val);
                setCnxSubFocus('rows');
                setFocusIdx(0);
              },
            });
          } else {
            const target = filteredCnx[focusIdx];
            if (target) {
              if (cnxRowBtn === 1) {
                void handleDownloadCnx(target);
              } else {
                const isApplied = installedCnxIds.includes(target.id);
                onPlayTone(!isApplied ? 'toggleOn' : 'toggleOff');
                onToggleCnxTranslation(target.id);
              }
            }
          }
        }
      } else if (optSub === 'updates' || optSub === 'mods') {
        const isUp = optSub === 'updates';
        const list = (isUp ? selectedGame.updates : selectedGame.mods) ?? [];
        const headerBtns = isUp ? 1 : 2;
        const total = list.length + headerBtns;
        if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i + 1) % total);
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i - 1 + total) % total);
        } else if (action === 'A') {
          if (!isUp && focusIdx === 0) {
            onPlayTone('select');
            setOptSub('banana');
          } else if (focusIdx === (isUp ? 0 : 1)) {
            onPlayTone('snap');
            const next: RomModItem[] = [
              ...list,
              { name: (isUp ? 'DLC Pack #' : 'Mod #') + (list.length + 1), enabled: true },
            ];
            onUpdateGameMods(selectedGame.id, optSub, next);
          } else {
            const targetIdx = focusIdx - headerBtns;
            const curItem = list[targetIdx];
            onPlayTone(curItem && !curItem.enabled ? 'toggleOn' : 'toggleOff');
            const next = list.map((it, idx) =>
              idx === targetIdx ? { ...it, enabled: !it.enabled } : it,
            );
            onUpdateGameMods(selectedGame.id, optSub, next);
          }
        }
      } else if (optSub === 'header' && action === 'A') {
        onPlayTone('back');
        setOptSub('main');
      }
      return;
    }

    if (activeModal === 'all-software') {
      const submitGroupSelection = () => {
        if (draftGroupIds.length === 0) {
          onPlayTone('error');
          onShowToast('Selecione ao menos 1 jogo para o grupo');
          return;
        }
        if (editingGroupId) {
          onUpdateGroupGames(editingGroupId, draftGroupIds);
          setAllGroupView('detail');
          setFocusIdx(0);
        } else {
          onPlayTone('select');
          const count = gameGroups.length + 1;
          onRequestKeyboard({
            prompt: 'Nome do Grupo',
            initialValue: `Grupo ${count}`,
            maxLength: 28,
            allowEmpty: false,
            onConfirm: (name) => {
              onCreateGroup(name, draftGroupIds);
              setAllGroupView('list');
              setFocusIdx(0);
            },
          });
        }
      };

      const openGroupSearch = () => {
        onPlayTone('select');
        onRequestKeyboard({
          prompt: 'Buscar jogo para o grupo',
          initialValue: groupSearchQuery,
          maxLength: 28,
          allowEmpty: true,
          onConfirm: (q) => {
            setGroupSearchQuery(q);
            setGroupSelectPane('grid');
            setFocusIdx(0);
          },
        });
      };

      if (allTab === 'groups' && allGroupView === 'select') {
        const cols = window.innerWidth >= 640 ? 5 : 3;
        if (action === 'B') {
          onPlayTone('back');
          setAllGroupView(editingGroupId ? 'detail' : 'list');
          setGroupSearchQuery('');
          setGroupSelectPane('grid');
          setFocusIdx(0);
          return;
        }
        if (action === 'Plus') {
          submitGroupSelection();
          return;
        }
        if (action === 'Y') {
          openGroupSearch();
          return;
        }

        if (groupSelectPane === 'sidebar') {
          if (action === 'left') {
            if (filteredGroupGames.length > 0) {
              onPlayTone('tickList');
              setGroupSelectPane('grid');
              setFocusIdx((i) => Math.min(i, filteredGroupGames.length - 1));
            }
          } else if (action === 'up' || action === 'down') {
            onPlayTone('tickList');
            setGroupSidebarIdx((i) => (i === 0 ? 1 : 0));
          } else if (action === 'A') {
            if (groupSidebarIdx === 0) openGroupSearch();
            else submitGroupSelection();
          }
          return;
        }

        if (filteredGroupGames.length > 0) {
          if (action === 'right') {
            if (
              (focusIdx + 1) % cols === 0 ||
              focusIdx >= filteredGroupGames.length - 1
            ) {
              onPlayTone('tickList');
              setGroupSelectPane('sidebar');
            } else {
              onPlayTone('tickList');
              setFocusIdx((i) => Math.min(filteredGroupGames.length - 1, i + 1));
            }
          } else if (action === 'left') {
            onPlayTone('tickList');
            setFocusIdx((i) => (i > 0 ? i - 1 : 0));
          } else if (action === 'down') {
            onPlayTone('tickList');
            setFocusIdx((i) => Math.min(filteredGroupGames.length - 1, i + cols));
          } else if (action === 'up') {
            onPlayTone('tickList');
            setFocusIdx((i) => Math.max(0, i - cols));
          } else if (action === 'A') {
            const g = filteredGroupGames[focusIdx];
            if (g) {
              const willAdd = !draftGroupIds.includes(g.id);
              onPlayTone(willAdd ? 'toggleOn' : 'toggleOff');
              setDraftGroupIds((prev) => toggleGroupMember(prev, g.id));
            }
          }
        } else if (action === 'right') {
          onPlayTone('tickList');
          setGroupSelectPane('sidebar');
        }
        return;
      }

      if (allTab === 'groups' && allGroupView === 'detail' && selectedGroup) {
        const groupGames = games.filter((g) => selectedGroup.gameIds.includes(g.id));
        const cols = window.innerWidth >= 640 ? 6 : 3;
        if (action === 'B') {
          onPlayTone('back');
          setAllGroupView('list');
          setFocusIdx(0);
          return;
        }
        if (action === 'Y') {
          onPlayTone('select');
          setEditingGroupId(selectedGroup.id);
          setDraftGroupIds(selectedGroup.gameIds);
          setGroupSearchQuery('');
          setGroupSelectPane('grid');
          setGroupSidebarIdx(1);
          setAllGroupView('select');
          setFocusIdx(0);
          return;
        }
        if (action === 'R') {
          onPlayTone('select');
          onRequestKeyboard({
            prompt: 'Renomear Grupo',
            initialValue: selectedGroup.name,
            maxLength: 28,
            allowEmpty: false,
            onConfirm: (name) => onRenameGroup(selectedGroup.id, name),
          });
          return;
        }
        if (action === 'X') {
          onDeleteGroup(selectedGroup.id);
          setAllGroupView('list');
          setActiveGroupId(null);
          setFocusIdx(0);
          return;
        }
        if (groupGames.length > 0) {
          if (action === 'right') {
            onPlayTone('tickList');
            setFocusIdx((i) => (i + 1) % groupGames.length);
          } else if (action === 'left') {
            onPlayTone('tickList');
            setFocusIdx((i) => (i - 1 + groupGames.length) % groupGames.length);
          } else if (action === 'down') {
            onPlayTone('tickList');
            setFocusIdx((i) => Math.min(groupGames.length - 1, i + cols));
          } else if (action === 'up') {
            onPlayTone('tickList');
            setFocusIdx((i) => Math.max(0, i - cols));
          } else if (action === 'A') {
            const g = groupGames[focusIdx];
            if (g) onLaunchGame(g);
          }
        }
        return;
      }

      if (action === 'B') {
        onClose();
        return;
      }
      if (action === 'L' || action === 'R') {
        onPlayTone('tickList');
        setAllTab((t) => (t === 'softwares' ? 'groups' : 'softwares'));
        setAllGroupView('list');
        setFocusIdx(0);
        return;
      }
      if (allTab === 'softwares') {
        const total = games.length + 1;
        const cols = window.innerWidth >= 640 ? 6 : 3;
        if (action === 'right') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i + 1) % total);
        } else if (action === 'left') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i - 1 + total) % total);
        } else if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => Math.min(total - 1, i + cols));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => Math.max(0, i - cols));
        } else if (action === 'A') {
          if (focusIdx < games.length) {
            onLaunchGame(games[focusIdx]);
          } else {
            onPlayTone('select');
            fileInputRef.current?.click();
          }
        }
      } else {
        // Grupos list: idx 0 = "+ Criar Grupo", idx 1..N = groups
        const total = 1 + gameGroups.length;
        const cols = window.innerWidth >= 640 ? 4 : 2;
        if (action === 'right') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i + 1) % total);
        } else if (action === 'left') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i - 1 + total) % total);
        } else if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => Math.min(total - 1, i + cols));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => Math.max(0, i - cols));
        } else if (action === 'A') {
          if (focusIdx === 0) {
            onPlayTone('select');
            setEditingGroupId(null);
            setDraftGroupIds([]);
            setGroupSearchQuery('');
            setGroupSelectPane('grid');
            setGroupSidebarIdx(1);
            setAllGroupView('select');
            setFocusIdx(0);
          } else {
            const grp = gameGroups[focusIdx - 1];
            if (grp) {
              onPlayTone('select');
              setActiveGroupId(grp.id);
              setAllGroupView('detail');
              setFocusIdx(0);
            }
          }
        } else if (action === 'X' && focusIdx > 0) {
          const grp = gameGroups[focusIdx - 1];
          if (grp) {
            onDeleteGroup(grp.id);
            setFocusIdx((i) => Math.max(0, i - 1));
          }
        }
      }
      return;
    }

    if (activeModal === 'import') {
      const importTabs: ('games' | 'keys' | 'firmware' | 'saves')[] = [
        'games',
        'keys',
        'firmware',
        'saves',
      ];
      if (action === 'B') {
        onClose();
        return;
      }
      if (action === 'L' || action === 'R') {
        onPlayTone('tickList');
        const cur = importTabs.indexOf(importTab);
        const next = stepIndex(cur, action === 'R' ? 1 : -1, importTabs.length);
        setImportTab(importTabs[next]);
        setFocusIdx(0);
        return;
      }
      const total = 3; // Importar, Exportar, Compartilhar
      if (action === 'down' || action === 'right') {
        onPlayTone('tickList');
        setFocusIdx((i) => (i + 1) % total);
      } else if (action === 'up' || action === 'left') {
        onPlayTone('tickList');
        setFocusIdx((i) => (i - 1 + total) % total);
      } else if (action === 'A') {
        if (focusIdx === 0) {
          onPlayTone('select');
          if (importTab === 'games') fileInputRef.current?.click();
          else if (importTab === 'keys') keysInputRef.current?.click();
          else if (importTab === 'firmware') fwInputRef.current?.click();
          else saveInputRef.current?.click();
        } else if (focusIdx === 1) {
          onExportArchive(importTab, false);
        } else {
          onExportArchive(importTab, true);
        }
      }
      return;
    }

    if (activeModal === 'settings') {
      const cycleTab = (dir: 1 | -1) => {
        onPlayTone('tickList');
        const cur = SETTINGS_TABS.findIndex((t) => t.id === settingsTab);
        const next = stepIndex(cur, dir, SETTINGS_TABS.length);
        setSettingsTab(SETTINGS_TABS[next].id);
      };

      if (action === 'L') {
        cycleTab(-1);
        return;
      }
      if (action === 'R') {
        cycleTab(1);
        return;
      }

      // Level 2 sub-focus: Language/Region picker list
      if (settingsTab === 'language' && langPicker) {
        const items = langPicker === 'language' ? AVAILABLE_LOCALES : SYSTEM_REGIONS;
        if (action === 'B') {
          onPlayTone('back');
          setLangPicker(null);
        } else if (action === 'down') {
          onPlayTone('tickList');
          setLangPickerIdx((i) => stepIndex(i, 1, items.length));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setLangPickerIdx((i) => stepIndex(i, -1, items.length));
        } else if (action === 'A') {
          onPlayTone('snap');
          if (langPicker === 'language') {
            const picked = AVAILABLE_LOCALES[langPickerIdx];
            if (picked) onUpdateSettings({ appLanguage: picked.code });
          } else {
            const picked = SYSTEM_REGIONS[langPickerIdx];
            if (picked) onUpdateSettings({ systemRegion: picked });
          }
          setLangPicker(null);
        }
        return;
      }

      // Level 2 sub-focus: Wallpaper preset chips inside Temas
      if (settingsTab === 'theme' && wallpaperChipFocus !== null) {
        const presets: WallpaperPreset[] = settings.customWallpaperUrl
          ? ['none', 'waves', 'aurora', 'neon', 'grid', 'custom']
          : ['none', 'waves', 'aurora', 'neon', 'grid'];
        const extraActions = settings.customWallpaperUrl ? 2 : 1; // Da Galeria (+ Limpar)
        const totalChips = presets.length + extraActions;
        if (action === 'B') {
          onPlayTone('back');
          setWallpaperChipFocus(null);
        } else if (action === 'right') {
          onPlayTone('tickList');
          setWallpaperChipFocus((i) => stepIndex(i ?? 0, 1, totalChips));
        } else if (action === 'left') {
          onPlayTone('tickList');
          setWallpaperChipFocus((i) => stepIndex(i ?? 0, -1, totalChips));
        } else if (action === 'down') {
          onPlayTone('tickList');
          setWallpaperChipFocus(null);
          setFocusIdx(4);
        } else if (action === 'up') {
          onPlayTone('tickList');
          setWallpaperChipFocus(null);
          const themes: SwitchTheme[] = ['white', 'gray', 'oled'];
          setFocusIdx(Math.max(0, themes.indexOf(settings.theme)));
        } else if (action === 'A') {
          if (wallpaperChipFocus < presets.length) {
            onPlayTone('snap');
            onUpdateSettings({ wallpaperPreset: presets[wallpaperChipFocus] });
          } else if (wallpaperChipFocus === presets.length) {
            onPlayTone('select');
            wallpaperInputRef.current?.click();
          } else {
            onPlayTone('back');
            onUpdateSettings({
              customWallpaperUrl: null,
              wallpaperPreset:
                settings.wallpaperPreset === 'custom' ? 'none' : settings.wallpaperPreset,
            });
            setWallpaperChipFocus(0);
            onShowToast('Foto removida');
          }
        }
        return;
      }

      // Level 0: Left Sidebar navigation
      if (menuPane === 'sidebar') {
        if (action === 'B') {
          onClose();
          return;
        }
        const cur = SETTINGS_TABS.findIndex((t) => t.id === settingsTab);
        if (action === 'down' || action === 'up') {
          onPlayTone('tickList');
          const next = stepIndex(cur, action === 'down' ? 1 : -1, SETTINGS_TABS.length);
          setSettingsTab(SETTINGS_TABS[next].id);
        } else if (action === 'A' || action === 'right') {
          const res = resolveTwoLevelEnter(menuPane);
          if (res.changed) {
            onPlayTone('select');
            setMenuPane(res.pane);
            setFocusIdx(0);
          }
        }
        return;
      }

      // Level 1: Right Content navigation (B always returns smoothly to sidebar!)
      if (action === 'B') {
        const res = resolveTwoLevelBack(menuPane);
        if (res.shouldClose) onClose();
        else {
          onPlayTone('back');
          setMenuPane(res.pane);
        }
        return;
      }

      if (settingsTab === 'theme') {
        const themes: SwitchTheme[] = ['white', 'gray', 'oled'];
        const activeThemeIdx = Math.max(0, themes.indexOf(settings.theme));
        if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i < 3 ? 3 : i === 3 ? 4 : activeThemeIdx));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i < 3 ? 4 : i === 4 ? 3 : activeThemeIdx));
        } else if (action === 'left') {
          if (focusIdx > 0 && focusIdx < 3) {
            onPlayTone('tickList');
            setFocusIdx((i) => i - 1);
          } else {
            onPlayTone('back');
            setMenuPane('sidebar');
          }
        } else if (action === 'right') {
          if (focusIdx < 2) {
            onPlayTone('tickList');
            setFocusIdx((i) => i + 1);
          } else if (focusIdx === 3) {
            const presets: WallpaperPreset[] = settings.customWallpaperUrl
              ? ['none', 'waves', 'aurora', 'neon', 'grid', 'custom']
              : ['none', 'waves', 'aurora', 'neon', 'grid'];
            onPlayTone('select');
            setWallpaperChipFocus(Math.max(0, presets.indexOf(settings.wallpaperPreset)));
          } else if (focusIdx === 4) {
            const nextDyn = !settings.dynamicBackground;
            onPlayTone(nextDyn ? 'toggleOn' : 'toggleOff');
            onUpdateSettings({ dynamicBackground: nextDyn });
          }
        } else if (action === 'A') {
          if (focusIdx < 3) {
            onPlayTone('snap');
            onUpdateSettings({ theme: themes[focusIdx] });
          } else if (focusIdx === 3) {
            const presets: WallpaperPreset[] = settings.customWallpaperUrl
              ? ['none', 'waves', 'aurora', 'neon', 'grid', 'custom']
              : ['none', 'waves', 'aurora', 'neon', 'grid'];
            onPlayTone('select');
            setWallpaperChipFocus(Math.max(0, presets.indexOf(settings.wallpaperPreset)));
          } else if (focusIdx === 4) {
            const nextDyn = !settings.dynamicBackground;
            onPlayTone(nextDyn ? 'toggleOn' : 'toggleOff');
            onUpdateSettings({ dynamicBackground: nextDyn });
          }
        }
      } else if (settingsTab === 'display') {
        const total = 10;
        if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => stepIndex(i, 1, total));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => stepIndex(i, -1, total));
        } else if (action === 'left') {
          applyGraphicsItemStep(focusIdx, -1);
        } else if (action === 'right' || action === 'A') {
          applyGraphicsItemStep(focusIdx, 1);
        }
      } else if (settingsTab === 'audio') {
        const total = 2;
        if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => stepIndex(i, 1, total));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => stepIndex(i, -1, total));
        } else if (focusIdx === 1 && (action === 'left' || action === 'right')) {
          const delta = action === 'right' ? 10 : -10;
          const nextVol = stepClampedValue(settings.audioVolume, delta, 0, 100);
          setSwitchSfxVolume(nextVol);
          onUpdateSettings({
            audioVolume: nextVol,
            ...(nextVol > 0 && !settings.uiSoundsEnabled ? { uiSoundsEnabled: true } : {}),
          });
          if (nextVol > 0) switchSfx.play(true, 'tickList');
        } else if (focusIdx === 1 && action === 'A') {
          setSwitchSfxVolume(settings.audioVolume);
          if (settings.audioVolume > 0) switchSfx.play(true, 'select');
        } else if (focusIdx === 0 && (action === 'A' || action === 'right')) {
          onPlayTone(!settings.uiSoundsEnabled ? 'toggleOn' : 'toggleOff');
          onUpdateSettings({ uiSoundsEnabled: !settings.uiSoundsEnabled });
        } else if (focusIdx === 0 && action === 'left') {
          onPlayTone('back');
          setMenuPane('sidebar');
        }
      } else if (settingsTab === 'language') {
        const total = 2;
        if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => stepIndex(i, 1, total));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => stepIndex(i, -1, total));
        } else if (action === 'left' || action === 'right') {
          const dir = action === 'left' ? -1 : 1;
          onPlayTone('select');
          if (focusIdx === 0) {
            const cur = Math.max(0, AVAILABLE_LOCALES.findIndex((l) => l.code === settings.appLanguage));
            const next = stepIndex(cur, dir, AVAILABLE_LOCALES.length);
            onUpdateSettings({ appLanguage: AVAILABLE_LOCALES[next].code });
          } else {
            const cur = Math.max(0, SYSTEM_REGIONS.indexOf(settings.systemRegion));
            const next = stepIndex(cur, dir, SYSTEM_REGIONS.length);
            onUpdateSettings({ systemRegion: SYSTEM_REGIONS[next] });
          }
        } else if (action === 'A') {
          onPlayTone('select');
          if (focusIdx === 0) {
            setLangPickerIdx(
              Math.max(0, AVAILABLE_LOCALES.findIndex((l) => l.code === settings.appLanguage)),
            );
            setLangPicker('language');
          } else {
            setLangPickerIdx(Math.max(0, SYSTEM_REGIONS.indexOf(settings.systemRegion)));
            setLangPicker('region');
          }
        }
      } else if (settingsTab === 'system') {
        if (action === 'left') {
          onPlayTone('back');
          setMenuPane('sidebar');
        } else if (action === 'A') {
          onPlayTone('snap');
          onResetSettings();
          onShowToast('Padrão restaurado');
        }
      }
      return;
    }

    if (activeModal === 'album') {
      if (albumViewerIdx !== null) {
        if (action === 'B') {
          onPlayTone('back');
          setFocusIdx(albumViewerIdx);
          setAlbumViewerIdx(null);
          return;
        }
        if (album.length > 0) {
          if (action === 'right') {
            onPlayTone('tickList');
            setAlbumViewerIdx((i) => stepIndex(i ?? 0, 1, album.length));
          } else if (action === 'left') {
            onPlayTone('tickList');
            setAlbumViewerIdx((i) => stepIndex(i ?? 0, -1, album.length));
          } else if (action === 'Y') {
            const cap = album[albumViewerIdx];
            if (cap) void handleShareAlbumItem(cap);
          } else if (action === 'X') {
            const cap = album[albumViewerIdx];
            if (cap) {
              onPlayTone('back');
              onDeleteAlbumItem(cap.id);
              const nextIdx = resolveIndexAfterRemoval(albumViewerIdx, album.length - 1);
              setAlbumViewerIdx(nextIdx);
              setFocusIdx(nextIdx ?? 0);
              onShowToast('Captura excluída');
            }
          }
        }
        return;
      }

      if (action === 'B') {
        onClose();
        return;
      }
      if (album.length > 0) {
        const cols = window.innerWidth >= 640 ? 3 : 1;
        if (action === 'right') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i + 1) % album.length);
        } else if (action === 'left') {
          onPlayTone('tickList');
          setFocusIdx((i) => (i - 1 + album.length) % album.length);
        } else if (action === 'down') {
          onPlayTone('tickList');
          setFocusIdx((i) => Math.min(album.length - 1, i + cols));
        } else if (action === 'up') {
          onPlayTone('tickList');
          setFocusIdx((i) => Math.max(0, i - cols));
        } else if (action === 'A') {
          if (album[focusIdx]) {
            onPlayTone('select');
            setAlbumViewerIdx(focusIdx);
          }
        } else if (action === 'Y') {
          const cap = album[focusIdx];
          if (cap) void handleShareAlbumItem(cap);
        } else if (action === 'X') {
          const cap = album[focusIdx];
          if (cap) {
            onPlayTone('back');
            onDeleteAlbumItem(cap.id);
            const nextIdx = resolveIndexAfterRemoval(focusIdx, album.length - 1);
            setFocusIdx(nextIdx ?? 0);
            onShowToast('Captura excluída');
          }
        }
      }
      return;
    }

    if (action === 'B') {
      onClose();
    }
  };

  useEffect(() => {
    if (!navHandlerRef) return;
    navHandlerRef.current = (action) => handleNavActionRef.current(action);
    return () => {
      navHandlerRef.current = null;
    };
  }, [navHandlerRef]);

  useEffect(() => {
    if (activeModal === 'none' || !navSignal) return;
    if (activeModal === 'options' && optSub === 'banana') return;
    if (navSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = navSignal.seq;
    handleNavActionRef.current(navSignal.action);
  }, [activeModal, navSignal, optSub]);

  if (activeModal === 'none') return null;

  if (activeModal === 'sleep') {
    return (
      <div
        onClick={onClose}
        className="ov-anim absolute inset-0 z-40 flex cursor-pointer flex-col items-center justify-center bg-black/95 px-6 text-center text-white"
      >
        <Moon className="mb-4 h-14 w-14 text-[#52CAFF] animate-pulse" />
        <p className="text-xl font-extrabold">Modo de Descanso</p>
        <p className="mt-1.5 text-sm font-semibold text-zinc-300">
          Toque ou pressione B para voltar
        </p>
      </div>
    );
  }

  const avatar = AVATARS[activeProfile.avatarIdx] ?? AVATARS[0];

  const renderOverlayHeader = (
    title: React.ReactNode,
    _onBack: () => void,
    leftAvatar?: boolean,
  ) => (
    <div className="flex items-center gap-2.5 border-b border-[var(--divider)] pb-1.5 sm:pb-2 shrink-0">
      {leftAvatar ? (
        <div
          className={`h-8 w-8 overflow-hidden rounded-full flex items-center justify-center ${
            activeProfile.iconShadow ? 'avatar-shadow' : ''
          }`}
          style={{ backgroundColor: activeProfile.bgColor }}
        >
          <img src={avatar.src} alt="" className="h-full w-full object-cover" />
        </div>
      ) : (
        <div className="h-5 w-1.5 rounded-[2px] bg-[var(--accent)]" />
      )}
      <div className="flex flex-1 items-center gap-2.5 text-[18px] sm:text-[20px] font-extrabold text-[var(--text)] truncate">
        {title}
      </div>
    </div>
  );

  const renderFooterHints = (
    leftHint: React.ReactNode,
    onBack: () => void,
    aLabel?: string,
  ) => (
    <div className="flex items-center justify-between border-t border-[var(--divider)] pt-1.5 sm:pt-2 text-[13px] font-bold text-[var(--muted)] shrink-0">
      <span className="truncate pr-2">{leftHint}</span>
      <div className="flex items-center gap-5 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="sw2-btn-polish flex cursor-pointer items-center gap-1.5 font-bold text-[var(--text)] hover:text-[var(--accent)]"
        >
          <span className="inline-flex h-[19px] w-[19px] sm:h-[20px] sm:w-[20px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12px] font-black leading-none text-[var(--bg)]">
            B
          </span>
          <span>Voltar</span>
        </button>
        {aLabel && (
          <span className="flex items-center gap-1.5 font-bold text-[var(--text)]">
            <span className="inline-flex h-[19px] w-[19px] sm:h-[20px] sm:w-[20px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12px] font-black leading-none text-[var(--bg)]">
              A
            </span>
            <span>{aLabel}</span>
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={`${
        activeModal === 'album' ? 'album-open-anim' : 'ov-anim'
      } absolute inset-0 z-30 flex flex-col bg-[var(--bg)] px-3.5 pt-2.5 pb-2 text-[var(--text)] sm:px-6`}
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
      <input
        ref={keysInputRef}
        type="file"
        accept=".keys,.txt"
        className="hidden"
        onChange={(e) => {
          onImportArchiveFile('keys', e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={fwInputRef}
        type="file"
        accept=".zip,.nca,.bin"
        className="hidden"
        onChange={(e) => {
          onImportArchiveFile('firmware', e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={saveInputRef}
        type="file"
        accept=".json,.sav,.bin,.zip"
        className="hidden"
        onChange={(e) => {
          onImportArchiveFile('saves', e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onShowToast(`Imagem: ${f.name}`);
          e.target.value = '';
        }}
      />
      <input
        ref={wallpaperInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleWallpaperFileChange}
      />

      {/* PROFILE OVERLAY */}
      {activeModal === 'profile' && (
        <>
          {renderOverlayHeader(
            profSub === 'icon'
              ? 'Editar Ícone'
              : profSub === 'char'
                ? 'Personagem'
                : profSub === 'bg'
                  ? 'Cor de Fundo'
                  : `Perfil de ${activeProfile.name}`,
            handleProfileBack,
            true,
          )}

          <div className="flex flex-1 min-h-0 flex-col sm:flex-row gap-3 sm:gap-4 overflow-hidden py-1">
            {profSub === 'main' && (
              <div className="flex sm:w-[27%] flex-wrap sm:flex-nowrap sm:flex-col gap-1.5 border-b sm:border-b-0 sm:border-r border-[var(--divider)] px-1.5 py-1.5 sm:pr-3 overflow-y-auto shrink-0">
                {PROFILE_TABS.map((tab) => {
                  const active = profTab === tab.id;
                  const sidebarFocused = menuPane === 'sidebar' && active;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        onPlayTone('tickList');
                        setProfTab(tab.id);
                        setMenuPane('content');
                      }}
                      className={`sw2-btn-polish flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-[14px] sm:text-[15px] font-extrabold cursor-pointer ${
                        active
                          ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--divider)]'
                          : 'text-[var(--text)] hover:bg-[var(--surface)]/60'
                      } ${sidebarFocused ? 'sw2-ring-row z-10' : ''}`}
                    >
                      <span
                        className={`h-4 w-[3.5px] rounded-[2px] bg-[var(--accent)] ${
                          active ? 'opacity-100' : 'opacity-0 hidden sm:inline-block'
                        }`}
                      />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div key={`${profTab}-${profSub}`} className="flex-1 min-h-0 overflow-y-auto px-1.5 pt-1 pb-2">
              {profSub === 'main' && profTab === 'profile' && (
                <div className="pane-anim space-y-3 px-1">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] px-1 py-2.5">
                    <div className="flex items-center gap-4">
                      <div
                        className={`h-16 w-16 overflow-hidden rounded-full flex items-center justify-center ${
                          activeProfile.iconShadow ? 'avatar-shadow' : ''
                        }`}
                        style={{ backgroundColor: activeProfile.bgColor }}
                      >
                        <img src={avatar.src} alt="" className="h-full w-full object-cover" />
                      </div>
                      <div>
                        <div className="text-[20px] sm:text-[22px] font-extrabold text-[var(--text)]">
                          {activeProfile.name}
                        </div>
                        <div className="text-[13.5px] font-bold text-[var(--muted)]">
                          {activeProfile.friendCode}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 p-1">
                      {profiles.map((p, idx) => {
                        const pAv = AVATARS[p.avatarIdx] ?? AVATARS[0];
                        const isCurr = p.id === activeProfile.id;
                        const isFocused = menuPane === 'content' && profilePillIdx === idx;
                        return (
                          <button
                            key={p.id}
                            ref={setFocusRef(isFocused)}
                            type="button"
                            onClick={() => {
                              setMenuPane('content');
                              setProfilePillIdx(idx);
                              onSelectProfile(p.id);
                            }}
                            className={`sw2-btn-polish flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13.5px] font-extrabold border cursor-pointer ${
                              isCurr
                                ? 'border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]'
                                : 'border-[var(--divider)] bg-[var(--surface)] text-[var(--muted)]'
                            } ${isFocused ? 'sw2-ring z-10' : ''}`}
                          >
                            <span
                              className="h-6 w-6 overflow-hidden rounded-full"
                              style={{ backgroundColor: p.bgColor }}
                            >
                              <img src={pAv.src} alt="" className="h-full w-full object-cover" />
                            </span>
                            {p.name}
                          </button>
                        );
                      })}
                      <button
                        ref={setFocusRef(menuPane === 'content' && profilePillIdx === profiles.length)}
                        type="button"
                        onClick={() => {
                          setMenuPane('content');
                          setProfilePillIdx(profiles.length);
                          onCreateProfile();
                        }}
                        className={`sw2-btn-polish flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-extrabold border border-dashed border-[var(--accent)]/60 bg-[var(--surface)] text-[var(--accent)] cursor-pointer hover:bg-[var(--surface-2)] ${
                          menuPane === 'content' && profilePillIdx === profiles.length
                            ? 'sw2-ring z-10'
                            : ''
                        }`}
                      >
                        <UserPlus className="h-4 w-4" />
                        <span>Criar Conta</span>
                      </button>
                    </div>
                  </div>

                  <div className="px-1 pt-1 text-[13.5px] font-extrabold text-[var(--muted)]">
                    Jogos Recentes
                  </div>
                  {games.slice(0, 3).map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center gap-3.5 border-b border-[var(--divider)] px-1 py-2.5"
                    >
                      <div
                        className="h-13 w-13 shrink-0 overflow-hidden rounded-xl"
                        style={{ background: g.bgGradient || '#00a8e8' }}
                      >
                        {g.coverUrl && (
                          <img
                            src={g.coverUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div>
                        <div className="text-[15.5px] font-extrabold">{g.title}</div>
                        <div className="text-[13px] font-semibold text-[var(--muted)]">
                          {g.lastPlayed ?? 'Recente'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {profSub === 'main' &&
                (profTab === 'invites' || profTab === 'friends' || profTab === 'add') && (
                  <div className="pane-anim space-y-3 py-4 px-2">
                    <div className="rounded-xl border border-[var(--divider)] bg-[var(--surface)] p-4">
                      <p className="text-[15px] font-extrabold">Código de Amigo</p>
                      <p className="mt-1.5 font-mono text-[18px] font-extrabold text-[var(--accent)]">
                        {activeProfile.friendCode}
                      </p>
                    </div>
                  </div>
                )}

              {profSub === 'main' && profTab === 'settings' && (
                <div className="pane-anim space-y-1.5 px-2 pt-1 pb-2">
                  <button
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 0)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(0);
                      onPlayTone('select');
                      setProfSub('icon');
                    }}
                    className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 text-left cursor-pointer ${
                      menuPane === 'content' && focusIdx === 0 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    <span className="font-extrabold text-[14.5px] sm:text-[15px]">Editar Ícone</span>
                    <div
                      className={`h-7 w-7 overflow-hidden rounded-full ${
                        activeProfile.iconShadow ? 'avatar-shadow' : ''
                      }`}
                      style={{ backgroundColor: activeProfile.bgColor }}
                    >
                      <img src={avatar.src} alt="" className="h-full w-full object-cover" />
                    </div>
                  </button>

                  <button
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 1)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(1);
                      onPlayTone('select');
                      onOpenKeyboard();
                    }}
                    className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 text-left cursor-pointer ${
                      menuPane === 'content' && focusIdx === 1 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    <span className="font-extrabold text-[14.5px] sm:text-[15px]">Alterar Apelido</span>
                    <span className="text-[14.5px] sm:text-[15px] font-extrabold text-[var(--accent)]">
                      {activeProfile.name}
                    </span>
                  </button>

                  <button
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 2)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(2);
                      onPlayTone('select');
                      galleryInputRef.current?.click();
                    }}
                    className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 text-left cursor-pointer ${
                      menuPane === 'content' && focusIdx === 2 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    <span className="font-extrabold text-[14.5px] sm:text-[15px]">Foto da Galeria</span>
                    <span className="text-[13px] font-bold text-[var(--accent)]">Escolher ›</span>
                  </button>

                  <button
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 3)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(3);
                      setConfirmDeleteProfile(false);
                      onCreateProfile();
                    }}
                    className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 text-left cursor-pointer ${
                      menuPane === 'content' && focusIdx === 3 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    <span className="flex items-center gap-2 font-extrabold text-[14.5px] sm:text-[15px]">
                      <UserPlus className="h-4 w-4 text-[var(--accent)]" />
                      <span>Criar Nova Conta</span>
                    </span>
                    <span className="text-[12.5px] font-bold text-[var(--muted)]">
                      {profiles.length} conta{profiles.length > 1 ? 's' : ''}
                    </span>
                  </button>

                  {profiles.length > 1 ? (
                    <button
                      ref={setFocusRef(menuPane === 'content' && focusIdx === 4)}
                      type="button"
                      onClick={() => {
                        setMenuPane('content');
                        setFocusIdx(4);
                        if (!confirmDeleteProfile) {
                          onPlayTone('tickList');
                          setConfirmDeleteProfile(true);
                        } else {
                          setConfirmDeleteProfile(false);
                          onDeleteProfile(activeProfile.id);
                        }
                      }}
                      className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border px-3.5 py-2 text-left cursor-pointer ${
                        confirmDeleteProfile
                          ? 'border-rose-500 bg-rose-500/18 text-rose-500'
                          : 'border-rose-500/35 bg-[var(--surface)] text-rose-500'
                      } ${menuPane === 'content' && focusIdx === 4 ? 'sw2-ring-row z-10' : ''}`}
                    >
                      <span className="flex items-center gap-2 font-extrabold text-[14.5px] sm:text-[15px]">
                        <UserMinus className="h-4 w-4" />
                        <span>
                          {confirmDeleteProfile
                            ? `Confirmar exclusão de ${activeProfile.name}?`
                            : 'Excluir Conta Atual'}
                        </span>
                      </span>
                      <span className="text-[12.5px] font-extrabold">
                        {confirmDeleteProfile ? 'Toque novamente ›' : 'Excluir ›'}
                      </span>
                    </button>
                  ) : (
                    <p className="px-2 pt-0.5 text-[12px] font-semibold text-[var(--muted)]">
                      Crie outra conta se desejar alternar ou excluir perfis.
                    </p>
                  )}
                </div>
              )}

              {(profSub === 'icon' || profSub === 'char' || profSub === 'bg') && (
                <div className="flex h-full flex-col sm:flex-row items-center gap-5 p-1">
                  <div className="flex sm:w-[36%] flex-col items-center justify-center gap-3">
                    <div
                      key={`${activeProfile.avatarIdx}-${activeProfile.bgColor}`}
                      className={`preview-pop h-[120px] w-[120px] sm:h-[148px] sm:w-[148px] overflow-hidden rounded-full transition-colors ${
                        activeProfile.iconShadow ? 'avatar-shadow' : ''
                      }`}
                      style={{ backgroundColor: activeProfile.bgColor }}
                    >
                      <img src={avatar.src} alt="" className="h-full w-full object-cover" />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onPlayTone(!activeProfile.iconShadow ? 'toggleOn' : 'toggleOff');
                        onUpdateProfile({ iconShadow: !activeProfile.iconShadow });
                      }}
                      className="sw2-btn-polish flex cursor-pointer items-center gap-2 rounded-full border border-[var(--divider)] bg-[var(--surface)] px-4 py-1.5 text-[13.5px] font-extrabold hover:text-[var(--accent)]"
                    >
                      <span className="inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-[var(--text)] px-1 text-[11px] font-extrabold text-[var(--bg)]">
                        Y
                      </span>
                      {activeProfile.iconShadow ? 'Sombra: ON' : 'Sombra: OFF'}
                    </button>
                  </div>

                  {profSub === 'icon' && (
                    <div className="pane-anim flex w-full flex-1 flex-col gap-2.5 px-3 py-2">
                      <button
                        ref={setFocusRef(focusIdx === 0)}
                        type="button"
                        onClick={() => {
                          onPlayTone('select');
                          setProfSub('char');
                        }}
                        style={{ animationDelay: '0ms' }}
                        className={`sw2-stagger sw2-btn-polish flex items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                          focusIdx === 0 ? 'sw2-ring-row' : ''
                        }`}
                      >
                        <span className="font-extrabold text-[15.5px]">Personagem</span>
                        <div
                          className={`h-9 w-9 overflow-hidden rounded-full bg-[var(--surface-2)] ${
                            activeProfile.iconShadow ? 'avatar-shadow' : ''
                          }`}
                        >
                          <img src={avatar.src} alt="" className="h-full w-full object-cover" />
                        </div>
                      </button>

                      <button
                        ref={setFocusRef(focusIdx === 1)}
                        type="button"
                        onClick={() => {
                          onPlayTone('select');
                          setProfSub('bg');
                        }}
                        style={{ animationDelay: '30ms' }}
                        className={`sw2-stagger sw2-btn-polish flex items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                          focusIdx === 1 ? 'sw2-ring-row' : ''
                        }`}
                      >
                        <span className="font-extrabold text-[15.5px]">Cor de Fundo</span>
                        <span
                          className="h-8 w-8 rounded-md border border-[var(--divider)]"
                          style={{ backgroundColor: activeProfile.bgColor }}
                        />
                      </button>

                      <button
                        ref={setFocusRef(focusIdx === 2)}
                        type="button"
                        onClick={() => {
                          onPlayTone('snap');
                          setProfSub('main');
                        }}
                        style={{ animationDelay: '60ms' }}
                        className={`sw2-stagger sw2-btn-polish mt-2 rounded-[12px] bg-[#006CE0] py-3.5 text-[16px] font-extrabold text-white hover:brightness-110 cursor-pointer ${
                          focusIdx === 2 ? 'sw2-ring-row' : ''
                        }`}
                      >
                        OK
                      </button>
                    </div>
                  )}

                  {profSub === 'char' && (
                    <div className="grid w-full flex-1 grid-cols-4 sm:grid-cols-6 gap-2.5 max-h-[280px] overflow-y-auto px-3 py-2.5">
                      {AVATARS.map((av, idx) => {
                        const isSel = activeProfile.avatarIdx === idx;
                        return (
                          <button
                            key={av.name}
                            ref={setFocusRef(isSel)}
                            type="button"
                            onClick={() => {
                              onPlayTone('snap');
                              onUpdateProfile({ avatarIdx: idx });
                            }}
                            style={{ animationDelay: `${Math.min(idx, 24) * 20}ms` }}
                            className={`sw2-stagger sw2-btn-polish aspect-square rounded-[8px] bg-[var(--surface-2)] cursor-pointer ${
                              isSel ? 'sw2-ring-tile' : ''
                            }`}
                          >
                            <div className="h-full w-full overflow-hidden rounded-[8px] bg-[var(--surface-2)]">
                              <img src={av.src} alt="" className="h-full w-full object-cover" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {profSub === 'bg' && (
                    <div className="grid w-full flex-1 grid-cols-6 gap-2 max-h-[280px] overflow-y-auto px-3 py-2.5">
                      {BG_COLORS.map((col, idx) => {
                        const isSel = activeProfile.bgColor === col;
                        return (
                          <button
                            key={col}
                            ref={setFocusRef(isSel)}
                            type="button"
                            onClick={() => {
                              onPlayTone('tickList');
                              onUpdateProfile({ bgColor: col });
                            }}
                            style={{
                              backgroundColor: col,
                              animationDelay: `${Math.min(idx, 48) * 9}ms`,
                            }}
                            className={`sw2-stagger sw2-btn-polish aspect-square rounded-[4px] cursor-pointer ${
                              isSel ? 'sw2-ring-swatch z-10' : ''
                            }`}
                            aria-label={`Cor ${col}`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {renderFooterHints(
            profSub === 'main'
              ? menuPane === 'sidebar'
                ? '▲ / ▼: Abas • ▶ / A: Entrar'
                : 'D-Pad: Navegar • B: Abas'
              : 'D-Pad: Escolher',
            handleProfileBack,
            'OK',
          )}
        </>
      )}

      {/* CONTROLLERS OVERLAY */}
      {activeModal === 'controllers' && (
        <>
          {renderOverlayHeader('Controles e Joy-Con 2', onClose)}
          <div className="flex flex-1 min-h-0 flex-col sm:flex-row gap-3 overflow-y-auto sm:overflow-hidden py-1.5">
            {/* Left Hardware Showcase & Live 3-Mode Selector */}
            <div className="flex sm:w-[39%] min-h-0 flex-col gap-2 shrink-0">
              <div className="grid grid-cols-3 gap-1.5 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] p-1">
                {CONTROLLER_MODES.map((mode) => {
                  const selected = controller.profileType === mode;
                  const shortLabel =
                    mode === 'Pro Controle 2'
                      ? 'Pro 2'
                      : mode === 'Joy-Con 2 (E)'
                        ? 'Joy-Con E'
                        : 'Joy-Con D';
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        onPlayTone('snap');
                        onUpdateController({ profileType: mode });
                      }}
                      className={`sw2-btn-polish rounded-[9px] py-1.5 text-[11.5px] sm:text-[12px] font-extrabold cursor-pointer transition ${
                        selected
                          ? 'bg-[var(--accent)] text-white shadow-sm'
                          : 'text-[var(--muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="relative flex flex-1 min-h-[118px] flex-col items-center justify-center rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] px-3 py-2">
                <div className="absolute top-2 left-3 flex items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-[var(--muted)]">Jogador 1</span>
                  <div className="flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-[#22C55E]" />
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-[var(--surface-2)]" />
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-[var(--surface-2)]" />
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-[var(--surface-2)]" />
                  </div>
                </div>
                <div className="origin-center scale-[0.96] sm:scale-105 my-1">
                  <ControllerLargeSvg mode={controller.profileType} />
                </div>
                <span className="text-[13.5px] font-extrabold text-[var(--text)]">
                  {controller.profileType}
                </span>
                <span className="text-[10.5px] font-bold text-[var(--muted)]">
                  {controller.profileType === 'Pro Controle 2'
                    ? 'Botões Pro + GL / GR + C + Captura'
                    : controller.profileType === 'Joy-Con 2 (E)'
                      ? 'Somente Joy-Con Esquerdo (ZL, L, SL, SR, Captura, GL)'
                      : 'Somente Joy-Con Direito (ZR, R, SL, SR, C, HOME, GR)'}
                </span>
                {connectedGamepadName && (
                  <span className="mt-0.5 max-w-[92%] truncate text-[11px] text-emerald-500 font-bold">
                    USB/BT: {connectedGamepadName}
                  </span>
                )}
              </div>

              <div className="hidden sm:flex items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3 py-1.5">
                <div className="flex items-center gap-2">
                  <div className="origin-left scale-[0.42] -my-5 -mr-14">
                    <Switch2HandheldSvg />
                  </div>
                  <span className="text-[11.5px] font-extrabold text-[var(--muted)]">
                    Console Switch 2
                  </span>
                </div>
                <span className="font-mono text-[11.5px] font-extrabold text-emerald-500">
                  100%
                </span>
              </div>
            </div>

            {/* Right Clean Option Rows */}
            <div className="flex flex-1 min-h-0 flex-col gap-1.5 overflow-y-auto px-2 pt-1 pb-2">
              {[
                {
                  t: 'Modo de Controle',
                  isToggle: false,
                  val: controller.profileType,
                  fn: () => {
                    onPlayTone('snap');
                    onCycleControllerMode();
                  },
                },
                {
                  t: 'Layout dos Botões',
                  isToggle: false,
                  val: controller.gamepadLayout === 'nintendo' ? 'Nintendo' : 'Xbox',
                  fn: () => {
                    onPlayTone('select');
                    onUpdateController({
                      gamepadLayout:
                        controller.gamepadLayout === 'nintendo' ? 'standard' : 'nintendo',
                    });
                  },
                },
                {
                  t: `Mapear Botões e Dead Zone (${controller.profileType})`,
                  isToggle: false,
                  val: 'Configurar ›',
                  fn: () => {
                    onPlayTone('select');
                    onNavigate('mapping');
                  },
                },
                {
                  t: 'Detectar Controle Auto',
                  isToggle: true,
                  checked: controller.autoMap,
                  fn: () => {
                    onPlayTone(!controller.autoMap ? 'toggleOn' : 'toggleOff');
                    onUpdateController({ autoMap: !controller.autoMap });
                  },
                },
                {
                  t: 'Botões na Tela',
                  isToggle: true,
                  checked: controller.onScreenControls,
                  fn: () => {
                    onPlayTone(!controller.onScreenControls ? 'toggleOn' : 'toggleOff');
                    onUpdateController({ onScreenControls: !controller.onScreenControls });
                  },
                },
                {
                  t: 'Vibração HD Rumble 2',
                  isToggle: true,
                  checked: controller.rumbleEnabled,
                  fn: () => {
                    onPlayTone(!controller.rumbleEnabled ? 'toggleOn' : 'toggleOff');
                    onUpdateController({ rumbleEnabled: !controller.rumbleEnabled });
                  },
                },
              ].map((row, idx) => (
                <button
                  key={row.t}
                  ref={setFocusRef(focusIdx === idx)}
                  type="button"
                  onClick={() => {
                    setFocusIdx(idx);
                    row.fn();
                  }}
                  style={{ animationDelay: `${idx * 24}ms` }}
                  className={`sw2-stagger sw2-btn-polish flex items-center justify-between gap-3 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2.5 text-left cursor-pointer ${
                    focusIdx === idx ? 'sw2-ring-row z-10' : ''
                  }`}
                >
                  <span className="text-[14px] sm:text-[15px] font-extrabold">{row.t}</span>
                  {row.isToggle ? (
                    <SwitchTogglePill
                      checked={Boolean(row.checked)}
                      label={row.checked ? 'Ligado' : 'Desligado'}
                    />
                  ) : (
                    <span className="shrink-0 text-[13px] font-extrabold text-[var(--accent)]">
                      {row.val}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
          {renderFooterHints('L / R: Trocar Controle • A: Configurar', onClose, 'OK')}
        </>
      )}

      {/* UNIFIED CONTROLLER MAPPING, PER-MODE EXTRAS & CALIBRATION OVERLAY */}
      {activeModal === 'mapping' && (() => {
        const { leftBtns, rightBtns } = getControllerMapColumns(controller.profileType);
        const leftDz = controller.leftStickDeadzone ?? controller.deadzonePercent;
        const rightDz = controller.rightStickDeadzone ?? controller.deadzonePercent;
        const trigDz = controller.triggerDeadzone ?? 10;

        const renderMapChip = (b: string) => {
          const mapped = MAP_LABEL_TO_SWITCH[b];
          const isListening = Boolean(mapped && diagramListeningBtn === mapped);
          const isFocused = mapSide === 'diagram' && mapFocus === b;
          const keyCode = mapped ? controller.keyBindings[mapped] : undefined;
          const isExtra =
            b.startsWith('SL') ||
            b.startsWith('SR') ||
            b === 'Captura' ||
            b === 'C' ||
            b === 'GL' ||
            b === 'GR';

          return (
            <button
              key={b}
              ref={setFocusRef(isFocused)}
              type="button"
              onClick={() => {
                onPlayTone('select');
                setMapSide('diagram');
                setMapFocus(b);
                if (mapped) setDiagramListeningBtn(mapped);
              }}
              className={`sw2-btn-polish scroll-my-2 flex h-[28px] sm:h-[30px] w-[88px] sm:w-[96px] items-center justify-between gap-1 rounded-[8px] border px-2 text-[11px] font-extrabold cursor-pointer ${
                isExtra
                  ? 'border-[var(--accent)]/45 bg-[var(--accent)]/12 text-[var(--text)]'
                  : 'border-[var(--divider)] bg-[var(--surface-2)] text-[var(--text)]'
              } ${isFocused ? 'sw2-ring-tile z-10' : ''} ${
                isListening ? 'bg-[var(--accent)] text-white border-transparent' : ''
              }`}
            >
              <span className="whitespace-nowrap">{b}</span>
              <span className="shrink-0 font-mono text-[9.5px] opacity-85">
                {isListening ? '...' : formatKeyBindingShort(keyCode)}
              </span>
            </button>
          );
        };

        return (
          <>
            {renderOverlayHeader(`Configurar ${controller.profileType}`, () =>
              onNavigate('controllers'),
            )}
            <div className="flex-1 min-h-0 py-1 overflow-hidden">
              <div className="pane-anim flex h-full min-h-0 flex-col sm:flex-row gap-2.5">
                {/* Left: Strictly Per-Mode Button Map + Live Controller Diagram */}
                <div className="flex flex-1 min-w-0 min-h-0 flex-col overflow-y-auto rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] px-2.5 py-2">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--divider)] pb-1.5 shrink-0">
                    <div className="flex items-center gap-1">
                      {CONTROLLER_MODES.map((mode) => {
                        const active = controller.profileType === mode;
                        const label =
                          mode === 'Pro Controle 2'
                            ? 'Pro Controle 2'
                            : mode === 'Joy-Con 2 (E)'
                              ? 'Joy-Con E'
                              : 'Joy-Con D';
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              const cols = getControllerMapColumns(mode);
                              onPlayTone('snap');
                              onUpdateController({ profileType: mode });
                              setMapSide('diagram');
                              setMapFocus(
                                mode === 'Joy-Con 2 (E)' ? cols.leftBtns[0] : cols.rightBtns[0],
                              );
                              setDiagramListeningBtn(null);
                            }}
                            className={`sw2-btn-polish rounded-full px-2.5 py-0.5 text-[11px] font-extrabold cursor-pointer ${
                              active
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--surface-2)] text-[var(--muted)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-[10.5px] font-bold text-[var(--accent)]">
                      {diagramListeningBtn
                        ? `Pressione tecla para ${diagramListeningBtn}...`
                        : controller.profileType === 'Pro Controle 2'
                          ? 'Sem SL/SR · Inclui GL/GR'
                          : 'Inclui SL / SR do Joy-Con'}
                    </span>
                  </div>

                  <div className="flex flex-1 min-h-0 w-full flex-wrap sm:flex-nowrap items-center justify-center gap-2 lg:gap-3">
                    <div className="grid grid-cols-2 gap-1.5 shrink-0">
                      {leftBtns.map(renderMapChip)}
                    </div>

                    {/* Center Visual + Live Stick & Trigger Monitor */}
                    <div className="flex flex-col items-center gap-1.5 shrink-0 rounded-[12px] border border-[var(--divider)] bg-[var(--bg)]/60 px-2.5 py-2">
                      <div className="origin-center scale-[0.78] lg:scale-95 -my-1.5">
                        <ControllerLargeSvg
                          mode={controller.profileType}
                          highlightedBtn={mapSide === 'diagram' ? mapFocus : null}
                        />
                      </div>

                      {/* Live Dual Analog Scopes */}
                      <div className="flex items-center gap-2.5">
                        <div className="flex flex-col items-center gap-0.5">
                          <div className="relative h-8 w-8 rounded-full border border-[var(--divider)] bg-[var(--surface)]">
                            <div
                              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#00A8FF]/50"
                              style={{
                                width: `${Math.max(8, Math.round((leftDz / 45) * 28))}px`,
                                height: `${Math.max(8, Math.round((leftDz / 45) * 28))}px`,
                              }}
                            />
                            <div
                              className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00A8FF]"
                              style={{
                                transform: `translate(${livePad.leftStick.x * 11}px, ${
                                  livePad.leftStick.y * 11
                                }px)`,
                              }}
                            />
                          </div>
                          <span className="font-mono text-[9px] font-bold text-[var(--muted)]">
                            E {livePad.leftStick.x.toFixed(1)},{livePad.leftStick.y.toFixed(1)}
                          </span>
                        </div>

                        <div className="flex flex-col items-center gap-0.5">
                          <div className="relative h-8 w-8 rounded-full border border-[var(--divider)] bg-[var(--surface)]">
                            <div
                              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#FF4554]/50"
                              style={{
                                width: `${Math.max(8, Math.round((rightDz / 45) * 28))}px`,
                                height: `${Math.max(8, Math.round((rightDz / 45) * 28))}px`,
                              }}
                            />
                            <div
                              className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FF4554]"
                              style={{
                                transform: `translate(${livePad.rightStick.x * 11}px, ${
                                  livePad.rightStick.y * 11
                                }px)`,
                              }}
                            />
                          </div>
                          <span className="font-mono text-[9px] font-bold text-[var(--muted)]">
                            D {livePad.rightStick.x.toFixed(1)},{livePad.rightStick.y.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      {/* Live ZL / ZR Trigger Pressure Gauges */}
                      <div className="flex w-full items-center gap-1 font-mono text-[9px] font-bold">
                        <span className="text-[var(--muted)]">ZL</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]">
                          <div
                            className="h-full bg-[#00A8FF] transition-all duration-75"
                            style={{ width: `${Math.round(livePad.zlValue * 100)}%` }}
                          />
                        </div>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]">
                          <div
                            className="h-full bg-[#FF4554] transition-all duration-75"
                            style={{ width: `${Math.round(livePad.zrValue * 100)}%` }}
                          />
                        </div>
                        <span className="text-[var(--muted)]">ZR</span>
                      </div>

                      <span className="max-w-[120px] truncate text-[9.5px] font-bold text-emerald-500">
                        {livePad.connectedName
                          ? livePad.connectedName.split('(')[0].trim()
                          : 'Teclado / Toque'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 shrink-0">
                      {rightBtns.map(renderMapChip)}
                    </div>
                  </div>
                </div>

                {/* Right: Unified Dead Zones (Sticks & Triggers), Rumble Test, Reset & Save */}
                <div className="flex sm:w-[244px] lg:w-[288px] shrink-0 min-h-0 flex-col overflow-y-auto sm:border-l border-[var(--divider)] sm:pl-2.5 px-1 pt-0.5 pb-1">
                  <div className="flex flex-col gap-1.5">
                    {[
                      {
                        idx: 0,
                        label: 'Dead Zone Analógico Esq.',
                        value: leftDz,
                        onChange: (v: number) =>
                          onUpdateController({ leftStickDeadzone: v, deadzonePercent: v }),
                      },
                      {
                        idx: 1,
                        label: 'Dead Zone Analógico Dir.',
                        value: rightDz,
                        onChange: (v: number) => onUpdateController({ rightStickDeadzone: v }),
                      },
                      {
                        idx: 2,
                        label: 'Dead Zone Gatilhos ZL/ZR',
                        value: trigDz,
                        onChange: (v: number) => onUpdateController({ triggerDeadzone: v }),
                      },
                    ].map((dzItem) => {
                      const focused = mapSide === 'actions' && mapActionIdx === dzItem.idx;
                      return (
                        <div
                          key={dzItem.label}
                          ref={setFocusRef(focused)}
                          onClick={() => {
                            setMapSide('actions');
                            setMapActionIdx(dzItem.idx);
                          }}
                          className={`rounded-[10px] border border-[var(--divider)] bg-[var(--surface)] px-2.5 py-1.5 space-y-1 ${
                            focused ? 'sw2-ring-row z-10' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px] font-extrabold">
                            <span>{dzItem.label}</span>
                            <span className="font-mono text-[12px] text-[var(--accent)]">
                              {dzItem.value}%
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMapSide('actions');
                                setMapActionIdx(dzItem.idx);
                                onPlayTone('tickList');
                                dzItem.onChange(stepClampedValue(dzItem.value, -2, 0, 40));
                              }}
                              className="sw2-btn-polish flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--divider)] bg-[var(--surface-2)] text-[12.5px] font-black cursor-pointer"
                            >
                              −
                            </button>
                            <input
                              type="range"
                              min={0}
                              max={40}
                              step={2}
                              value={dzItem.value}
                              onChange={(e) => dzItem.onChange(Number(e.target.value))}
                              className="flex-1 min-w-0 accent-[var(--accent)] cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMapSide('actions');
                                setMapActionIdx(dzItem.idx);
                                onPlayTone('tickList');
                                dzItem.onChange(stepClampedValue(dzItem.value, 2, 0, 40));
                              }}
                              className="sw2-btn-polish flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--divider)] bg-[var(--surface-2)] text-[12.5px] font-black cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    <button
                      ref={setFocusRef(mapSide === 'actions' && mapActionIdx === 3)}
                      type="button"
                      onClick={() => {
                        setMapSide('actions');
                        setMapActionIdx(3);
                        handleTestRumble();
                      }}
                      className={`sw2-btn-polish flex items-center justify-between rounded-[10px] border border-[var(--divider)] bg-[var(--surface)] px-2.5 py-1.5 text-left text-[12.5px] font-extrabold cursor-pointer ${
                        mapSide === 'actions' && mapActionIdx === 3 ? 'sw2-ring-row z-10' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Vibrate className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Testar Vibração HD</span>
                      </span>
                      <span className="text-[11px] text-[var(--accent)]">Testar ›</span>
                    </button>

                    <button
                      ref={setFocusRef(mapSide === 'actions' && mapActionIdx === 4)}
                      type="button"
                      onClick={() => {
                        setMapSide('actions');
                        setMapActionIdx(4);
                        onPlayTone('snap');
                        onResetController();
                        onShowToast('Controle restaurado para o padrão');
                      }}
                      className={`sw2-btn-polish flex items-center justify-between rounded-[10px] border border-[var(--divider)] bg-[var(--surface)] px-2.5 py-1.5 text-left text-[12.5px] font-extrabold cursor-pointer ${
                        mapSide === 'actions' && mapActionIdx === 4 ? 'sw2-ring-row z-10' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <RotateCcw className="h-3.5 w-3.5 text-[var(--muted)]" />
                        <span>Restaurar Padrão</span>
                      </span>
                      <span className="text-[11px] text-[var(--muted)]">Reset</span>
                    </button>

                    <button
                      ref={setFocusRef(mapSide === 'actions' && mapActionIdx === 5)}
                      type="button"
                      onClick={() => {
                        setMapSide('actions');
                        setMapActionIdx(5);
                        onPlayTone('snap');
                        onShowToast('Mapeamento e calibração salvos!');
                        onNavigate('controllers');
                      }}
                      className={`sw2-btn-polish rounded-[10px] bg-[#0074E4] py-1.5 text-[13.5px] font-extrabold text-white cursor-pointer ${
                        mapSide === 'actions' && mapActionIdx === 5 ? 'sw2-ring-row z-10' : ''
                      }`}
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              </div>
            </div>
            {renderFooterHints(
              diagramListeningBtn
                ? `Tecla para ${diagramListeningBtn}`
                : 'L / R: Trocar Controle • ◀ / ▶: Dead Zone ou Diagrama',
              () => {
                onPlayTone('back');
                if (diagramListeningBtn) setDiagramListeningBtn(null);
                else onNavigate('controllers');
              },
              'OK',
            )}
          </>
        );
      })()}

      {/* ALL SOFTWARE & CUSTOM GROUPS OVERLAY */}
      {activeModal === 'all-software' && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--divider)] pb-2 shrink-0 px-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 items-center rounded bg-[var(--surface-2)] px-1.5 text-[10.5px] font-extrabold text-[var(--muted)]">
                L
              </span>
            </div>
            <div className="flex justify-center gap-8 text-[16px] sm:text-[17px] font-extrabold">
              <button
                type="button"
                onClick={() => {
                  onPlayTone('tickList');
                  setAllTab('softwares');
                  setAllGroupView('list');
                  setFocusIdx(0);
                }}
                className={`pb-1 cursor-pointer transition ${
                  allTab === 'softwares'
                    ? 'border-b-3 border-[var(--accent)] text-[var(--accent)]'
                    : 'text-[var(--muted)]'
                }`}
              >
                Jogos ({games.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  onPlayTone('tickList');
                  setAllTab('groups');
                  setAllGroupView('list');
                  setFocusIdx(0);
                }}
                className={`pb-1 cursor-pointer transition ${
                  allTab === 'groups'
                    ? 'border-b-3 border-[var(--accent)] text-[var(--accent)]'
                    : 'text-[var(--muted)]'
                }`}
              >
                Grupos ({gameGroups.length})
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 items-center rounded bg-[var(--surface-2)] px-1.5 text-[10.5px] font-extrabold text-[var(--muted)]">
                R
              </span>
            </div>
          </div>

          <div
            className={`flex-1 min-h-0 ${
              allTab === 'groups' && (allGroupView === 'select' || allGroupView === 'detail')
                ? 'flex flex-col overflow-hidden py-1.5'
                : 'overflow-y-auto py-2.5'
            }`}
          >
            {allTab === 'softwares' ? (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 px-3 py-2">
                {games.map((g, idx) => (
                  <button
                    key={g.id}
                    ref={setFocusRef(idx === focusIdx)}
                    type="button"
                    onClick={() => onLaunchGame(g)}
                    style={{ animationDelay: `${Math.min(idx, 18) * 22}ms` }}
                    className={`sw2-stagger sw2-btn-polish relative aspect-square rounded-[10px] text-left cursor-pointer ${
                      idx === focusIdx ? 'sw2-ring-tile z-10' : ''
                    }`}
                  >
                    <div
                      className="relative h-full w-full overflow-hidden rounded-[10px]"
                      style={{ background: g.bgGradient || '#00a8e8' }}
                    >
                      {g.coverUrl && (
                        <img
                          src={g.coverUrl}
                          alt={g.title}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                      <span className="relative z-10 flex h-full items-end p-2.5 text-[13px] font-extrabold leading-tight text-white">
                        {g.title}
                      </span>
                    </div>
                  </button>
                ))}
                <button
                  ref={setFocusRef(focusIdx === games.length)}
                  type="button"
                  onClick={() => {
                    onPlayTone('select');
                    fileInputRef.current?.click();
                  }}
                  style={{ animationDelay: `${Math.min(games.length, 18) * 22}ms` }}
                  className={`sw2-stagger sw2-btn-polish flex aspect-square flex-col items-center justify-center gap-1.5 rounded-[10px] border-2 border-dashed border-[var(--muted)]/50 bg-[var(--slot-empty)] text-[var(--text)] cursor-pointer ${
                    focusIdx === games.length ? 'sw2-ring-tile z-10' : ''
                  }`}
                >
                  <FolderPlus className="h-6 w-6" />
                  <span className="text-[12.5px] font-extrabold">Importar</span>
                </button>
                {Array.from({ length: Math.max(0, 17 - games.length) }).map((_, i) => (
                  <div
                    key={i}
                    style={{ animationDelay: `${Math.min(games.length + 1 + i, 22) * 20}ms` }}
                    className="sw2-stagger aspect-square rounded-[10px] bg-[var(--slot-empty)] opacity-70"
                  />
                ))}
              </div>
            ) : allGroupView === 'select' ? (
              <div className="pane-anim flex flex-1 min-h-0 flex-col gap-2 px-1 sm:px-2 overflow-hidden">
                {/* Pinned Switch 2 Sub-Header */}
                <div className="flex items-center justify-between gap-3 px-1.5 pt-0.5 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-4 w-1.5 rounded-[2px] bg-[var(--accent)] shrink-0" />
                    <span className="truncate text-[15px] sm:text-[16px] font-extrabold text-[var(--text)]">
                      Selecionar Softwares para Adicionar
                    </span>
                  </div>
                  {filteredGroupGames[focusIdx] && (
                    <span className="hidden sm:inline-flex max-w-[260px] truncate rounded-full border border-[var(--divider)] bg-[var(--surface)] px-3 py-0.5 text-[12.5px] font-extrabold text-[var(--text)]">
                      {filteredGroupGames[focusIdx].title}
                    </span>
                  )}
                </div>

                {/* Switch 2 Split Layout: Left Scrollable Grid + Right Action Sidebar */}
                <div className="flex flex-1 min-h-0 gap-2.5 sm:gap-3 overflow-hidden">
                  <div className="flex flex-1 min-w-0 flex-col min-h-0 overflow-hidden">
                    <div className="flex-1 min-h-0 overflow-y-auto px-1.5 py-1.5">
                      {filteredGroupGames.length === 0 ? (
                        <div className="flex h-full min-h-[140px] flex-col items-center justify-center rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] p-4 text-center">
                          <p className="text-[14px] font-extrabold text-[var(--muted)]">
                            Nenhum software encontrado para &ldquo;{groupSearchQuery}&rdquo;
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setGroupSearchQuery('');
                              setFocusIdx(0);
                            }}
                            className="mt-2 rounded-full bg-[var(--accent)] px-3.5 py-1 text-[12px] font-extrabold text-white cursor-pointer"
                          >
                            Limpar Busca
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-2.5 p-1.5">
                          {filteredGroupGames.map((g, idx) => {
                            const checked = draftGroupIds.includes(g.id);
                            const isFocused =
                              groupSelectPane === 'grid' && focusIdx === idx;
                            return (
                              <button
                                key={g.id}
                                ref={setFocusRef(isFocused)}
                                type="button"
                                onClick={() => {
                                  setGroupSelectPane('grid');
                                  setFocusIdx(idx);
                                  onPlayTone(!checked ? 'toggleOn' : 'toggleOff');
                                  setDraftGroupIds((prev) => toggleGroupMember(prev, g.id));
                                }}
                                className={`sw2-btn-polish relative aspect-square rounded-[10px] text-left cursor-pointer ${
                                  isFocused ? 'sw2-ring-tile z-10' : ''
                                }`}
                              >
                                <div
                                  className="relative h-full w-full overflow-hidden rounded-[10px]"
                                  style={{ background: g.bgGradient || '#00a8e8' }}
                                >
                                  {g.coverUrl && (
                                    <img
                                      src={g.coverUrl}
                                      alt={g.title}
                                      referrerPolicy="no-referrer"
                                      className="absolute inset-0 h-full w-full object-cover"
                                    />
                                  )}
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/15" />
                                  <span
                                    className={`absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-[7px] border-2 ${
                                      checked
                                        ? 'border-white bg-[var(--accent)] text-white shadow'
                                        : 'border-white/85 bg-black/45 text-transparent'
                                    }`}
                                  >
                                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                                  </span>
                                  <span className="relative z-10 flex h-full items-end p-2 text-[11px] sm:text-[11.5px] font-extrabold leading-tight text-white">
                                    {g.title}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Fixed Switch 2 Action Sidebar */}
                  <div className="flex w-[148px] sm:w-[186px] shrink-0 flex-col justify-between gap-2 rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] p-2 sm:p-3">
                    <div className="flex flex-col gap-2">
                      <button
                        ref={setFocusRef(
                          groupSelectPane === 'sidebar' && groupSidebarIdx === 0,
                        )}
                        type="button"
                        onClick={() => {
                          setGroupSelectPane('sidebar');
                          setGroupSidebarIdx(0);
                          onPlayTone('select');
                          onRequestKeyboard({
                            prompt: 'Buscar jogo para o grupo',
                            initialValue: groupSearchQuery,
                            maxLength: 28,
                            allowEmpty: true,
                            onConfirm: (q) => {
                              setGroupSearchQuery(q);
                              setGroupSelectPane('grid');
                              setFocusIdx(0);
                            },
                          });
                        }}
                        className={`sw2-btn-polish flex w-full items-center justify-between gap-1.5 rounded-[10px] border border-[var(--divider)] bg-[var(--surface-2)] px-2.5 py-2 text-left text-[12.5px] font-extrabold text-[var(--text)] cursor-pointer ${
                          groupSelectPane === 'sidebar' && groupSidebarIdx === 0
                            ? 'sw2-ring-row z-10'
                            : ''
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          <span className="truncate">
                            {groupSearchQuery ? groupSearchQuery : 'Buscar'}
                          </span>
                        </span>
                        <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] px-1 text-[10px] font-black text-[var(--bg)]">
                          Y
                        </span>
                      </button>

                      <div className="flex items-center justify-between rounded-[10px] bg-[var(--surface-2)]/70 px-2.5 py-2">
                        <span className="text-[11.5px] font-bold text-[var(--muted)]">
                          Selecionados
                        </span>
                        <span className="font-mono text-[13.5px] font-black text-[var(--text)] tabular-nums">
                          {draftGroupIds.length} / 200
                        </span>
                      </div>

                      {filteredGroupGames[focusIdx] && (
                        <p className="sm:hidden line-clamp-2 px-1 text-[11px] font-bold text-[var(--muted)]">
                          {filteredGroupGames[focusIdx].title}
                        </p>
                      )}
                    </div>

                    <button
                      ref={setFocusRef(
                        groupSelectPane === 'sidebar' && groupSidebarIdx === 1,
                      )}
                      type="button"
                      onClick={() => {
                        setGroupSelectPane('sidebar');
                        setGroupSidebarIdx(1);
                        if (draftGroupIds.length === 0) {
                          onPlayTone('error');
                          onShowToast('Selecione ao menos 1 jogo');
                          return;
                        }
                        if (editingGroupId) {
                          onUpdateGroupGames(editingGroupId, draftGroupIds);
                          setAllGroupView('detail');
                          setFocusIdx(0);
                        } else {
                          onPlayTone('select');
                          onRequestKeyboard({
                            prompt: 'Nome do Grupo',
                            initialValue: `Grupo ${gameGroups.length + 1}`,
                            maxLength: 28,
                            allowEmpty: false,
                            onConfirm: (name) => {
                              onCreateGroup(name, draftGroupIds);
                              setAllGroupView('list');
                              setFocusIdx(0);
                            },
                          });
                        }
                      }}
                      className={`sw2-btn-polish flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-extrabold text-white cursor-pointer ${
                        draftGroupIds.length > 0
                          ? 'bg-[var(--accent)]'
                          : 'bg-[var(--muted)]/50'
                      } ${
                        groupSelectPane === 'sidebar' && groupSidebarIdx === 1
                          ? 'sw2-ring z-10'
                          : ''
                      }`}
                    >
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-black text-[var(--accent)]">
                        +
                      </span>
                      <span>{editingGroupId ? 'Salvar' : 'Avançar'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : allGroupView === 'detail' && selectedGroup ? (
              <div className="pane-anim flex flex-1 min-h-0 flex-col gap-2.5 px-2 sm:px-3 py-0.5 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 shrink-0">
                  <div>
                    <div className="text-[16px] sm:text-[17px] font-extrabold text-[var(--text)]">
                      {selectedGroup.name}
                    </div>
                    <div className="text-[12px] font-bold text-[var(--muted)]">
                      {selectedGroup.gameIds.length} software(s) neste grupo
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onPlayTone('select');
                        setEditingGroupId(selectedGroup.id);
                        setDraftGroupIds(selectedGroup.gameIds);
                        setGroupSearchQuery('');
                        setGroupSelectPane('grid');
                        setGroupSidebarIdx(1);
                        setAllGroupView('select');
                        setFocusIdx(0);
                      }}
                      className="sw2-btn-polish flex items-center gap-1.5 rounded-full border border-[var(--divider)] bg-[var(--surface-2)] px-3 py-1.5 text-[12px] font-extrabold cursor-pointer"
                    >
                      <FolderPlus className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Editar Softwares (Y)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onPlayTone('select');
                        onRequestKeyboard({
                          prompt: 'Renomear Grupo',
                          initialValue: selectedGroup.name,
                          maxLength: 28,
                          allowEmpty: false,
                          onConfirm: (name) => onRenameGroup(selectedGroup.id, name),
                        });
                      }}
                      className="sw2-btn-polish flex items-center gap-1.5 rounded-full border border-[var(--divider)] bg-[var(--surface-2)] px-3 py-1.5 text-[12px] font-extrabold cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Renomear (R)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteGroup(selectedGroup.id);
                        setAllGroupView('list');
                        setActiveGroupId(null);
                        setFocusIdx(0);
                      }}
                      className="sw2-btn-polish flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1.5 text-[12px] font-extrabold text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Excluir (X)</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-1 py-1">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 p-1">
                  {games
                    .filter((g) => selectedGroup.gameIds.includes(g.id))
                    .map((g, idx) => (
                      <button
                        key={g.id}
                        ref={setFocusRef(idx === focusIdx)}
                        type="button"
                        onClick={() => onLaunchGame(g)}
                        className={`sw2-btn-polish relative aspect-square rounded-[10px] text-left cursor-pointer ${
                          idx === focusIdx ? 'sw2-ring-tile z-10' : ''
                        }`}
                      >
                        <div
                          className="relative h-full w-full overflow-hidden rounded-[10px]"
                          style={{ background: g.bgGradient || '#00a8e8' }}
                        >
                          {g.coverUrl && (
                            <img
                              src={g.coverUrl}
                              alt={g.title}
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 h-full w-full object-cover"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                          <span className="relative z-10 flex h-full items-end p-2.5 text-[12.5px] font-extrabold leading-tight text-white">
                            {g.title}
                          </span>
                        </div>
                      </button>
                    ))}
                </div>
                </div>
              </div>
            ) : (
              <div className="pane-anim grid grid-cols-2 sm:grid-cols-4 gap-3.5 px-3 py-2">
                <button
                  ref={setFocusRef(focusIdx === 0)}
                  type="button"
                  onClick={() => {
                    onPlayTone('select');
                    setEditingGroupId(null);
                    setDraftGroupIds([]);
                    setGroupSearchQuery('');
                    setGroupSelectPane('grid');
                    setGroupSidebarIdx(1);
                    setAllGroupView('select');
                    setFocusIdx(0);
                  }}
                  className={`sw2-btn-polish flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[var(--accent)]/60 bg-[var(--surface)] p-4 text-center cursor-pointer ${
                    focusIdx === 0 ? 'sw2-ring-tile z-10' : ''
                  }`}
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[var(--accent)]">
                    <Plus className="h-6 w-6 stroke-[2.6]" />
                  </span>
                  <span className="text-[14px] font-extrabold text-[var(--text)]">Criar Grupo</span>
                </button>

                {gameGroups.map((grp, gIdx) => {
                  const grpGames = games.filter((g) => grp.gameIds.includes(g.id));
                  const isFocused = focusIdx === gIdx + 1;
                  return (
                    <button
                      key={grp.id}
                      ref={setFocusRef(isFocused)}
                      type="button"
                      onClick={() => {
                        setFocusIdx(gIdx + 1);
                        onPlayTone('select');
                        setActiveGroupId(grp.id);
                        setAllGroupView('detail');
                        setFocusIdx(0);
                      }}
                      className={`sw2-btn-polish flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] p-2.5 text-left cursor-pointer ${
                        isFocused ? 'sw2-ring-tile z-10' : ''
                      }`}
                    >
                      <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-1 overflow-hidden rounded-[8px]">
                        {[0, 1, 2, 3].map((slot) => {
                          const sg = grpGames[slot];
                          return (
                            <div
                              key={slot}
                              className="relative overflow-hidden rounded-[4px] bg-[var(--surface-2)]"
                              style={sg ? { background: sg.bgGradient || '#00a8e8' } : undefined}
                            >
                              {sg?.coverUrl && (
                                <img
                                  src={sg.coverUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-extrabold text-[var(--text)]">
                          {grp.name}
                        </span>
                        <span className="shrink-0 font-mono text-[11.5px] font-bold text-[var(--muted)]">
                          {grpGames.length}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {renderFooterHints(
            allTab === 'groups' && allGroupView === 'select'
              ? 'A: Marcar Jogo • +: Avançar • B: Voltar'
              : allTab === 'groups' && allGroupView === 'detail'
                ? 'A: Iniciar • Y: Editar • R: Renomear • X: Excluir'
                : allTab === 'groups'
                  ? 'L / R: Abas • A: Abrir / Criar • X: Excluir'
                  : 'L / R: Jogos / Grupos',
            () => {
              if (allTab === 'groups' && allGroupView === 'select') {
                onPlayTone('back');
                setAllGroupView(editingGroupId ? 'detail' : 'list');
                setFocusIdx(0);
              } else if (allTab === 'groups' && allGroupView === 'detail') {
                onPlayTone('back');
                setAllGroupView('list');
                setFocusIdx(0);
              } else {
                onClose();
              }
            },
            allTab === 'groups' && allGroupView === 'select' ? 'Marcar' : 'Iniciar',
          )}
        </>
      )}

      {/* GAME OPTIONS, GAMEBANANA & CNX TRANSLATIONS OVERLAY */}
      {activeModal === 'options' && selectedGame && (
        <>
          {renderOverlayHeader(
            optSub === 'banana'
              ? 'GameBanana — Mods & Cheats'
              : optSub === 'cnx'
                ? `Traduções PT-BR (${CNX_TRANSLATIONS.length})`
                : optSub === 'updates'
                  ? 'Updates e DLCs'
                  : optSub === 'mods'
                    ? 'Mods e Cheats'
                    : optSub === 'header'
                      ? 'Detalhes do Arquivo'
                      : 'Opções, Mods e Traduções',
            handleOptionsBack,
          )}

          <div className="flex flex-1 min-h-0 flex-col md:flex-row gap-4 overflow-hidden py-2">
            {optSub !== 'cnx' && optSub !== 'banana' && (
              <div className="flex md:w-[30%] flex-col items-center justify-center gap-2.5 text-center shrink-0">
                <div
                  className="relative flex h-[112px] w-[112px] sm:h-[126px] sm:w-[126px] items-end overflow-hidden rounded-xl p-3 text-left text-[13.5px] font-extrabold text-white"
                  style={{ background: selectedGame.bgGradient || '#00a8e8' }}
                >
                  {selectedGame.coverUrl && (
                    <img
                      src={selectedGame.coverUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <span className="relative z-10 line-clamp-2">{selectedGame.title}</span>
                </div>
                <div className="text-[16px] font-extrabold">{selectedGame.title}</div>
                <div className="font-mono text-[12.5px] font-bold text-[var(--muted)]">
                  v{selectedGame.version} · {formatBytes(selectedGame.sizeBytes)}
                </div>
              </div>
            )}

            <div
              className={`flex flex-1 min-h-0 flex-col gap-2.5 px-2 sm:px-3 py-1.5 ${
                optSub === 'cnx' || optSub === 'banana' ? 'overflow-hidden' : 'overflow-y-auto'
              }`}
            >
              {optSub === 'main' && (
                <>
                  {[
                    {
                      t:
                        suspendedGameId === selectedGame.id
                          ? 'Retomar Jogo'
                          : 'Iniciar Jogo',
                      right: <Play className="h-5 w-5 text-[var(--accent)]" />,
                      fn: () => onLaunchGame(selectedGame),
                    },
                    {
                      t: 'GameBanana — Mods & Cheats',
                      right: (
                        <span className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-amber-400">
                          <Sparkles className="h-4 w-4" />
                          Fotos e Vídeos ›
                        </span>
                      ),
                      fn: () => {
                        onPlayTone('select');
                        setOptSub('banana');
                      },
                    },
                    {
                      t: `Traduções PT-BR (CNX)`,
                      right: (
                        <span className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-[var(--accent)]">
                          <Languages className="h-4 w-4" />
                          {installedCnxIds.length}/{CNX_TRANSLATIONS.length} ›
                        </span>
                      ),
                      fn: () => {
                        onPlayTone('select');
                        setOptSub('cnx');
                      },
                    },
                    {
                      t: 'Updates e DLCs',
                      right: (
                        <span className="text-[13.5px] font-extrabold text-[var(--accent)]">
                          {(selectedGame.updates ?? []).filter((u) => u.enabled).length} ativo(s) ›
                        </span>
                      ),
                      fn: () => {
                        onPlayTone('select');
                        setOptSub('updates');
                      },
                    },
                    {
                      t: 'Mods e Cheats',
                      right: (
                        <span className="text-[13.5px] font-extrabold text-[var(--accent)]">
                          {(selectedGame.mods ?? []).filter((m) => m.enabled).length} ativo(s) ›
                        </span>
                      ),
                      fn: () => {
                        onPlayTone('select');
                        setOptSub('mods');
                      },
                    },
                    {
                      t: 'Tela e Gráficos',
                      right: <span className="text-[15px] font-extrabold text-[var(--accent)]">›</span>,
                      fn: () => {
                        onPlayTone('select');
                        onNavigate('display');
                      },
                    },
                    {
                      t: 'Detalhes do Arquivo',
                      right: (
                        <span className="font-mono text-[13px] font-bold text-[var(--accent)]">
                          {selectedGame.headerMeta.magic} ›
                        </span>
                      ),
                      fn: () => {
                        onPlayTone('select');
                        setOptSub('header');
                      },
                    },
                    {
                      t: 'Favorito',
                      right: (
                        <SwitchTogglePill
                          checked={Boolean(selectedGame.favorite)}
                          label={selectedGame.favorite ? 'Sim' : 'Não'}
                        />
                      ),
                      fn: () => {
                        onPlayTone(!selectedGame.favorite ? 'toggleOn' : 'toggleOff');
                        onToggleFavorite(selectedGame.id);
                      },
                    },
                  ].map((row, idx) => (
                    <button
                      key={row.t}
                      ref={setFocusRef(focusIdx === idx)}
                      type="button"
                      onClick={() => {
                        setFocusIdx(idx);
                        row.fn();
                      }}
                      style={{ animationDelay: `${idx * 24}ms` }}
                      className={`sw2-stagger sw2-btn-polish flex items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                        focusIdx === idx ? 'sw2-ring-row' : ''
                      }`}
                    >
                      <span className="text-[15.5px] sm:text-[16.5px] font-extrabold">{row.t}</span>
                      {row.right}
                    </button>
                  ))}

                  {suspendedGameId === selectedGame.id && onCloseSuspendedGame && (
                    <button
                      ref={setFocusRef(focusIdx === 8)}
                      type="button"
                      onClick={() => {
                        onCloseSuspendedGame();
                        onClose();
                      }}
                      style={{ animationDelay: '192ms' }}
                      className={`sw2-stagger sw2-btn-polish flex items-center justify-between rounded-[12px] border border-rose-500/35 bg-rose-500/15 px-4 py-3.5 text-left text-rose-400 cursor-pointer ${
                        focusIdx === 8 ? 'sw2-ring-row' : ''
                      }`}
                    >
                      <span className="text-[15.5px] font-extrabold">Fechar Jogo em Pausa</span>
                      <span className="text-[14px] font-extrabold">X</span>
                    </button>
                  )}

                  {selectedGame.isUserImported && (
                    <button
                      ref={setFocusRef(
                        focusIdx === (suspendedGameId === selectedGame.id && onCloseSuspendedGame ? 9 : 8),
                      )}
                      type="button"
                      onClick={() => {
                        onPlayTone('back');
                        onDeleteImported(selectedGame.id);
                        onClose();
                      }}
                      style={{ animationDelay: '216ms' }}
                      className={`sw2-stagger sw2-btn-polish flex items-center justify-between rounded-[12px] border border-rose-500/35 bg-rose-500/15 px-4 py-3.5 text-left text-rose-400 cursor-pointer ${
                        focusIdx === (suspendedGameId === selectedGame.id && onCloseSuspendedGame ? 9 : 8)
                          ? 'sw2-ring-row'
                          : ''
                      }`}
                    >
                      <span className="text-[15.5px] font-extrabold">Remover ROM</span>
                      <Trash2 className="h-5 w-5" />
                    </button>
                  )}
                </>
              )}

              {optSub === 'banana' && (
                <GameBananaBrowser
                  gameTitle={selectedGame.title}
                  installedMods={selectedGame.mods ?? []}
                  active={activeModal === 'options' && optSub === 'banana'}
                  navSignal={navSignal}
                  navHandlerRef={bananaNavRef}
                  onRequestKeyboard={onRequestKeyboard}
                  onShowToast={onShowToast}
                  onExitToParent={handleOptionsBack}
                  onPlayTone={onPlayTone}
                  onInstallMod={(modName) => {
                    const existing = selectedGame.mods ?? [];
                    const exists = existing.some((m) => m.name === modName);
                    const next = exists
                      ? existing.filter((m) => m.name !== modName)
                      : [...existing, { name: modName, enabled: true }];
                    onUpdateGameMods(selectedGame.id, 'mods', next);
                    onShowToast(exists ? `Mod removido: ${modName}` : `Mod instalado: ${modName}`);
                  }}
                />
              )}

              {optSub === 'cnx' && (
                <div className="pane-anim flex flex-1 min-h-0 flex-col gap-2.5">
                  {/* Pinned CNX Virtual Keyboard Search & Filter Controls */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0 px-0.5 pt-0.5">
                    <button
                      ref={setFocusRef(cnxSubFocus === 'search')}
                      type="button"
                      onClick={() => {
                        setCnxSubFocus('search');
                        onPlayTone('select');
                        onRequestKeyboard({
                          prompt: 'Buscar tradução CNX (título ou Title ID)',
                          initialValue: cnxQuery,
                          maxLength: 32,
                          allowEmpty: true,
                          onConfirm: (val) => {
                            setCnxQuery(val);
                            setCnxSubFocus('rows');
                            setFocusIdx(0);
                          },
                        });
                      }}
                      className={`sw2-btn-polish flex flex-1 min-w-[200px] items-center justify-between gap-2 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 text-left cursor-pointer ${
                        cnxSubFocus === 'search' ? 'sw2-ring-row z-10' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <span
                          className={`truncate text-[14px] font-bold ${
                            cnxQuery ? 'text-[var(--text)]' : 'text-[var(--muted)]'
                          }`}
                        >
                          {cnxQuery || 'Buscar jogo ou Title ID (Teclado do Console)...'}
                        </span>
                      </span>
                      {cnxQuery && (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            setCnxQuery('');
                          }}
                          className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--muted)] hover:text-[var(--text)]"
                        >
                          Limpar
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onPlayTone('tickList');
                        setCnxFilter('all');
                        setFocusIdx(0);
                      }}
                      className={`sw2-btn-polish rounded-[12px] border px-3.5 py-2 text-[13.5px] font-extrabold cursor-pointer ${
                        cnxFilter === 'all'
                          ? 'border-transparent bg-[var(--accent)] text-white'
                          : 'border-[var(--divider)] bg-[var(--surface)] text-[var(--text)]'
                      }`}
                    >
                      Todas ({CNX_TRANSLATIONS.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onPlayTone('tickList');
                        setCnxFilter('active');
                        setFocusIdx(0);
                      }}
                      className={`sw2-btn-polish rounded-[12px] border px-3.5 py-2 text-[13.5px] font-extrabold cursor-pointer ${
                        cnxFilter === 'active'
                          ? 'border-transparent bg-[var(--accent)] text-white'
                          : 'border-[var(--divider)] bg-[var(--surface)] text-[var(--text)]'
                      }`}
                    >
                      Ativas ({installedCnxIds.length})
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto px-1 pb-2">
                    {filteredCnx.length === 0 ? (
                      <div className="rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] p-6 text-center text-[15px] font-bold text-[var(--muted)]">
                        Nenhuma tradução encontrada
                      </div>
                    ) : (
                      <div className="space-y-2.5 py-1">
                        {filteredCnx.map((entry, idx) => {
                          const isApplied = installedCnxIds.includes(entry.id);
                          const isFocused = cnxSubFocus === 'rows' && focusIdx === idx;
                          const pct = cnxDlProgress[entry.id];
                          const downloaded = cnxDlDone[entry.id];
                          return (
                            <div
                              key={entry.id}
                              ref={setFocusRef(isFocused)}
                              onClick={() => {
                                setCnxSubFocus('rows');
                                setFocusIdx(idx);
                              }}
                              className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2.5 ${
                                isFocused ? 'sw2-ring-row' : ''
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[10px] border border-[var(--divider)] bg-[var(--surface-2)] flex items-center justify-center">
                                  <Languages className="h-6 w-6 text-[var(--accent)]/60" />
                                  <img
                                    src={
                                      entry.iconUrl ||
                                      `https://tinfoil.media/ti/${entry.titleId}/256/256`
                                    }
                                    alt={entry.title}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      const el = e.currentTarget;
                                      if (!el.dataset.fallbackUsed) {
                                        el.dataset.fallbackUsed = '1';
                                        el.src = `https://tinfoil.media/ti/${entry.titleId}/256/256`;
                                      } else {
                                        el.style.display = 'none';
                                      }
                                    }}
                                    className="absolute inset-0 h-full w-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[15.5px] font-extrabold text-[var(--text)]">
                                    {entry.title}
                                  </div>
                                  <div className="mt-0.5 font-mono text-[12.5px] font-bold text-[var(--muted)]">
                                    {entry.titleId} · {entry.size}
                                  </div>
                                  {entry.desc && (
                                    <div className="mt-0.5 truncate text-[11.5px] font-semibold text-[var(--accent)]">
                                      {entry.desc}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCnxSubFocus('rows');
                                    setFocusIdx(idx);
                                    setCnxRowBtn(0);
                                    onPlayTone(!isApplied ? 'toggleOn' : 'toggleOff');
                                    onToggleCnxTranslation(entry.id);
                                  }}
                                  className={`sw2-btn-polish rounded-full px-4 py-2 text-[13.5px] font-extrabold cursor-pointer ${
                                    isApplied
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-[var(--accent)] text-white'
                                  } ${isFocused && cnxRowBtn === 0 ? 'sw2-ring' : ''}`}
                                >
                                  {isApplied ? 'Ativa ✓' : 'Aplicar'}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCnxSubFocus('rows');
                                    setFocusIdx(idx);
                                    setCnxRowBtn(1);
                                    void handleDownloadCnx(entry);
                                  }}
                                  className={`sw2-btn-polish inline-flex items-center gap-1.5 rounded-full border border-[var(--divider)] bg-[var(--surface-2)] px-3.5 py-2 text-[13.5px] font-extrabold cursor-pointer ${
                                    downloaded
                                      ? 'text-emerald-500 border-emerald-500/40'
                                      : 'text-[var(--text)] hover:text-[var(--accent)]'
                                  } ${isFocused && cnxRowBtn === 1 ? 'sw2-ring' : ''}`}
                                  title="Baixar pacote PT-BR direto no console"
                                >
                                  {downloaded ? (
                                    <Check className="h-4 w-4 text-emerald-500" />
                                  ) : (
                                    <Download className="h-4 w-4" />
                                  )}
                                  <span>
                                    {pct !== undefined && pct < 100
                                      ? `${pct}%`
                                      : downloaded
                                        ? 'Baixado'
                                        : 'Baixar'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(optSub === 'updates' || optSub === 'mods') && (
                <div className="pane-anim space-y-2.5">
                  {(() => {
                    const isUp = optSub === 'updates';
                    const list = (isUp ? selectedGame.updates : selectedGame.mods) ?? [];
                    const addIdx = isUp ? 0 : 1;
                    const offset = isUp ? 1 : 2;
                    return (
                      <>
                        {!isUp && (
                          <button
                            ref={setFocusRef(focusIdx === 0)}
                            type="button"
                            onClick={() => {
                              setFocusIdx(0);
                              onPlayTone('select');
                              setOptSub('banana');
                            }}
                            className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-amber-500/40 bg-amber-500/15 px-4 py-3.5 text-left text-[15.5px] font-extrabold text-amber-400 cursor-pointer ${
                              focusIdx === 0 ? 'sw2-ring-row' : ''
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <Sparkles className="h-4 w-4" />
                              Explorar GameBanana (Fotos, Vídeos e Cheats)
                            </span>
                            <span>›</span>
                          </button>
                        )}

                        <button
                          ref={setFocusRef(focusIdx === addIdx)}
                          type="button"
                          onClick={() => {
                            setFocusIdx(addIdx);
                            onPlayTone('snap');
                            const next: RomModItem[] = [
                              ...list,
                              {
                                name: (isUp ? 'DLC Pack #' : 'Mod #') + (list.length + 1),
                                enabled: true,
                              },
                            ];
                            onUpdateGameMods(selectedGame.id, optSub, next);
                          }}
                          className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left text-[15.5px] font-extrabold text-[var(--accent)] cursor-pointer ${
                            focusIdx === addIdx ? 'sw2-ring-row' : ''
                          }`}
                        >
                          <span>+ Adicionar {isUp ? 'Update / DLC' : 'Mod / Cheat Local'}</span>
                        </button>

                        {list.map((item, i) => (
                          <div
                            key={`${item.name}-${i}`}
                            ref={setFocusRef(focusIdx === i + offset)}
                            style={{ animationDelay: `${(i + 1) * 24}ms` }}
                            className={`sw2-stagger flex items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3 ${
                              focusIdx === i + offset ? 'sw2-ring-row' : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setFocusIdx(i + offset);
                                onPlayTone(!item.enabled ? 'toggleOn' : 'toggleOff');
                                const next = list.map((it, idx) =>
                                  idx === i ? { ...it, enabled: !it.enabled } : it,
                                );
                                onUpdateGameMods(selectedGame.id, optSub, next);
                              }}
                              className="flex-1 text-left text-[15.5px] font-extrabold cursor-pointer"
                            >
                              {item.name}
                            </button>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  onPlayTone(!item.enabled ? 'toggleOn' : 'toggleOff');
                                  const next = list.map((it, idx) =>
                                    idx === i ? { ...it, enabled: !it.enabled } : it,
                                  );
                                  onUpdateGameMods(selectedGame.id, optSub, next);
                                }}
                                className="cursor-pointer"
                              >
                                <SwitchTogglePill checked={item.enabled} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onPlayTone('back');
                                  const next = list.filter((_, idx) => idx !== i);
                                  onUpdateGameMods(selectedGame.id, optSub, next);
                                }}
                                className="sw2-btn-polish rounded-lg bg-rose-500/15 px-3 py-1.5 text-[13px] font-extrabold text-rose-400 cursor-pointer"
                              >
                                Excluir
                              </button>
                            </div>
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </div>
              )}

              {optSub === 'header' && (
                <div className="pane-anim space-y-2.5 rounded-xl border border-[var(--divider)] bg-[var(--surface)] p-4 font-mono text-[14px]">
                  <div className="flex justify-between border-b border-[var(--divider)] pb-2.5">
                    <span className="text-[var(--muted)]">Formato</span>
                    <span className="font-extrabold text-[var(--accent)]">
                      {selectedGame.headerMeta.magic}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-[var(--divider)] pb-2.5">
                    <span className="text-[var(--muted)]">Arquitetura</span>
                    <span className="font-bold">{selectedGame.headerMeta.architecture}</span>
                  </div>
                  <div className="flex justify-between border-b border-[var(--divider)] pb-2.5">
                    <span className="text-[var(--muted)]">Title ID</span>
                    <span className="font-bold">{selectedGame.titleId}</span>
                  </div>
                  <div className="flex justify-between pb-1">
                    <span className="text-[var(--muted)]">Fingerprint</span>
                    <span className="font-bold">{selectedGame.headerMeta.fingerprint}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {renderFooterHints(
            optSub === 'cnx'
              ? '◀ / ▶: Aplicar / Baixar • Y: Baixar • L / R: Filtrar'
              : optSub === 'banana'
                ? 'Mods, Cheats, Fotos e Vídeos • GameBanana'
                : 'D-Pad: Navegar',
            handleOptionsBack,
            optSub === 'cnx' ? 'Confirmar' : 'OK',
          )}
        </>
      )}

      {/* DISPLAY & GRAPHICS OVERLAY */}
      {activeModal === 'display' && (
        <>
          {renderOverlayHeader('Tela e Gráficos', onClose)}
          <div className="flex-1 min-h-0 overflow-y-auto px-1">
            <div className="pane-anim flex flex-col gap-2.5 px-3 pt-3 pb-7">
              {[
                {
                  t: 'Modo de Exibição',
                  isToggle: false,
                  val: settings.dockedMode ? 'Dock (1080p)' : 'Portátil (720p)',
                  step: () => {
                    onPlayTone(!settings.dockedMode ? 'toggleOn' : 'toggleOff');
                    onUpdateSettings({ dockedMode: !settings.dockedMode });
                  },
                },
                {
                  t: 'Resolução / Escala',
                  isToggle: false,
                  val: settings.outputScale,
                  step: (dir: 1 | -1) => {
                    onPlayTone('select');
                    onUpdateSettings({
                      outputScale: stepArrayValue(OUTPUT_SCALES, settings.outputScale, dir),
                    });
                  },
                },
                {
                  t: 'Upscaler',
                  isToggle: false,
                  val: settings.upscaler,
                  step: (dir: 1 | -1) => {
                    onPlayTone('select');
                    onUpdateSettings({
                      upscaler: stepArrayValue(UPSCALERS, settings.upscaler, dir),
                    });
                  },
                },
                {
                  t: 'Predefinição FSR',
                  isToggle: false,
                  val: settings.fsrPreset,
                  step: (dir: 1 | -1) => {
                    onPlayTone('select');
                    onUpdateSettings({
                      fsrPreset: stepArrayValue(FSR_PRESETS, settings.fsrPreset, dir),
                    });
                  },
                },
                {
                  t: 'Anti-aliasing',
                  isToggle: false,
                  val: settings.antiAliasing,
                  step: (dir: 1 | -1) => {
                    onPlayTone('select');
                    onUpdateSettings({
                      antiAliasing: stepArrayValue(AA_MODES, settings.antiAliasing, dir),
                    });
                  },
                },
                {
                  t: 'FPS Máximo',
                  isToggle: false,
                  val: `${settings.maxFpsLimit} FPS`,
                  step: (dir: 1 | -1) => {
                    onPlayTone('select');
                    onUpdateSettings({
                      maxFpsLimit: stepArrayValue(FPS_LIMITS, settings.maxFpsLimit, dir),
                    });
                  },
                },
                {
                  t: 'HDR10',
                  isToggle: true,
                  checked: settings.hdrOutput,
                  step: () => {
                    onPlayTone(!settings.hdrOutput ? 'toggleOn' : 'toggleOff');
                    onUpdateSettings({ hdrOutput: !settings.hdrOutput });
                  },
                },
                {
                  t: 'Taxa 120 Hz',
                  isToggle: true,
                  checked: settings.refreshRate120Hz,
                  step: () => {
                    onPlayTone(!settings.refreshRate120Hz ? 'toggleOn' : 'toggleOff');
                    onUpdateSettings({ refreshRate120Hz: !settings.refreshRate120Hz });
                  },
                },
                {
                  t: 'Tela Cheia',
                  isToggle: true,
                  checked: isFullscreen,
                  step: () => onToggleFullscreen(),
                },
                {
                  t: 'Girar Paisagem 90°',
                  isToggle: true,
                  checked: isLandscapeRotated,
                  step: () => onToggleLandscapeRotate(),
                },
              ].map((rw, idx) => (
                <button
                  key={rw.t}
                  ref={setFocusRef(focusIdx === idx)}
                  type="button"
                  onClick={() => {
                    setFocusIdx(idx);
                    rw.step(1);
                  }}
                  style={{ animationDelay: `${idx * 20}ms` }}
                  className={`sw2-stagger sw2-btn-polish flex items-center justify-between gap-3 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                    focusIdx === idx ? 'sw2-ring-row z-10' : ''
                  }`}
                >
                  <span className="text-[15.5px] sm:text-[16.5px] font-extrabold">{rw.t}</span>
                  {rw.isToggle ? (
                    <SwitchTogglePill
                      checked={Boolean(rw.checked)}
                      label={rw.checked ? 'Ligado' : 'Desligado'}
                    />
                  ) : (
                    <span className="flex items-center gap-1.5 shrink-0 text-[14px] font-extrabold text-[var(--accent)]">
                      <ChevronLeft className="h-4 w-4 opacity-70" />
                      <span>{rw.val}</span>
                      <ChevronRight className="h-4 w-4 opacity-70" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
          {renderFooterHints('◀ / ▶: Ajustar opção • ▲ / ▼: Navegar', onClose, 'Alternar')}
        </>
      )}

      {/* GPU DRIVERS OVERLAY */}
      {activeModal === 'drivers' && (
        <>
          {renderOverlayHeader('Drivers de GPU', onClose)}
          <div className="flex-1 overflow-y-auto py-1">
            <div className="pane-anim space-y-2.5 px-3 py-2">
              {GPU_DRIVER_PROFILES.map((drv, idx) => {
                const active = settings.activeDriverId === drv.id;
                const focused = focusIdx === idx;
                return (
                  <button
                    key={drv.id}
                    ref={setFocusRef(focused)}
                    type="button"
                    onClick={() => {
                      setFocusIdx(idx);
                      onPlayTone('snap');
                      onUpdateSettings({ activeDriverId: drv.id });
                      onShowToast(`Driver: ${drv.name}`);
                    }}
                    style={{ animationDelay: `${idx * 26}ms` }}
                    className={`sw2-stagger sw2-btn-polish flex w-full items-center justify-between gap-3 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                      focused
                        ? 'sw2-ring-row'
                        : active
                          ? 'ring-2 ring-[var(--accent)]/60'
                          : ''
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <Cpu className="h-6 w-6 text-emerald-500 shrink-0" />
                      <div>
                        <div className="text-[16px] font-extrabold">
                          {drv.name}{' '}
                          <span className="font-mono text-[13.5px] text-[var(--accent)]">
                            {drv.version}
                          </span>
                        </div>
                        <div className="text-[13px] font-semibold text-[var(--muted)]">
                          {drv.vendor}
                        </div>
                      </div>
                    </div>
                    {active && <Check className="h-5 w-5 text-[var(--accent)] shrink-0" />}
                  </button>
                );
              })}

              <button
                ref={setFocusRef(focusIdx === GPU_DRIVER_PROFILES.length)}
                type="button"
                onClick={() => {
                  setFocusIdx(GPU_DRIVER_PROFILES.length);
                  onPlayTone(!settings.bcnTextureDecompression ? 'toggleOn' : 'toggleOff');
                  onUpdateSettings({
                    bcnTextureDecompression: !settings.bcnTextureDecompression,
                  });
                }}
                style={{ animationDelay: `${GPU_DRIVER_PROFILES.length * 26}ms` }}
                className={`sw2-stagger sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                  focusIdx === GPU_DRIVER_PROFILES.length ? 'sw2-ring-row' : ''
                }`}
              >
                <span className="text-[15.5px] font-extrabold">Patch BCn</span>
                <SwitchTogglePill
                  checked={settings.bcnTextureDecompression}
                  label={settings.bcnTextureDecompression ? 'Ligado' : 'Desligado'}
                />
              </button>
            </div>
          </div>
          {renderFooterHints('Turnip / PanVK', onClose, 'Selecionar')}
        </>
      )}

      {/* ALBUM OVERLAY & FULLSCREEN VIEWER */}
      {activeModal === 'album' && (
        <>
          {renderOverlayHeader(`Álbum (${album.length})`, onClose)}
          <div className="flex-1 overflow-y-auto py-3">
            {album.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <Camera className="mb-2.5 h-11 w-11 text-[var(--muted)]" />
                <p className="text-[17px] font-extrabold">Nenhuma captura ainda</p>
                <p className="mt-1 text-[13px] font-semibold text-[var(--muted)]">
                  Pressione Captura no controle para foto ou segure por 5s para vídeo de 1 min
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 px-4 py-2.5">
                {album.map((cap, idx) => {
                  const isVideo = cap.mediaType === 'video';
                  return (
                    <div
                      key={cap.id}
                      ref={setFocusRef(focusIdx === idx && albumViewerIdx === null)}
                      onClick={() => {
                        onPlayTone('select');
                        setFocusIdx(idx);
                        setAlbumViewerIdx(idx);
                      }}
                      style={{ animationDelay: `${Math.min(idx, 12) * 24}ms` }}
                      className={`sw2-stagger rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] cursor-pointer ${
                        focusIdx === idx && albumViewerIdx === null ? 'sw2-ring-row z-10' : ''
                      }`}
                    >
                      <div className="overflow-hidden rounded-[11px]">
                        <div className="relative aspect-video w-full bg-black">
                          {isVideo ? (
                            <video
                              src={cap.dataUrl}
                              playsInline
                              muted
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={cap.dataUrl}
                              alt={cap.title}
                              className="h-full w-full object-cover"
                            />
                          )}
                          {isVideo && (
                            <span className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-extrabold text-white">
                              <Film className="h-3 w-3 text-[#FF4554]" />
                              <span>{cap.durationSec ? `${cap.durationSec}s` : 'Vídeo'}</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 p-3">
                          <div className="min-w-0 truncate">
                            <p className="truncate text-[14px] font-extrabold">{cap.title}</p>
                            <p className="text-[11.5px] font-bold text-[var(--muted)]">
                              {cap.capturedAt}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleShareAlbumItem(cap);
                              }}
                              className="sw2-btn-polish inline-flex items-center gap-1 rounded-lg bg-[var(--accent)]/15 px-2.5 py-2 text-[11.5px] font-extrabold text-[var(--accent)] cursor-pointer"
                              title="Compartilhar foto ou vídeo"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              <span>Y</span>
                            </button>
                            <a
                              href={cap.dataUrl}
                              download={isVideo ? `skyzu-${cap.id}.webm` : `skyzu-${cap.id}.png`}
                              onClick={(e) => e.stopPropagation()}
                              className="sw2-btn-polish rounded-lg bg-[var(--surface-2)] p-2 hover:text-[var(--accent)]"
                              title={isVideo ? 'Baixar WebM' : 'Baixar PNG'}
                            >
                              <Download className="h-4 w-4" />
                            </a>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPlayTone('back');
                                onDeleteAlbumItem(cap.id);
                                const nextIdx = resolveIndexAfterRemoval(idx, album.length - 1);
                                setFocusIdx(nextIdx ?? 0);
                              }}
                              className="sw2-btn-polish rounded-lg bg-rose-500/15 p-2 text-rose-400 cursor-pointer"
                              title="Excluir"
                            >
                              <Trash2 className="h-4 w-4" />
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
          {renderFooterHints('A: Visualizar • Y: Compartilhar • X: Excluir', onClose, 'Visualizar')}

          {albumViewerIdx !== null && album[albumViewerIdx] && (() => {
            const cap = album[albumViewerIdx];
            const isVideo = cap.mediaType === 'video';
            return (
              <div className="ov-anim absolute inset-0 z-40 flex flex-col bg-[#080A0F] text-white">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 shrink-0">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="rounded-full bg-[#00A8FF]/20 px-2.5 py-0.5 font-mono text-[12px] font-extrabold text-[#45E4FF]">
                      {albumViewerIdx + 1} / {album.length}
                    </span>
                    <span className="truncate text-[14.5px] font-extrabold">{cap.title}</span>
                    <span className="shrink-0 text-[12px] font-bold text-white/55">
                      {cap.capturedAt}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onPlayTone('back');
                      setFocusIdx(albumViewerIdx);
                      setAlbumViewerIdx(null);
                    }}
                    className="sw2-btn-polish flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[12.5px] font-extrabold hover:bg-white/20 cursor-pointer"
                  >
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10.5px] font-black text-black">
                      B
                    </span>
                    <span>Fechar</span>
                  </button>
                </div>

                <div className="relative flex flex-1 min-h-0 items-center justify-center bg-black p-2 sm:p-4">
                  {album.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onPlayTone('tickList');
                        setAlbumViewerIdx((i) => stepIndex(i ?? 0, -1, album.length));
                      }}
                      aria-label="Anterior"
                      className="sw2-btn-polish absolute left-3 top-1/2 z-10 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white border border-white/20 hover:border-[#45E4FF] cursor-pointer"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                  )}

                  {isVideo ? (
                    <video
                      key={cap.id}
                      src={cap.dataUrl}
                      controls
                      autoPlay
                      playsInline
                      className="max-h-full max-w-full rounded-lg object-contain"
                    />
                  ) : (
                    <img
                      src={cap.dataUrl}
                      alt={cap.title}
                      className="max-h-full max-w-full rounded-lg object-contain"
                    />
                  )}

                  {album.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onPlayTone('tickList');
                        setAlbumViewerIdx((i) => stepIndex(i ?? 0, 1, album.length));
                      }}
                      aria-label="Próxima"
                      className="sw2-btn-polish absolute right-3 top-1/2 z-10 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white border border-white/20 hover:border-[#45E4FF] cursor-pointer"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2 text-[12.5px] font-bold shrink-0">
                  <span className="text-white/65">◀ / ▶: Trocar Captura</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleShareAlbumItem(cap)}
                      className="sw2-btn-polish inline-flex items-center gap-1.5 rounded-full bg-[#0074F0] px-3 py-1 text-[12px] font-extrabold text-white cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Compartilhar (Y)</span>
                    </button>
                    <a
                      href={cap.dataUrl}
                      download={isVideo ? `skyzu-${cap.id}.webm` : `skyzu-${cap.id}.png`}
                      className="sw2-btn-polish inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[12px] font-extrabold text-white hover:bg-white/20"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Baixar</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        onPlayTone('back');
                        onDeleteAlbumItem(cap.id);
                        const nextIdx = resolveIndexAfterRemoval(albumViewerIdx, album.length - 1);
                        setAlbumViewerIdx(nextIdx);
                        setFocusIdx(nextIdx ?? 0);
                        onShowToast('Captura excluída');
                      }}
                      className="sw2-btn-polish inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-[12px] font-extrabold text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Excluir (X)</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </>
      )}

      {/* SYSTEM IMPORT / EXPORT / SHARE CENTER */}
      {activeModal === 'import' && (
        <>
          {renderOverlayHeader('Importar, Exportar e Compartilhar', onClose)}
          <div className="flex flex-1 min-h-0 flex-col gap-3 py-2 overflow-hidden">
            {/* Top Category Bar */}
            <div className="grid grid-cols-4 gap-2 shrink-0 px-1">
              {(
                [
                  { id: 'games', label: 'Jogos', Icon: FolderOpen },
                  { id: 'keys', label: 'Keys', Icon: KeyRound },
                  { id: 'firmware', label: 'Firmware', Icon: HardDrive },
                  { id: 'saves', label: 'Saves', Icon: Save },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = importTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onPlayTone('tickList');
                      setImportTab(id);
                      setFocusIdx(0);
                    }}
                    className={`sw2-btn-polish flex items-center justify-center gap-2 rounded-[12px] border px-3 py-2.5 text-[13.5px] sm:text-[14.5px] font-extrabold cursor-pointer ${
                      active
                        ? 'border-transparent bg-[var(--accent)] text-white'
                        : 'border-[var(--divider)] bg-[var(--surface)] text-[var(--text)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Status & 3 Action Cards */}
            <div className="flex-1 min-h-0 overflow-y-auto px-1 space-y-3">
              <div className="rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] p-4">
                {importTab === 'games' && (
                  <>
                    <div className="text-[16px] font-extrabold">Gerenciador de Jogos</div>
                    <p className="mt-1 text-[13px] font-semibold text-[var(--muted)]">
                      Importe ROMs (.nsp, .xci, .nro, .nso) para o console ou exporte/compartilhe sua lista.
                    </p>
                    <div className="mt-2 font-mono text-[12.5px] font-bold text-[var(--accent)]">
                      {games.length} jogos instalados · {games.filter((g) => g.isUserImported).length} importado(s)
                    </div>
                  </>
                )}
                {importTab === 'keys' && (
                  <>
                    <div className="text-[16px] font-extrabold">Chaves de Criptografia (Keys)</div>
                    <p className="mt-1 text-[13px] font-semibold text-[var(--muted)]">
                      Importe prod.keys e title.keys, faça backup ou compartilhe com outros dispositivos.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3 font-mono text-[12.5px] font-bold">
                      <span
                        className={
                          systemArchives.prodKeysLoaded ? 'text-emerald-500' : 'text-[var(--muted)]'
                        }
                      >
                        prod.keys:{' '}
                        {systemArchives.prodKeysLoaded
                          ? `${systemArchives.prodKeysFileName} (${systemArchives.prodKeysCount} chaves)`
                          : 'Padrão Skyzu'}
                      </span>
                      <span
                        className={
                          systemArchives.titleKeysLoaded ? 'text-emerald-500' : 'text-[var(--muted)]'
                        }
                      >
                        title.keys: {systemArchives.titleKeysFileName || 'Não carregado'}
                      </span>
                    </div>
                  </>
                )}
                {importTab === 'firmware' && (
                  <>
                    <div className="text-[16px] font-extrabold">Firmware Switch 2</div>
                    <p className="mt-1 text-[13px] font-semibold text-[var(--muted)]">
                      Instale pacotes de firmware (.zip / .nca / .bin), exporte o manifesto ou compartilhe.
                    </p>
                    <div className="mt-2 font-mono text-[12.5px] font-bold text-[var(--accent)]">
                      Versão ativa: {systemArchives.firmwareVersion}
                      {systemArchives.firmwareFileName ? ` · ${systemArchives.firmwareFileName}` : ''}
                    </div>
                  </>
                )}
                {importTab === 'saves' && (
                  <>
                    <div className="text-[16px] font-extrabold">Dados de Save ({activeProfile.name})</div>
                    <p className="mt-1 text-[13px] font-semibold text-[var(--muted)]">
                      Importe arquivos de save, exporte backup completo ou compartilhe seu progresso.
                    </p>
                    <div className="mt-2 font-mono text-[12.5px] font-bold text-[var(--accent)]">
                      Perfil ativo: {activeProfile.name} · {games.length} registros de progresso
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  ref={setFocusRef(focusIdx === 0)}
                  type="button"
                  onClick={() => {
                    setFocusIdx(0);
                    onPlayTone('select');
                    if (importTab === 'games') fileInputRef.current?.click();
                    else if (importTab === 'keys') keysInputRef.current?.click();
                    else if (importTab === 'firmware') fwInputRef.current?.click();
                    else saveInputRef.current?.click();
                  }}
                  className={`sw2-btn-polish flex flex-col items-start gap-2 rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] p-4 text-left cursor-pointer ${
                    focusIdx === 0 ? 'sw2-ring-row z-10' : ''
                  }`}
                >
                  <Upload className="h-6 w-6 text-[var(--accent)]" />
                  <div className="text-[15px] font-extrabold">
                    Importar{' '}
                    {importTab === 'games'
                      ? 'Jogos'
                      : importTab === 'keys'
                        ? 'Keys'
                        : importTab === 'firmware'
                          ? 'Firmware'
                          : 'Saves'}
                  </div>
                  <div className="text-[12px] font-semibold text-[var(--muted)]">
                    Selecionar arquivo do aparelho
                  </div>
                </button>

                <button
                  ref={setFocusRef(focusIdx === 1)}
                  type="button"
                  onClick={() => {
                    setFocusIdx(1);
                    onExportArchive(importTab, false);
                  }}
                  className={`sw2-btn-polish flex flex-col items-start gap-2 rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] p-4 text-left cursor-pointer ${
                    focusIdx === 1 ? 'sw2-ring-row z-10' : ''
                  }`}
                >
                  <Download className="h-6 w-6 text-emerald-500" />
                  <div className="text-[15px] font-extrabold">Exportar</div>
                  <div className="text-[12px] font-semibold text-[var(--muted)]">
                    Baixar backup direto no console
                  </div>
                </button>

                <button
                  ref={setFocusRef(focusIdx === 2)}
                  type="button"
                  onClick={() => {
                    setFocusIdx(2);
                    onExportArchive(importTab, true);
                  }}
                  className={`sw2-btn-polish flex flex-col items-start gap-2 rounded-[14px] border border-[var(--divider)] bg-[var(--surface)] p-4 text-left cursor-pointer ${
                    focusIdx === 2 ? 'sw2-ring-row z-10' : ''
                  }`}
                >
                  <Share2 className="h-6 w-6 text-[#A855F7]" />
                  <div className="text-[15px] font-extrabold">Compartilhar</div>
                  <div className="text-[12px] font-semibold text-[var(--muted)]">
                    Enviar pacote por Bluetooth / Apps
                  </div>
                </button>
              </div>
            </div>
          </div>
          {renderFooterHints('L / R: Categoria • D-Pad: Ação', onClose, 'Selecionar')}
        </>
      )}

      {/* CONSOLE SETTINGS OVERLAY (Two-Level Switch 2 Navigation) */}
      {activeModal === 'settings' && (
        <>
          {renderOverlayHeader(
            langPicker === 'language'
              ? 'Configurações › Idioma'
              : langPicker === 'region'
                ? 'Configurações › Região'
                : 'Configurações',
            onClose,
          )}
          <div className="flex flex-1 min-h-0 flex-col sm:flex-row gap-3 sm:gap-5 overflow-hidden py-2">
            {!langPicker && (
              <div className="flex sm:w-[27%] flex-wrap sm:flex-nowrap sm:flex-col gap-1.5 border-b sm:border-b-0 sm:border-r border-[var(--divider)] px-1.5 py-2 sm:pr-3.5 overflow-y-auto shrink-0">
                {SETTINGS_TABS.map((tab) => {
                  const active = settingsTab === tab.id;
                  const sidebarFocused = menuPane === 'sidebar' && active;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        onPlayTone('tickList');
                        setSettingsTab(tab.id);
                        setMenuPane('content');
                      }}
                      className={`sw2-btn-polish flex items-center gap-2.5 rounded-[12px] px-3 py-2 sm:py-2.5 text-[14px] sm:text-[15px] font-extrabold cursor-pointer ${
                        active
                          ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--divider)]'
                          : 'hover:bg-[var(--surface)]/60'
                      } ${sidebarFocused ? 'sw2-ring-row z-10' : ''}`}
                    >
                      <span
                        className={`h-4 w-[3.5px] rounded-[2px] bg-[var(--accent)] ${
                          active ? 'opacity-100' : 'opacity-0 hidden sm:inline-block'
                        }`}
                      />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div key={`${settingsTab}-${langPicker ?? 'main'}`} className="flex-1 min-h-0 overflow-y-auto px-1">
              {settingsTab === 'theme' && (
                <div className="pane-anim space-y-2 px-2 pt-1.5 pb-2">
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'white', title: 'BRANCO', swatch: '#EBEBED' },
                        { id: 'gray', title: 'CINZA', swatch: '#2B2D33' },
                        { id: 'oled', title: 'PRETO', swatch: '#000000' },
                      ] as { id: SwitchTheme; title: string; swatch: string }[]
                    ).map((t, idx) => {
                      const active = settings.theme === t.id;
                      const focused =
                        menuPane === 'content' && wallpaperChipFocus === null && focusIdx === idx;
                      return (
                        <button
                          key={t.id}
                          ref={setFocusRef(focused)}
                          type="button"
                          onClick={() => {
                            setMenuPane('content');
                            setWallpaperChipFocus(null);
                            setFocusIdx(idx);
                            onPlayTone('snap');
                            onUpdateSettings({ theme: t.id });
                          }}
                          style={{ animationDelay: `${idx * 24}ms` }}
                          className={`sw2-stagger sw2-btn-polish flex flex-col items-center gap-1.5 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-2.5 py-2 text-center cursor-pointer ${
                            focused
                              ? 'sw2-ring-row z-10'
                              : active
                                ? 'ring-2 ring-[var(--accent)]/60'
                                : ''
                          }`}
                        >
                          <div className="relative flex h-7 w-full items-center justify-center rounded-[7px] border border-zinc-500/35" style={{ backgroundColor: t.swatch }}>
                            {active && (
                              <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-sm">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <span className="text-[13px] font-extrabold tracking-wide">
                            {t.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    ref={setFocusRef(menuPane === 'content' && wallpaperChipFocus === null && focusIdx === 3)}
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(3);
                    }}
                    className={`rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 space-y-1.5 ${
                      menuPane === 'content' && wallpaperChipFocus === null && focusIdx === 3
                        ? 'sw2-ring-row z-10'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[14.5px] font-extrabold">
                        <ImageIcon className="h-4 w-4 text-[var(--accent)]" />
                        <span>Plano de Fundo</span>
                      </span>
                      <div className="flex items-center gap-2">
                        {(() => {
                          const presetsCount = settings.customWallpaperUrl ? 6 : 5;
                          const galFocused =
                            menuPane === 'content' && wallpaperChipFocus === presetsCount;
                          const clrFocused =
                            menuPane === 'content' && wallpaperChipFocus === presetsCount + 1;
                          return (
                            <>
                              <button
                                ref={setFocusRef(galFocused)}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMenuPane('content');
                                  setFocusIdx(3);
                                  onPlayTone('select');
                                  wallpaperInputRef.current?.click();
                                }}
                                className={`sw2-btn-polish rounded-lg border border-[var(--divider)] bg-[var(--surface-2)] px-2.5 py-1 text-[11.5px] font-extrabold text-[var(--accent)] cursor-pointer ${
                                  galFocused ? 'sw2-ring-tile z-10' : ''
                                }`}
                              >
                                {settings.customWallpaperUrl ? 'Trocar Foto' : 'Da Galeria'}
                              </button>
                              {settings.customWallpaperUrl && (
                                <button
                                  ref={setFocusRef(clrFocused)}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onPlayTone('back');
                                    onUpdateSettings({
                                      customWallpaperUrl: null,
                                      wallpaperPreset:
                                        settings.wallpaperPreset === 'custom'
                                          ? 'none'
                                          : settings.wallpaperPreset,
                                    });
                                    onShowToast('Foto removida');
                                  }}
                                  className={`sw2-btn-polish rounded-lg border border-rose-500/35 bg-rose-500/12 px-2.5 py-1 text-[11.5px] font-extrabold text-rose-400 cursor-pointer ${
                                    clrFocused ? 'sw2-ring-tile z-10' : ''
                                  }`}
                                >
                                  Limpar
                                </button>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'none', label: 'Padrão' },
                          { id: 'waves', label: 'Ondas' },
                          { id: 'aurora', label: 'Aurora' },
                          { id: 'neon', label: 'Neon' },
                          { id: 'grid', label: 'Grade' },
                          ...(settings.customWallpaperUrl
                            ? [{ id: 'custom' as WallpaperPreset, label: 'Foto' }]
                            : []),
                        ] as { id: WallpaperPreset; label: string }[]
                      ).map((wp, chipIdx) => {
                        const selected = settings.wallpaperPreset === wp.id;
                        const chipFocused =
                          menuPane === 'content' && wallpaperChipFocus === chipIdx;
                        return (
                          <button
                            key={wp.id}
                            ref={setFocusRef(chipFocused)}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuPane('content');
                              setFocusIdx(3);
                              setWallpaperChipFocus(chipIdx);
                              onPlayTone('snap');
                              onUpdateSettings({ wallpaperPreset: wp.id });
                            }}
                            className={`sw2-btn-polish rounded-full px-2.5 py-0.5 text-[12px] font-extrabold border cursor-pointer ${
                              selected
                                ? 'border-transparent bg-[var(--accent)] text-white'
                                : 'border-[var(--divider)] bg-[var(--surface-2)] text-[var(--text)]'
                            } ${chipFocused ? 'sw2-ring z-10' : ''}`}
                          >
                            {wp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    ref={setFocusRef(menuPane === 'content' && wallpaperChipFocus === null && focusIdx === 4)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setWallpaperChipFocus(null);
                      setFocusIdx(4);
                      const nextDyn = !settings.dynamicBackground;
                      onPlayTone(nextDyn ? 'toggleOn' : 'toggleOff');
                      onUpdateSettings({ dynamicBackground: nextDyn });
                    }}
                    className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-3.5 py-2 text-left cursor-pointer ${
                      menuPane === 'content' && wallpaperChipFocus === null && focusIdx === 4
                        ? 'sw2-ring-row z-10'
                        : ''
                    }`}
                  >
                    <div>
                      <div className="text-[14.5px] font-extrabold">Fundo Dinâmico</div>
                      <div className="text-[11.5px] font-semibold text-[var(--muted)]">
                        Animação suave contínua no plano de fundo
                      </div>
                    </div>
                    <SwitchTogglePill
                      checked={Boolean(settings.dynamicBackground)}
                      label={settings.dynamicBackground ? 'Ligado' : 'Desligado'}
                    />
                  </button>
                </div>
              )}

              {settingsTab === 'display' && (
                <div className="pane-anim flex flex-col gap-2.5 px-3 pt-3 pb-7">
                  {[
                    {
                      t: 'Modo de Exibição',
                      isToggle: false,
                      val: settings.dockedMode ? 'Dock (1080p)' : 'Portátil (720p)',
                      step: () => {
                        onPlayTone(!settings.dockedMode ? 'toggleOn' : 'toggleOff');
                        onUpdateSettings({ dockedMode: !settings.dockedMode });
                      },
                    },
                    {
                      t: 'Resolução / Escala',
                      isToggle: false,
                      val: settings.outputScale,
                      step: (dir: 1 | -1) => {
                        onPlayTone('select');
                        onUpdateSettings({
                          outputScale: stepArrayValue(OUTPUT_SCALES, settings.outputScale, dir),
                        });
                      },
                    },
                    {
                      t: 'Upscaler',
                      isToggle: false,
                      val: settings.upscaler,
                      step: (dir: 1 | -1) => {
                        onPlayTone('select');
                        onUpdateSettings({
                          upscaler: stepArrayValue(UPSCALERS, settings.upscaler, dir),
                        });
                      },
                    },
                    {
                      t: 'Predefinição FSR',
                      isToggle: false,
                      val: settings.fsrPreset,
                      step: (dir: 1 | -1) => {
                        onPlayTone('select');
                        onUpdateSettings({
                          fsrPreset: stepArrayValue(FSR_PRESETS, settings.fsrPreset, dir),
                        });
                      },
                    },
                    {
                      t: 'Anti-aliasing',
                      isToggle: false,
                      val: settings.antiAliasing,
                      step: (dir: 1 | -1) => {
                        onPlayTone('select');
                        onUpdateSettings({
                          antiAliasing: stepArrayValue(AA_MODES, settings.antiAliasing, dir),
                        });
                      },
                    },
                    {
                      t: 'FPS Máximo',
                      isToggle: false,
                      val: `${settings.maxFpsLimit} FPS`,
                      step: (dir: 1 | -1) => {
                        onPlayTone('select');
                        onUpdateSettings({
                          maxFpsLimit: stepArrayValue(FPS_LIMITS, settings.maxFpsLimit, dir),
                        });
                      },
                    },
                    {
                      t: 'HDR10',
                      isToggle: true,
                      checked: settings.hdrOutput,
                      step: () => {
                        onPlayTone(!settings.hdrOutput ? 'toggleOn' : 'toggleOff');
                        onUpdateSettings({ hdrOutput: !settings.hdrOutput });
                      },
                    },
                    {
                      t: 'Taxa 120 Hz',
                      isToggle: true,
                      checked: settings.refreshRate120Hz,
                      step: () => {
                        onPlayTone(!settings.refreshRate120Hz ? 'toggleOn' : 'toggleOff');
                        onUpdateSettings({ refreshRate120Hz: !settings.refreshRate120Hz });
                      },
                    },
                    {
                      t: 'Tela Cheia',
                      isToggle: true,
                      checked: isFullscreen,
                      step: () => onToggleFullscreen(),
                    },
                    {
                      t: 'Paisagem 90°',
                      isToggle: true,
                      checked: isLandscapeRotated,
                      step: () => onToggleLandscapeRotate(),
                    },
                  ].map((rw, idx) => {
                    const focused = menuPane === 'content' && focusIdx === idx;
                    return (
                      <button
                        key={rw.t}
                        ref={setFocusRef(focused)}
                        type="button"
                        onClick={() => {
                          setMenuPane('content');
                          setFocusIdx(idx);
                          rw.step(1);
                        }}
                        style={{ animationDelay: `${idx * 18}ms` }}
                        className={`sw2-stagger sw2-btn-polish flex w-full items-center justify-between gap-3 rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                          focused ? 'sw2-ring-row z-10' : ''
                        }`}
                      >
                        <span className="text-[15.5px] font-extrabold">{rw.t}</span>
                        {rw.isToggle ? (
                          <SwitchTogglePill
                            checked={Boolean(rw.checked)}
                            label={rw.checked ? 'Ligado' : 'Desligado'}
                          />
                        ) : (
                          <span className="flex items-center gap-1.5 shrink-0 text-[14px] font-extrabold text-[var(--accent)]">
                            <ChevronLeft className="h-4 w-4 opacity-70" />
                            <span>{rw.val}</span>
                            <ChevronRight className="h-4 w-4 opacity-70" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {settingsTab === 'audio' && (
                <div className="pane-anim space-y-3 px-3 pt-3 pb-7">
                  <button
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 0)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(0);
                      const next = !settings.uiSoundsEnabled;
                      setSwitchSfxVolume(settings.audioVolume);
                      if (next) switchSfx.play(true, 'toggleOn');
                      onUpdateSettings({ uiSoundsEnabled: next });
                    }}
                    className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                      menuPane === 'content' && focusIdx === 0 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    <span className="text-[15.5px] font-extrabold">Sons de Navegação</span>
                    <SwitchTogglePill
                      checked={settings.uiSoundsEnabled}
                      label={settings.uiSoundsEnabled ? 'Ligado' : 'Mudo'}
                    />
                  </button>

                  <div
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 1)}
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(1);
                    }}
                    className={`rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 space-y-3 ${
                      menuPane === 'content' && focusIdx === 1 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[15.5px] font-extrabold">
                      <span className="flex items-center gap-2">
                        {settings.audioVolume === 0 || !settings.uiSoundsEnabled ? (
                          <VolumeX className="h-5 w-5 text-rose-400" />
                        ) : (
                          <Volume2 className="h-5 w-5 text-[var(--accent)]" />
                        )}
                        Volume dos Sons
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[15px] text-[var(--accent)]">
                          {settings.audioVolume === 0 || !settings.uiSoundsEnabled
                            ? 'Mudo (0%)'
                            : `${settings.audioVolume}%`}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuPane('content');
                            setSwitchSfxVolume(settings.audioVolume);
                            if (settings.audioVolume > 0) {
                              if (!settings.uiSoundsEnabled) {
                                onUpdateSettings({ uiSoundsEnabled: true });
                              }
                              switchSfx.play(true, 'select');
                            }
                          }}
                          className="sw2-btn-polish rounded-full border border-[var(--divider)] bg-[var(--surface-2)] px-3 py-1 text-[12.5px] font-extrabold text-[var(--accent)] cursor-pointer"
                        >
                          Testar Som
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuPane('content');
                          setFocusIdx(1);
                          const nextVol = Math.max(0, settings.audioVolume - 10);
                          setSwitchSfxVolume(nextVol);
                          onUpdateSettings({
                            audioVolume: nextVol,
                            uiSoundsEnabled: nextVol > 0,
                          });
                          if (nextVol > 0) switchSfx.play(true, 'tickList');
                        }}
                        className="sw2-btn-polish flex h-9 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--divider)] bg-[var(--surface-2)] text-[16px] font-extrabold cursor-pointer"
                        aria-label="Diminuir volume"
                      >
                        −
                      </button>

                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={settings.audioVolume}
                        onChange={(e) => {
                          const nextVol = Number(e.target.value);
                          setSwitchSfxVolume(nextVol);
                          onUpdateSettings({
                            audioVolume: nextVol,
                            uiSoundsEnabled: nextVol > 0,
                          });
                          if (nextVol > 0) switchSfx.play(true, 'tickList');
                        }}
                        className="flex-1 accent-[var(--accent)] cursor-pointer"
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuPane('content');
                          setFocusIdx(1);
                          const nextVol = Math.min(100, settings.audioVolume + 10);
                          setSwitchSfxVolume(nextVol);
                          onUpdateSettings({
                            audioVolume: nextVol,
                            uiSoundsEnabled: true,
                          });
                          switchSfx.play(true, 'tickList');
                        }}
                        className="sw2-btn-polish flex h-9 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--divider)] bg-[var(--surface-2)] text-[16px] font-extrabold cursor-pointer"
                        aria-label="Aumentar volume"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {settingsTab === 'language' && !langPicker && (
                <div className="pane-anim space-y-3 px-3 pt-3 pb-7">
                  <button
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 0)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(0);
                      onPlayTone('select');
                      setLangPickerIdx(
                        Math.max(0, AVAILABLE_LOCALES.findIndex((l) => l.code === settings.appLanguage)),
                      );
                      setLangPicker('language');
                    }}
                    className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-4 text-left cursor-pointer ${
                      menuPane === 'content' && focusIdx === 0 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    <span className="text-[15.5px] font-extrabold">Idioma</span>
                    <span className="flex items-center gap-1.5 text-[14.5px] font-extrabold text-[var(--accent)]">
                      <ChevronLeft className="h-4 w-4 opacity-70" />
                      <span>
                        {AVAILABLE_LOCALES.find((l) => l.code === settings.appLanguage)?.label ??
                          settings.appLanguage}
                      </span>
                      <ChevronRight className="h-4 w-4 opacity-70" />
                    </span>
                  </button>

                  <button
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 1)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(1);
                      onPlayTone('select');
                      setLangPickerIdx(Math.max(0, SYSTEM_REGIONS.indexOf(settings.systemRegion)));
                      setLangPicker('region');
                    }}
                    className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-4 text-left cursor-pointer ${
                      menuPane === 'content' && focusIdx === 1 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    <span className="text-[15.5px] font-extrabold">Região</span>
                    <span className="flex items-center gap-1.5 text-[14.5px] font-extrabold text-[var(--accent)]">
                      <ChevronLeft className="h-4 w-4 opacity-70" />
                      <span>{settings.systemRegion}</span>
                      <ChevronRight className="h-4 w-4 opacity-70" />
                    </span>
                  </button>
                </div>
              )}

              {settingsTab === 'language' && langPicker === 'language' && (
                <div className="pane-anim space-y-2 px-3 pt-3 pb-7">
                  {AVAILABLE_LOCALES.map((loc, idx) => {
                    const active = settings.appLanguage === loc.code;
                    const focused = langPickerIdx === idx;
                    return (
                      <button
                        key={loc.code}
                        ref={setFocusRef(focused)}
                        type="button"
                        onClick={() => {
                          onPlayTone('snap');
                          onUpdateSettings({ appLanguage: loc.code });
                          setLangPicker(null);
                        }}
                        className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3 text-left cursor-pointer ${
                          focused ? 'sw2-ring-row z-10' : ''
                        }`}
                      >
                        <span className="text-[15px] font-extrabold">{loc.label}</span>
                        {active && <Check className="h-5 w-5 text-[var(--accent)]" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {settingsTab === 'language' && langPicker === 'region' && (
                <div className="pane-anim space-y-2 px-3 pt-3 pb-7">
                  {SYSTEM_REGIONS.map((reg, idx) => {
                    const active = settings.systemRegion === reg;
                    const focused = langPickerIdx === idx;
                    return (
                      <button
                        key={reg}
                        ref={setFocusRef(focused)}
                        type="button"
                        onClick={() => {
                          onPlayTone('snap');
                          onUpdateSettings({ systemRegion: reg });
                          setLangPicker(null);
                        }}
                        className={`sw2-btn-polish flex w-full items-center justify-between rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] px-4 py-3.5 text-left cursor-pointer ${
                          focused ? 'sw2-ring-row z-10' : ''
                        }`}
                      >
                        <span className="text-[15.5px] font-extrabold">{reg}</span>
                        {active && <Check className="h-5 w-5 text-[var(--accent)]" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {settingsTab === 'system' && (
                <div className="pane-anim space-y-3 px-3 pt-3 pb-7">
                  <div className="rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] p-4 space-y-1.5">
                    <p className="text-[16.5px] font-extrabold">Skyzu OS • Switch 2</p>
                    <p className="text-[13.5px] font-bold text-[var(--muted)]">
                      Firmware 20.0.1 · CNX Traduções: {CNX_TRANSLATIONS.length}
                    </p>
                    {connectedGamepadName && (
                      <p className="text-[13px] font-bold text-emerald-500">
                        Controle: {connectedGamepadName}
                      </p>
                    )}
                  </div>
                  <button
                    ref={setFocusRef(menuPane === 'content' && focusIdx === 0)}
                    type="button"
                    onClick={() => {
                      setMenuPane('content');
                      setFocusIdx(0);
                      onPlayTone('snap');
                      onResetSettings();
                      onShowToast('Padrão restaurado');
                    }}
                    className={`sw2-btn-polish rounded-[12px] border border-rose-500/35 bg-rose-500/15 px-5 py-3 text-[14.5px] font-extrabold text-rose-400 cursor-pointer ${
                      menuPane === 'content' && focusIdx === 0 ? 'sw2-ring-row z-10' : ''
                    }`}
                  >
                    Restaurar Padrão
                  </button>
                </div>
              )}
            </div>
          </div>
          {renderFooterHints(
            langPicker
              ? '▲ / ▼: Escolher • A: Confirmar • B: Voltar'
              : wallpaperChipFocus !== null
                ? '◀ / ▶: Fundo • A: Selecionar • B: Voltar'
                : menuPane === 'sidebar'
                  ? '▲ / ▼: Abas • ▶ / A: Abrir Opções'
                  : '▲ / ▼: Opções • ◀ / ▶: Ajustar • B: Abas',
            () => {
              if (langPicker) {
                onPlayTone('back');
                setLangPicker(null);
              } else if (wallpaperChipFocus !== null) {
                onPlayTone('back');
                setWallpaperChipFocus(null);
              } else {
                const res = resolveTwoLevelBack(menuPane);
                if (res.shouldClose) onClose();
                else {
                  onPlayTone('back');
                  setMenuPane(res.pane);
                }
              }
            },
            'OK',
          )}
        </>
      )}
    </div>
  );
};
