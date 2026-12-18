import React, { useEffect, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { AVATARS } from '../data/avatarsAndPalette';
import { UserProfile } from '../types/skyzu';

interface SwitchTopBarProps {
  profile: UserProfile;
  focused: boolean;
  isFullscreen: boolean;
  isLandscapeRotated: boolean;
  onFocusProfile: () => void;
  onOpenProfileModal: () => void;
  onEnterFullscreen: () => void;
  onExitLandscapeRotate: () => void;
}

export const SwitchTopBar: React.FC<SwitchTopBarProps> = ({
  profile,
  focused,
  isFullscreen,
  isLandscapeRotated,
  onFocusProfile,
  onOpenProfileModal,
  onEnterFullscreen,
  onExitLandscapeRotate,
}) => {
  const [timeStr, setTimeStr] = useState(() =>
    new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  );
  const [batteryPct, setBatteryPct] = useState<number>(100);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeStr(
        new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      );
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{ level: number }>;
    };
    if (nav.getBattery) {
      nav
        .getBattery()
        .then((bat) => {
          if (!mounted) return;
          setBatteryPct(Math.round(bat.level * 100));
        })
        .catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, []);

  const avatar = AVATARS[profile.avatarIdx] ?? AVATARS[0];
  const inFullscreen = isFullscreen || isLandscapeRotated;
  const clampedPct = Math.max(8, Math.min(100, batteryPct));
  const batFillColor =
    batteryPct <= 18 ? '#FF3B30' : batteryPct <= 35 ? '#FF9F0A' : '#28CD41';

  return (
    <header className="relative z-10 flex items-center justify-between gap-2 px-3 pt-2 pb-0.5 sm:px-7 sm:pt-3 min-h-[50px] shrink-0">
      {/* Left: Switch 2 User Profile Ring */}
      <button
        type="button"
        onClick={onOpenProfileModal}
        onMouseEnter={onFocusProfile}
        className="group relative flex min-w-0 items-center gap-2 sm:gap-3 text-left focus:outline-none cursor-pointer transition-transform duration-150 active:scale-95"
        title={`Perfil de ${profile.name}`}
      >
        <div
          className={`h-10 w-10 sm:h-12 sm:w-12 shrink-0 rounded-full bg-white p-[2.5px] transition-transform duration-200 ease-[cubic-bezier(.34,1.56,.64,1)] ${
            focused ? 'sw2-ring scale-[1.08]' : 'group-hover:scale-105'
          }`}
        >
          <div
            className={`h-full w-full overflow-hidden rounded-full flex items-center justify-center ${
              profile.iconShadow ? 'avatar-shadow' : ''
            }`}
            style={{ backgroundColor: profile.bgColor }}
          >
            <img
              src={avatar.src}
              alt={profile.name}
              className="h-full w-full object-cover transition-transform duration-200"
            />
          </div>
        </div>
        <span
          className={`hidden sm:inline truncate text-[14px] sm:text-[15.5px] font-extrabold text-[var(--accent)] transition-opacity duration-150 ${
            focused ? 'opacity-100' : 'opacity-0 group-hover:opacity-95'
          }`}
        >
          Perfil de {profile.name}
        </span>
      </button>

      {/* Right: Auto-hiding Fullscreen trigger + Clock, Thick iOS Wi-Fi, Clean Borderless iOS Battery */}
      <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
        {!inFullscreen && (
          <button
            type="button"
            onClick={onEnterFullscreen}
            title="Entrar em Tela Cheia (Paisagem)"
            aria-label="Tela Cheia"
            className="flex h-8 sm:h-9 items-center gap-1.5 rounded-full border border-[var(--divider)] bg-[var(--surface)] px-2.5 sm:px-3.5 text-[12.5px] sm:text-[13.5px] font-extrabold text-[var(--text)] transition-all duration-150 ease-[cubic-bezier(.34,1.56,.64,1)] hover:scale-105 hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-95 cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span className="hidden sm:inline">Tela Cheia</span>
          </button>
        )}

        <div
          onClick={isLandscapeRotated && !isFullscreen ? onExitLandscapeRotate : undefined}
          title={
            isLandscapeRotated && !isFullscreen
              ? 'Toque aqui para sair do modo paisagem'
              : undefined
          }
          className={`flex items-center gap-2.5 sm:gap-3 text-[15px] sm:text-[16px] font-extrabold text-[var(--text)] tabular-nums ${
            isLandscapeRotated && !isFullscreen ? 'cursor-pointer' : ''
          }`}
        >
          <span>{timeStr}</span>

          {/* Bold Chunky iOS-style Wi-Fi icon */}
          <svg
            width="20"
            height="15"
            viewBox="0 0 24 19"
            fill="none"
            className="shrink-0 text-[var(--text)]"
            aria-label="Wi-Fi conectado"
          >
            <path
              d="M2.1 6.4C7.7 1.3 16.3 1.3 21.9 6.4"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M5.7 10.3C9.3 6.8 14.7 6.8 18.3 10.3"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M9.1 14.1C10.8 12.6 13.2 12.6 14.9 14.1L12 17.5L9.1 14.1Z"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>

          {/* Refined Compact Borderless iOS-style Battery with percentage inside */}
          <div className="flex items-center gap-[1.5px]" aria-label={`Bateria ${batteryPct}%`}>
            <div className="relative h-[14px] w-[25px] sm:h-[15px] sm:w-[27px] overflow-hidden rounded-[4.5px] bg-black/25 ring-1 ring-black/10">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${clampedPct}%`,
                  backgroundColor: batFillColor,
                }}
              />
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[9.5px] sm:text-[10px] font-black leading-none tracking-tight text-white drop-shadow-[0_0.5px_1px_rgba(0,0,0,0.55)]">
                {batteryPct}
              </span>
            </div>
            <div className="h-[5.5px] w-[2px] rounded-r-[1.5px] bg-[var(--text)]/45" />
          </div>
        </div>
      </div>
    </header>
  );
};
