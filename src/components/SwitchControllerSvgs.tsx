import React from 'react';
import { ControllerModeName } from '../data/avatarsAndPalette';

export const Switch2HandheldSvg: React.FC = () => (
  <svg width="172" height="72" viewBox="0 0 184 76" fill="none" aria-hidden="true">
    {/* Left Joy-Con 2 */}
    <path
      d="M34 8H20C12.8 8 8 12.8 8 20v36c0 7.2 4.8 12 12 12h14V8z"
      fill="#262933"
    />
    <rect x="32.5" y="12" width="3" height="52" rx="1.5" fill="#1CC8FF" />
    <circle cx="20.5" cy="24.5" r="5.5" fill="#14161D" />
    <circle cx="20.5" cy="24.5" r="4.2" stroke="#1CC8FF" strokeOpacity="0.6" strokeWidth="1.3" />
    <circle cx="20.5" cy="40" r="1.9" fill="#9CA3AF" />
    <circle cx="15.8" cy="44.2" r="1.9" fill="#9CA3AF" />
    <circle cx="25.2" cy="44.2" r="1.9" fill="#9CA3AF" />
    <circle cx="20.5" cy="48.5" r="1.9" fill="#9CA3AF" />

    {/* Center Display Body */}
    <rect x="37" y="7" width="110" height="62" rx="5.5" fill="#171920" />
    <rect x="42" y="11.5" width="100" height="53" rx="3" fill="#292D38" />
    <rect x="46" y="15" width="30" height="3.5" rx="1.75" fill="#28DBFF" fillOpacity="0.55" />

    {/* Right Joy-Con 2 */}
    <path
      d="M150 8h14c7.2 0 12 4.8 12 12v36c0 7.2-4.8 12-12 12h-14V8z"
      fill="#262933"
    />
    <rect x="148.5" y="12" width="3" height="52" rx="1.5" fill="#FF5A5F" />
    <circle cx="163.5" cy="43" r="5.5" fill="#14161D" />
    <circle cx="163.5" cy="43" r="4.2" stroke="#FF5A5F" strokeOpacity="0.6" strokeWidth="1.3" />
    <circle cx="163.5" cy="20.5" r="1.9" fill="#9CA3AF" />
    <circle cx="158.8" cy="24.8" r="1.9" fill="#9CA3AF" />
    <circle cx="168.2" cy="24.8" r="1.9" fill="#9CA3AF" />
    <circle cx="163.5" cy="29" r="1.9" fill="#9CA3AF" />
  </svg>
);

export const ControllerMiniSvg: React.FC<{ mode: ControllerModeName }> = ({ mode }) => {
  if (mode === 'Joy-Con 2 (E)') {
    return (
      <svg width="15" height="21" viewBox="0 0 28 54" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="22" height="48" rx="9" fill="#23252B" />
        <rect x="22" y="8" width="2.5" height="38" rx="1.2" fill="#1CC8FF" />
        <circle cx="13.5" cy="18" r="4.2" fill="#141519" stroke="#1CC8FF" strokeWidth="1.4" />
      </svg>
    );
  }
  if (mode === 'Joy-Con 2 (D)') {
    return (
      <svg width="15" height="21" viewBox="0 0 28 54" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="22" height="48" rx="9" fill="#23252B" />
        <rect x="3.5" y="8" width="2.5" height="38" rx="1.2" fill="#FF5A5F" />
        <circle cx="14.5" cy="34" r="4.2" fill="#141519" stroke="#FF5A5F" strokeWidth="1.4" />
      </svg>
    );
  }
  return (
    <svg width="26" height="19" viewBox="0 0 64 48" fill="none" aria-hidden="true">
      <path
        d="M14 10h36c6 0 10 8 10 18 0 8-4 12-9 12-4 0-6-4-9-8H22c-3 4-5 8-9 8-5 0-9-4-9-12 0-10 4-18 10-18z"
        fill="#23252B"
      />
      <circle cx="20" cy="20" r="3.5" fill="#141519" stroke="#1CC8FF" strokeWidth="1.4" />
      <circle cx="44" cy="20" r="3.5" fill="#141519" stroke="#FF5A5F" strokeWidth="1.4" />
    </svg>
  );
};

