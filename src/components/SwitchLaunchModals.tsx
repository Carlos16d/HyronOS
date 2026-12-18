import React from 'react';
import { AVATARS } from '../data/avatarsAndPalette';
import { GameEntry, UserProfile } from '../types/skyzu';

interface UserSelectModalProps {
  game: GameEntry | null;
  profiles: UserProfile[];
  focusedIdx: number;
  onFocusIdx: (idx: number) => void;
  onConfirm: (profile: UserProfile) => void;
  onCancel: () => void;
}

export const UserSelectModal: React.FC<UserSelectModalProps> = ({
  game,
  profiles,
  focusedIdx,
  onFocusIdx,
  onConfirm,
  onCancel,
}) => {
  if (!game) return null;

  return (
    <div
      onClick={onCancel}
      className="ov-anim absolute inset-0 z-40 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sw2-modal-pop w-full max-w-[560px] overflow-hidden rounded-[22px] border border-[var(--divider)] bg-[var(--bg)] text-[var(--text)]"
      >
        {/* Top software summary */}
        <div className="flex items-center gap-4 border-b border-[var(--divider)] bg-[var(--surface)] px-5 py-3.5">
          <div
            className="h-13 w-13 shrink-0 overflow-hidden rounded-[12px]"
            style={{ background: game.bgGradient || '#00a8e8' }}
          >
            {game.coverUrl && (
              <img
                src={game.coverUrl}
                alt={game.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              Escolher Usuário
            </p>
            <p className="truncate text-[17px] font-extrabold">{game.title}</p>
          </div>
        </div>

        {/* Profiles grid */}
        <div className="px-6 py-6">
          <div className="flex flex-wrap items-center justify-center gap-7">
            {profiles.map((prof, idx) => {
              const av = AVATARS[prof.avatarIdx] ?? AVATARS[0];
              const focused = idx === focusedIdx;
              return (
                <button
                  key={prof.id}
                  type="button"
                  onMouseEnter={() => onFocusIdx(idx)}
                  onClick={() => onConfirm(prof)}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className="sw2-stagger sw2-btn-polish group flex flex-col items-center gap-2.5 focus:outline-none cursor-pointer"
                >
                  <div
                    className={`h-22 w-22 sm:h-24 sm:w-24 rounded-full bg-white p-[3px] transition-transform duration-200 ${
                      focused ? 'sw2-ring scale-[1.08]' : 'group-hover:scale-105 opacity-85'
                    }`}
                  >
                    <div
                      className={`h-full w-full overflow-hidden rounded-full ${
                        prof.iconShadow ? 'avatar-shadow' : ''
                      }`}
                      style={{ backgroundColor: prof.bgColor }}
                    >
                      <img src={av.src} alt={prof.name} className="h-full w-full object-cover" />
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3.5 py-1 text-[14.5px] font-extrabold transition-colors ${
                      focused
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text)] opacity-90'
                    }`}
                  >
                    {prof.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--divider)] bg-[var(--surface)]/80 px-5 py-3 text-[13.5px] font-bold text-[var(--muted)]">
          <span>◀ / ▶ Escolher</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onCancel}
              className="sw2-btn-polish flex cursor-pointer items-center gap-1.5 font-bold text-[var(--text)] hover:text-[var(--accent)]"
            >
              <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12.5px] font-black leading-none text-[var(--bg)]">
                B
              </span>
              <span>Voltar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const chosen = profiles[focusedIdx] ?? profiles[0];
                if (chosen) onConfirm(chosen);
              }}
              className="sw2-btn-polish flex cursor-pointer items-center gap-1.5 font-bold text-[var(--text)] hover:text-[var(--accent)]"
            >
              <span className="inline-flex h-[20px] w-[20px] sm:h-[21px] sm:w-[21px] shrink-0 items-center justify-center rounded-full bg-[var(--text)] text-[12.5px] font-black leading-none text-[var(--bg)]">
                A
              </span>
              <span>Iniciar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CloseSoftwareModalProps {
  game: GameEntry | null;
  focusedAction: 'cancel' | 'close';
  onFocusAction: (act: 'cancel' | 'close') => void;
  onConfirmClose: () => void;
  onCancel: () => void;
}

export const CloseSoftwareModal: React.FC<CloseSoftwareModalProps> = ({
  game,
  focusedAction,
  onFocusAction,
  onConfirmClose,
  onCancel,
}) => {
  if (!game) return null;

  return (
    <div
      onClick={onCancel}
      className="ov-anim absolute inset-0 z-40 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sw2-modal-pop w-full max-w-[440px] overflow-hidden rounded-[22px] border border-[var(--divider)] bg-[var(--bg)] text-[var(--text)]"
      >
        <div className="flex items-center gap-4 px-6 pt-5 pb-5">
          <div
            className="h-15 w-15 shrink-0 overflow-hidden rounded-[12px]"
            style={{ background: game.bgGradient || '#00a8e8' }}
          >
            {game.coverUrl && (
              <img
                src={game.coverUrl}
                alt={game.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-[18px] font-extrabold">Fechar software?</h3>
            <p className="mt-1 truncate text-[14.5px] font-bold text-[var(--accent)]">
              {game.title}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-[var(--divider)] bg-[var(--surface)]/80 p-4">
          <button
            type="button"
            onMouseEnter={() => onFocusAction('cancel')}
            onClick={onCancel}
            className={`sw2-btn-polish rounded-[12px] border border-[var(--divider)] bg-[var(--surface)] py-3 text-[15px] font-extrabold text-[var(--text)] cursor-pointer ${
              focusedAction === 'cancel' ? 'sw2-ring-row' : ''
            }`}
          >
            Cancelar
          </button>
          <button
            type="button"
            onMouseEnter={() => onFocusAction('close')}
            onClick={onConfirmClose}
            className={`sw2-btn-polish rounded-[12px] bg-rose-600 py-3 text-[15px] font-extrabold text-white hover:brightness-110 cursor-pointer ${
              focusedAction === 'close' ? 'sw2-ring-row' : ''
            }`}
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

interface SwitchBootSplashProps {
  game: GameEntry;
  profile: UserProfile;
}

export const SwitchBootSplash: React.FC<SwitchBootSplashProps> = ({ game, profile }) => {
  const av = AVATARS[profile.avatarIdx] ?? AVATARS[0];

  return (
    <div className="launch-curtain-anim relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0A0B0F] px-6 text-white">
      {game.coverUrl && (
        <img
          src={game.coverUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/35 to-black/85" />

      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="relative mb-5">
          <div className="h-28 w-28 sm:h-32 sm:w-32 overflow-hidden rounded-[20px] bg-white p-[3px]">
            <div
              className="h-full w-full overflow-hidden rounded-[17px]"
              style={{ background: game.bgGradient || '#00a8e8' }}
            >
              {game.coverUrl && (
                <img
                  src={game.coverUrl}
                  alt={game.title}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          </div>

          <div
            className={`absolute -right-2 -bottom-2 h-10 w-10 overflow-hidden rounded-full border-2 border-white ${
              profile.iconShadow ? 'avatar-shadow' : ''
            }`}
            style={{ backgroundColor: profile.bgColor }}
          >
            <img src={av.src} alt={profile.name} className="h-full w-full object-cover" />
          </div>
        </div>

        <div className="mb-3 flex items-center gap-1.5">
          <svg width="46" height="32" viewBox="0 0 46 32" fill="none">
            <g className="boot-jc-l">
              <path
                d="M11 3C6.58 3 3 6.58 3 11v10c0 4.42 3.58 8 8 8h8V3h-8zm2 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"
                fill="#00C3E3"
              />
            </g>
            <g className="boot-jc-r">
              <path
                d="M25 3v26h10c4.42 0 8-3.58 8-8V11c0-4.42-3.58-8-8-8H25zm8.5 13a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"
                fill="#FF4554"
              />
            </g>
          </svg>
        </div>

        <p className="text-xl font-extrabold tracking-tight">{game.title}</p>
        <p className="mt-1 text-sm font-bold text-white/80">
          {profile.name} • Iniciando...
        </p>

        <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-white/15">
          <div className="boot-progress-bar h-full rounded-full bg-gradient-to-r from-[#00C8FF] via-[#6FA3FF] to-[#FF4554]" />
        </div>
      </div>
    </div>
  );
};
