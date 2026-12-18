import { SystemDockId } from '../types/skyzu';
import { computeDirectionalPitchMultiplier, computeSpatialPan } from './audioMath';

let sharedCtx: AudioContext | null = null;
let busNode: GainNode | null = null;
let masterGainScale = 0.85;

export function setSwitchSfxVolume(volumePercent: number) {
  const clamped = Math.max(0, Math.min(100, volumePercent));
  masterGainScale = clamped === 0 ? 0 : Math.pow(clamped / 100, 0.78);
  if (busNode && sharedCtx) {
    busNode.gain.setTargetAtTime(masterGainScale, sharedCtx.currentTime, 0.01);
  }
}

function getAudioBus(): { ctx: AudioContext; out: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
    const compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, sharedCtx.currentTime);
    compressor.knee.setValueAtTime(14, sharedCtx.currentTime);
    compressor.ratio.setValueAtTime(5, sharedCtx.currentTime);
    compressor.attack.setValueAtTime(0.002, sharedCtx.currentTime);
    compressor.release.setValueAtTime(0.09, sharedCtx.currentTime);

    const masterGain = sharedCtx.createGain();
    masterGain.gain.setValueAtTime(masterGainScale, sharedCtx.currentTime);
    masterGain.connect(compressor);
    compressor.connect(sharedCtx.destination);
    busNode = masterGain;
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return { ctx: sharedCtx, out: busNode ?? sharedCtx.destination };
}

function tone(
  freq: number,
  endFreq: number,
  duration: number,
  gainVal: number,
  type: OscillatorType = 'sine',
  delay = 0,
  pan = 0,
) {
  if (masterGainScale <= 0) return;
  const bus = getAudioBus();
  if (!bus) return;

  const { ctx, out } = bus;
  const peak = Math.min(0.95, gainVal * 3.1);
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freq), now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

  const attackEnd = now + 0.004;
  const holdEnd = now + Math.max(0.012, duration * 0.36);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, attackEnd);
  gain.gain.setValueAtTime(peak * 0.85, holdEnd);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);

  if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    gain.connect(panner);
    panner.connect(out);
  } else {
    gain.connect(out);
  }

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function noiseBurst(
  duration: number,
  gainVal: number,
  freq = 1600,
  delay = 0,
  filterType: BiquadFilterType = 'bandpass',
  pan = 0,
) {
  if (masterGainScale <= 0) return;
  const bus = getAudioBus();
  if (!bus) return;

  const { ctx, out } = bus;
  const peak = Math.min(0.75, gainVal * 2.8);
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp((-i / sampleCount) * 4.4);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  if (filterType === 'bandpass') filter.Q.value = 1.8;

  const gain = ctx.createGain();
  const now = ctx.currentTime + delay;
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    gain.connect(panner);
    panner.connect(out);
  } else {
    gain.connect(out);
  }
  src.start(now);
}

const DOCK_PITCH_MAP: Record<SystemDockId, number> = {
  controllers: 1.0,
  display: 1.08,
  drivers: 1.14,
  options: 1.22,
  album: 1.16,
  folder: 0.96,
  settings: 0.92,
};

export type SwitchSfxKind =
  | 'tick'
  | 'tickCard'
  | 'tickDock'
  | 'tickList'
  | 'zone'
  | 'select'
  | 'back'
  | 'snap'
  | 'toggleOn'
  | 'toggleOff'
  | 'launch'
  | 'resume'
  | 'suspend'
  | 'closeSoftware'
  | 'kbdTap'
  | 'kbdConfirm'
  | 'shutter'
  | 'controllerConnect'
  | 'controllerDisconnect'
  | 'error';