export const ControllerLargeSvg: React.FC<{
  mode: ControllerModeName;
  highlightedBtn?: string | null;
}> = ({ mode, highlightedBtn }) => {
  const hi = (names: string[]) => (highlightedBtn && names.includes(highlightedBtn) ? '#28DBFF' : null);

  if (mode === 'Joy-Con 2 (E)') {
    return (
      <svg width="64" height="96" viewBox="0 0 56 88" fill="none" aria-hidden="true">
        {/* Top L/ZL shoulder */}
        <path
          d="M13 8c0-3 4-5 12-5h11c2 0 4 1.5 4 4v3H13V8z"
          fill={hi(['ZL', 'L']) ?? '#4B5563'}
        />
        {/* Body */}
        <rect x="8" y="9" width="34" height="72" rx="14" fill="#232732" stroke="#3B4252" strokeWidth="1.4" />
        {/* Cyan Magnetic Rail + SL/SR */}
        <rect x="39" y="16" width="4" height="58" rx="2" fill="#1CC8FF" />
        <rect
          x="42"
          y="24"
          width="3.5"
          height="13"
          rx="1.5"
          fill={hi(['SL (E)']) ?? '#6EE7FF'}
        />
        <rect
          x="42"
          y="48"
          width="3.5"
          height="13"
          rx="1.5"
          fill={hi(['SR (E)']) ?? '#6EE7FF'}
        />
        {/* Minus */}
        <rect x="29" y="16" width="6.5" height="2.4" rx="1.2" fill={hi(['-']) ?? '#9CA3AF'} />
        {/* Left Stick (L3) */}
        <circle
          cx="23"
          cy="30"
          r="7.2"
          fill="#14161D"
          stroke={hi(['L3']) ?? '#1CC8FF'}
          strokeWidth={hi(['L3']) ? '2.4' : '1.6'}
        />
        {/* D-Pad */}
        <circle cx="23" cy="46.5" r="2.6" fill={hi(['▲']) ?? '#D1D5DB'} />
        <circle cx="16.5" cy="52.5" r="2.6" fill={hi(['◀']) ?? '#D1D5DB'} />
        <circle cx="29.5" cy="52.5" r="2.6" fill={hi(['▶']) ?? '#D1D5DB'} />
        <circle cx="23" cy="58.5" r="2.6" fill={hi(['▼']) ?? '#D1D5DB'} />
        {/* Capture Square */}
        <rect x="26.5" y="65.5" width="7" height="7" rx="1.5" fill={hi(['Captura']) ?? '#9CA3AF'} />
        {/* GL back grip indicator */}
        <rect x="5.5" y="42" width="3" height="14" rx="1.5" fill={hi(['GL']) ?? '#4B5563'} />
      </svg>
    );
  }

  if (mode === 'Joy-Con 2 (D)') {
    return (
      <svg width="64" height="96" viewBox="0 0 56 88" fill="none" aria-hidden="true">
        {/* Top R/ZR shoulder */}
        <path
          d="M16 7c0-2.5 2-4 4-4h11c8 0 12 2 12 5v2H16V7z"
          fill={hi(['ZR', 'R']) ?? '#4B5563'}
        />
        {/* Body */}
        <rect x="14" y="9" width="34" height="72" rx="14" fill="#232732" stroke="#3B4252" strokeWidth="1.4" />
        {/* Coral Magnetic Rail + SL/SR */}
        <rect x="13" y="16" width="4" height="58" rx="2" fill="#FF5A5F" />
        <rect
          x="10.5"
          y="24"
          width="3.5"
          height="13"
          rx="1.5"
          fill={hi(['SL (D)']) ?? '#FF9B9E'}
        />
        <rect
          x="10.5"
          y="48"
          width="3.5"
          height="13"
          rx="1.5"
          fill={hi(['SR (D)']) ?? '#FF9B9E'}
        />
        {/* Plus */}
        <path d="M22.5 15v5M20 17.5h5" stroke={hi(['+']) ?? '#D1D5DB'} strokeWidth="2.2" strokeLinecap="round" />
        {/* Face Buttons ABXY */}
        <circle cx="32" cy="24" r="2.7" fill={hi(['X']) ?? '#E5E7EB'} />
        <circle cx="25.5" cy="30" r="2.7" fill={hi(['Y']) ?? '#E5E7EB'} />
        <circle cx="38.5" cy="30" r="2.7" fill={hi(['A']) ?? '#E5E7EB'} />
        <circle cx="32" cy="36" r="2.7" fill={hi(['B']) ?? '#E5E7EB'} />
        {/* Right Stick (R3) */}
        <circle
          cx="32"
          cy="52"
          r="7.2"
          fill="#14161D"
          stroke={hi(['R3']) ?? '#FF5A5F'}
          strokeWidth={hi(['R3']) ? '2.4' : '1.6'}
        />
        {/* HOME & C */}
        <circle cx="25" cy="66" r="3.4" fill={hi(['HOME']) ?? '#9CA3AF'} />
        <rect x="22" y="72.5" width="6.5" height="4.5" rx="1.5" fill={hi(['C']) ?? '#38BDF8'} />
        {/* GR back grip indicator */}
        <rect x="47.5" y="42" width="3" height="14" rx="1.5" fill={hi(['GR']) ?? '#4B5563'} />
      </svg>
    );
  }

  return (
    <svg width="118" height="84" viewBox="0 0 112 80" fill="none" aria-hidden="true">
      {/* Shoulders L / ZL & R / ZR */}
      <path d="M18 12c2-4 8-6 18-6h4v7H16l2-1z" fill={hi(['ZL', 'L']) ?? '#4B5563'} />
      <path d="M94 12c-2-4-8-6-18-6h-4v7h24l-2-1z" fill={hi(['ZR', 'R']) ?? '#4B5563'} />
      {/* Ergonomic Switch 2 Pro Controller 2 Body */}
      <path
        d="M22 13h68c9 0 16 12 16 28 0 14-6 23-14 23-7 0-11-7-16-14H36c-5 7-9 14-16 14-8 0-14-9-14-23 0-16 7-28 16-28z"
        fill="#232732"
        stroke="#3B4252"
        strokeWidth="1.5"
      />
      {/* Top center Matte Bar */}
      <rect x="38" y="13" width="36" height="13" rx="4" fill="#181B22" />
      <rect x="41" y="18" width="6" height="2.2" rx="1.1" fill={hi(['-']) ?? '#9CA3AF'} />
      <path d="M68 16v5M65.5 18.5h5" stroke={hi(['+']) ?? '#D1D5DB'} strokeWidth="2" strokeLinecap="round" />
      {/* Captura / C / HOME */}
      <rect x="44" y="30" width="5.5" height="5.5" rx="1.2" fill={hi(['Captura']) ?? '#9CA3AF'} />
      <circle cx="56" cy="32.8" r="3" fill={hi(['HOME']) ?? '#9CA3AF'} />
      <rect x="63" y="30" width="6" height="5.5" rx="1.5" fill={hi(['C']) ?? '#38BDF8'} />

      {/* Left Stick (L3) & Cyan Halo */}
      <circle
        cx="28"
        cy="27"
        r="7.4"
        fill="#14161D"
        stroke={hi(['L3']) ?? '#1CC8FF'}
        strokeWidth={hi(['L3']) ? '2.5' : '1.8'}
      />
      {/* Cross D-Pad */}
      <path
        d="M39 36h4v5h5v4h-5v5h-4v-5h-5v-4h5v-5z"
        fill={hi(['▲', '▼', '◀', '▶']) ?? '#9CA3AF'}
      />

      {/* Right Face Buttons (ABXY) */}
      <circle cx="84" cy="21" r="2.9" fill={hi(['X']) ?? '#E5E7EB'} />
      <circle cx="77" cy="27" r="2.9" fill={hi(['Y']) ?? '#E5E7EB'} />
      <circle cx="91" cy="27" r="2.9" fill={hi(['A']) ?? '#E5E7EB'} />
      <circle cx="84" cy="33" r="2.9" fill={hi(['B']) ?? '#E5E7EB'} />

      {/* Right Stick (R3) & Coral Halo */}
      <circle
        cx="69"
        cy="42"
        r="7.4"
        fill="#14161D"
        stroke={hi(['R3']) ?? '#FF5A5F'}
        strokeWidth={hi(['R3']) ? '2.5' : '1.8'}
      />

      {/* Pro 2 Back Grip Paddles GL / GR */}
      <rect x="20" y="55" width="9" height="4" rx="2" fill={hi(['GL']) ?? '#6B7280'} />
      <rect x="83" y="55" width="9" height="4" rx="2" fill={hi(['GR']) ?? '#6B7280'} />
    </svg>
  );
};
