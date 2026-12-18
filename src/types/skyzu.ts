export type RomFormat = 'NRO' | 'NSO' | 'NSP' | 'XCI';

export type CompatibilityStatus = 'Homebrew' | 'Playable' | 'Diagnostic' | 'Inspected';

export interface RomModItem {
  name: string;
  enabled: boolean;
}

export interface RomHeaderMetadata {
  magic: string;
  validSignature: boolean;
  architecture: string;
  sections?: {
    name: string;
    offset: string;
    size: number;
  }[];
  pfsFileCount?: number;
  assetSectionFound?: boolean;
  fingerprint: string;
}

export interface GameEntry {
  id: string;
  title: string;
  publisher: string;
  titleId: string;
  version: string;
  format: RomFormat;
  sizeBytes: number;
  compatibility: CompatibilityStatus;
  playtimeMinutes: number;
  lastPlayed: string | null;
  favorite: boolean;
  isUserImported?: boolean;
  accentColor: string;
  bgGradient?: string;
  coverUrl?: string;
  virtualCardLoaded?: boolean;
  editionLabel?: string;
  updates?: RomModItem[];
  mods?: RomModItem[];
  simulationMode: 'shader' | 'audio' | 'input' | 'video';
  headerMeta: RomHeaderMetadata;
}

export type AppLocale =
  | 'pt-BR'
  | 'en'
  | 'de'
  | 'el'
  | 'es'
  | 'es-419'
  | 'fr'
  | 'hu'
  | 'id'
  | 'it'
  | 'ja'
  | 'ko'
  | 'pl'
  | 'ru'
  | 'ta'
  | 'zh-Hans'
  | 'zh-Hant';

export interface GpuDriverProfile {
  id: string;
  name: string;
  version: string;
  vendor: string;
  bcnEnabled: boolean;
  fileRedirectEnabled: boolean;
  description: string;
}

export type SwitchTheme = 'white' | 'gray' | 'oled';
export type WallpaperPreset = 'none' | 'waves' | 'aurora' | 'neon' | 'grid' | 'custom';

export interface EmulatorSettings {
  theme: SwitchTheme;
  wallpaperPreset: WallpaperPreset;
  customWallpaperUrl: string | null;
  dynamicBackground: boolean;
  uiSoundsEnabled: boolean;
  appLanguage: AppLocale;
  systemRegion: 'Américas' | 'Europa' | 'Japão' | 'Coreia' | 'Taiwan';
  dockedMode: boolean;
  hdrOutput: boolean;
  refreshRate120Hz: boolean;
  upscaler: 'Desligado' | 'Bilinear' | 'AMD FSR 1.0';
  fsrPreset: 'Desempenho' | 'Qualidade' | 'Nitidez Máxima';
  antiAliasing: 'Desligado' | 'FXAA';
  outputScale: '1.0x (Nativa)' | '1.25x' | '1.5x' | '1.75x' | '2.0x' | '2.5x' | '3.0x' | '3.5x' | '4.0x';
  resolutionScale: 0.5 | 0.75 | 1 | 1.5 | 2;
  vsyncEnabled: boolean;
  tripleBuffering: boolean;
  maxFpsLimit: 30 | 60 | 120;
  activeDriverId: string;
  bcnTextureDecompression: boolean;
  shaderCacheEnabled: boolean;
  audioBackend: 'WebAudio (cubeb)' | 'Null Sink';
  audioSampleRate: 48000 | 44100;
  audioVolume: number;
  edenVideoDecoder: boolean;
  showPerfOverlay: boolean;
}

export type SwitchButton =
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'L'
  | 'R'
  | 'ZL'
  | 'ZR'
  | 'Plus'
  | 'Minus'
  | 'DUp'
  | 'DDown'
  | 'DLeft'
  | 'DRight'
  | 'L3'
  | 'R3'
  | 'SL_L'
  | 'SR_L'
  | 'Capture'
  | 'SL_R'
  | 'SR_R'
  | 'C'
  | 'GL'
  | 'GR'
  | 'Home';

export interface ControllerConfig {
  profileType: 'Pro Controle 2' | 'Joy-Con 2 (E)' | 'Joy-Con 2 (D)';
  gamepadLayout: 'nintendo' | 'standard';
  autoMap: boolean;
  deadzonePercent: number;
  leftStickDeadzone: number;
  rightStickDeadzone: number;
  triggerDeadzone: number;
  rumbleEnabled: boolean;
  onScreenControls: boolean;
  keyBindings: Record<SwitchButton, string>;
}

export interface AlbumCapture {
  id: string;
  title: string;
  capturedAt: string;
  dataUrl: string;
  mediaType?: 'image' | 'video';
  durationSec?: number;
}

export interface GameGroup {
  id: string;
  name: string;
  gameIds: string[];
}

export interface SystemArchiveState {
  prodKeysLoaded: boolean;
  prodKeysFileName: string | null;
  prodKeysCount: number;
  titleKeysLoaded: boolean;
  titleKeysFileName: string | null;
  firmwareVersion: string;
  firmwareFileName: string | null;
  firmwareInstalledAt: string | null;
}

export interface KeyboardRequest {
  prompt: string;
  initialValue: string;
  maxLength?: number;
  allowEmpty?: boolean;
  onConfirm: (value: string) => void;
}

export interface UserProfile {
  id: string;
  name: string;
  avatarIdx: number;
  bgColor: string;
  iconShadow: boolean;
  friendCode: string;
  status: string;
}

export type SystemDockId =
  | 'controllers'
  | 'display'
  | 'drivers'
  | 'options'
  | 'album'
  | 'folder'
  | 'settings';

export type ActiveModal =
  | 'none'
  | 'all-software'
  | 'options'
  | 'profile'
  | 'controllers'
  | 'mapping'
  | 'display'
  | 'drivers'
  | 'album'
  | 'import'
  | 'settings'
  | 'sleep';

export interface PlayableEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'coin' | 'hazard' | 'bolt' | 'boost';
  radius: number;
  active: boolean;
}

export interface SuspendedGameState {
  gameId: string;
  playerX: number;
  playerY: number;
  vx: number;
  vy: number;
  score: number;
  bestScore: number;
  level: number;
  speed: number;
  scroll: number;
  tick: number;
  frameCounter: number;
  entities: PlayableEntity[];
  spawnTimer: number;
  hitFlash: number;
}