export const switchSfx = {
  tick(enabled: boolean) {
    if (!enabled) return;
    tone(760, 540, 0.036, 0.16, 'triangle');
    tone(1420, 1080, 0.022, 0.08, 'sine');
  },
  tickCardAt(
    enabled: boolean,
    index: number,
    total: number,
    direction: 'left' | 'right' | 'neutral' = 'neutral',
  ) {
    if (!enabled) return;
    const pan = computeSpatialPan(index, total, 0.58);
    const mult = computeDirectionalPitchMultiplier(direction, index, total);
    // Switch 2 warm ceramic-marimba card glide + tiny airy transient
    tone(520 * mult, 390 * mult, 0.044, 0.19, 'triangle', 0, pan);
    tone(1240 * mult, 960 * mult, 0.026, 0.09, 'sine', 0.002, pan);
    noiseBurst(0.014, 0.05, 2200, 0, 'bandpass', pan);
  },
  tickCard(enabled: boolean) {
    this.tickCardAt(enabled, 1, 3, 'neutral');
  },
  tickDockAt(
    enabled: boolean,
    index: number,
    total: number,
    dockId?: SystemDockId,
    direction: 'left' | 'right' | 'neutral' = 'neutral',
  ) {
    if (!enabled) return;
    const pan = computeSpatialPan(index, total, 0.54);
    const dockPitch = dockId ? DOCK_PITCH_MAP[dockId] : 1;
    const mult = dockPitch * computeDirectionalPitchMultiplier(direction, index, total);
    // Switch 2 glossy droplet tick unique per dock icon position
    tone(880 * mult, 720 * mult, 0.038, 0.17, 'sine', 0, pan);
    tone(1760 * mult, 1380 * mult, 0.024, 0.075, 'triangle', 0.004, pan);
  },
  tickDock(enabled: boolean) {
    this.tickDockAt(enabled, 2, 5, undefined, 'neutral');
  },
  tickList(enabled: boolean) {
    if (!enabled) return;
    // Crisp Switch 2 vertical menu scroll tick
    tone(790, 620, 0.035, 0.17, 'triangle');
    tone(1540, 1220, 0.022, 0.07, 'sine');
  },
  zoneMove(enabled: boolean, direction: 'up' | 'down' = 'down') {
    if (!enabled) return;
    if (direction === 'up') {
      tone(520, 740, 0.048, 0.16, 'sine');
      tone(1040, 1280, 0.032, 0.07, 'triangle', 0.006);
    } else {
      tone(660, 480, 0.048, 0.16, 'sine');
      tone(1160, 920, 0.032, 0.07, 'triangle', 0.006);
    }
  },
  zone(enabled: boolean) {
    this.zoneMove(enabled, 'down');
  },
  select(enabled: boolean) {
    if (!enabled) return;
    // Switch 2 rounded double-bell confirmation
    tone(740, 987.77, 0.068, 0.2, 'sine', 0);
    tone(1174.66, 1479.98, 0.088, 0.15, 'sine', 0.028);
  },
  back(enabled: boolean) {
    if (!enabled) return;
    // Warm Switch 2 downward return pop
    tone(560, 340, 0.078, 0.19, 'sine', 0);
    tone(420, 260, 0.055, 0.1, 'triangle', 0.012);
  },
  toggleOn(enabled: boolean) {
    if (!enabled) return;
    tone(659.25, 987.77, 0.062, 0.19, 'triangle', 0);
    tone(1318.51, 1567.98, 0.075, 0.15, 'sine', 0.028);
  },
  toggleOff(enabled: boolean) {
    if (!enabled) return;
    tone(783.99, 493.88, 0.068, 0.18, 'triangle', 0);
  },
  snap(enabled: boolean) {
    if (!enabled) return;
    // Authentic Switch 2 magnetic Joy-Con click-clack
    noiseBurst(0.016, 0.11, 2400, 0, 'bandpass');
    tone(520, 290, 0.03, 0.21, 'triangle', 0);
    tone(1560, 1280, 0.022, 0.14, 'sine', 0);
    tone(990, 760, 0.036, 0.23, 'triangle', 0.046);
    tone(2080, 2420, 0.032, 0.16, 'sine', 0.046);
  },
  controllerConnect(enabled: boolean) {
    if (!enabled) return;
    this.snap(true);
    tone(880, 1046.5, 0.078, 0.19, 'sine', 0.11);
    tone(1318.51, 1567.98, 0.115, 0.2, 'sine', 0.16);
  },
  controllerDisconnect(enabled: boolean) {
    if (!enabled) return;
    tone(659.25, 493.88, 0.075, 0.19, 'triangle', 0);
    tone(440, 293.66, 0.105, 0.18, 'sine', 0.06);
  },
  shutter(enabled: boolean) {
    if (!enabled) return;
    noiseBurst(0.028, 0.2, 2400, 0, 'highpass');
    noiseBurst(0.024, 0.16, 1700, 0.042, 'highpass');
    tone(1046.5, 1318.5, 0.088, 0.17, 'sine', 0.052);
  },
  launch(enabled: boolean) {
    if (!enabled) return;
    // Switch 2 radiant ascending software-launch bloom
    noiseBurst(0.022, 0.08, 1900, 0, 'bandpass');
    tone(523.25, 659.25, 0.09, 0.21, 'triangle', 0, -0.2);
    tone(783.99, 1046.5, 0.145, 0.21, 'sine', 0.048, 0.15);
    tone(1318.5, 1567.98, 0.165, 0.17, 'sine', 0.095, 0);
  },
  resume(enabled: boolean) {
    if (!enabled) return;
    tone(659.25, 987.77, 0.082, 0.2, 'sine', 0, -0.15);
    tone(1046.5, 1396.91, 0.11, 0.18, 'sine', 0.036, 0.15);
  },
  suspend(enabled: boolean) {
    if (!enabled) return;
    // Authentic Switch 2 HOME return glide while game suspends smoothly
    noiseBurst(0.032, 0.07, 1100, 0, 'bandpass');
    tone(783.99, 523.25, 0.085, 0.19, 'sine', 0, 0.15);
    tone(587.33, 440, 0.105, 0.16, 'triangle', 0.042, -0.12);
  },
  closeSoftware(enabled: boolean) {
    if (!enabled) return;
    // Authentic Switch 2 closing-software soft swoop + 2-step gentle release chime
    noiseBurst(0.04, 0.09, 900, 0, 'bandpass');
    tone(659.25, 493.88, 0.082, 0.2, 'sine', 0);
    tone(493.88, 329.63, 0.115, 0.18, 'triangle', 0.055);
    tone(293.66, 220, 0.11, 0.11, 'sine', 0.09);
  },
  kbdTap(enabled: boolean) {
    if (!enabled) return;
    tone(880, 690, 0.03, 0.17, 'triangle');
    tone(1560, 1240, 0.018, 0.07, 'sine');
  },
  kbdConfirm(enabled: boolean) {
    if (!enabled) return;
    tone(783.99, 1046.5, 0.085, 0.21, 'sine', 0);
    tone(1174.66, 1567.98, 0.105, 0.18, 'sine', 0.042);
  },
  error(enabled: boolean) {
    if (!enabled) return;
    tone(240, 175, 0.085, 0.19, 'triangle', 0);
    tone(205, 150, 0.095, 0.16, 'triangle', 0.055);
  },
  dockOpen(enabled: boolean, id: SystemDockId) {
    if (!enabled) return;
    switch (id) {
      case 'controllers':
        this.snap(true);
        break;
      case 'display':
        tone(740, 987.77, 0.075, 0.2, 'sine', 0);
        tone(1174.66, 1479.98, 0.095, 0.17, 'sine', 0.032);
        break;
      case 'drivers':
        tone(622.25, 830.61, 0.062, 0.19, 'triangle', 0);
        tone(932.33, 1244.51, 0.088, 0.16, 'sine', 0.036);
        break;
      case 'options':
        tone(659.25, 880, 0.068, 0.2, 'sine', 0);
        tone(987.77, 1318.51, 0.086, 0.17, 'sine', 0.032);
        tone(1318.51, 1567.98, 0.095, 0.15, 'sine', 0.064);
        break;
      case 'album':
        tone(880, 1174.66, 0.058, 0.19, 'sine', 0);
        tone(1318.51, 1567.98, 0.082, 0.15, 'sine', 0.028);
        break;
      case 'folder':
        tone(523.25, 659.25, 0.066, 0.19, 'triangle', 0);
        tone(783.99, 987.77, 0.082, 0.17, 'sine', 0.038);
        break;
      case 'settings':
        noiseBurst(0.015, 0.06, 2000, 0, 'bandpass');
        tone(493.88, 587.33, 0.062, 0.19, 'triangle', 0);
        tone(659.25, 783.99, 0.078, 0.17, 'sine', 0.038);
        break;
    }
  },
  play(enabled: boolean, kind: SwitchSfxKind) {
    this[kind](enabled);
  },
};
