import React from 'react';
import { SwitchTheme, WallpaperPreset } from '../types/skyzu';

interface SwitchWallpaperLayerProps {
  theme: SwitchTheme;
  preset: WallpaperPreset;
  customUrl: string | null;
  dynamic: boolean;
}

export const SwitchWallpaperLayer: React.FC<SwitchWallpaperLayerProps> = ({
  theme,
  preset,
  customUrl,
  dynamic,
}) => {
  const isLight = theme === 'white';
  const dynCls = dynamic ? 'sw2-wallpaper-dynamic' : '';

  if (preset === 'none' && !dynamic) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {preset === 'custom' && customUrl ? (
        <>
          <img
            src={customUrl}
            alt=""
            className={`h-full w-full object-cover ${dynCls}`}
          />
          <div
            className={`absolute inset-0 ${
              isLight ? 'bg-[#EBEBED]/48' : 'bg-black/45'
            }`}
          />
        </>
      ) : preset === 'waves' ? (
        <div
          className={`absolute -inset-8 ${dynCls}`}
          style={{
            background: isLight
              ? 'radial-gradient(circle at 18% 22%, rgba(0, 195, 227, 0.28), transparent 48%), radial-gradient(circle at 84% 78%, rgba(255, 69, 84, 0.22), transparent 50%), linear-gradient(135deg, #E2F4FF 0%, #EBEBED 52%, #FFE8EC 100%)'
              : 'radial-gradient(circle at 18% 22%, rgba(0, 195, 227, 0.34), transparent 48%), radial-gradient(circle at 84% 78%, rgba(255, 69, 84, 0.28), transparent 50%), linear-gradient(135deg, #0D2030 0%, #141822 55%, #2B131C 100%)',
          }}
        />
      ) : preset === 'aurora' ? (
        <div
          className={`absolute -inset-8 ${dynCls}`}
          style={{
            background: isLight
              ? 'radial-gradient(ellipse at 25% 18%, rgba(56, 189, 248, 0.34), transparent 52%), radial-gradient(ellipse at 75% 32%, rgba(168, 85, 247, 0.24), transparent 50%), radial-gradient(ellipse at 55% 88%, rgba(16, 185, 129, 0.24), transparent 52%)'
              : 'radial-gradient(ellipse at 25% 18%, rgba(56, 189, 248, 0.32), transparent 52%), radial-gradient(ellipse at 75% 32%, rgba(168, 85, 247, 0.28), transparent 50%), radial-gradient(ellipse at 55% 88%, rgba(16, 185, 129, 0.24), transparent 52%)',
          }}
        />
      ) : preset === 'neon' ? (
        <div
          className={`absolute -inset-8 ${dynCls}`}
          style={{
            background: isLight
              ? 'radial-gradient(circle at 15% 80%, rgba(0, 108, 224, 0.26), transparent 46%), radial-gradient(circle at 85% 18%, rgba(236, 72, 153, 0.24), transparent 46%), linear-gradient(120deg, #EBF5FF 0%, #F5EBFF 100%)'
              : 'radial-gradient(circle at 15% 80%, rgba(0, 200, 255, 0.32), transparent 46%), radial-gradient(circle at 85% 18%, rgba(236, 72, 153, 0.28), transparent 46%), linear-gradient(120deg, #071324 0%, #190B24 100%)',
          }}
        />
      ) : preset === 'grid' ? (
        <div
          className={`absolute -inset-8 ${dynCls}`}
          style={{
            backgroundImage: isLight
              ? 'linear-gradient(to right, rgba(0, 108, 224, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 108, 224, 0.08) 1px, transparent 1px)'
              : 'linear-gradient(to right, rgba(82, 202, 255, 0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(82, 202, 255, 0.09) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
      ) : null}

      {/* Extra floating ambient Switch 2 light ribbons when Fundo Dinâmico is enabled */}
      {dynamic && (
        <>
          <div
            className="sw2-wallpaper-orb absolute -top-14 -left-10 h-56 w-56 rounded-full blur-3xl"
            style={{
              background: isLight
                ? 'rgba(0, 180, 235, 0.22)'
                : 'rgba(0, 200, 255, 0.20)',
            }}
          />
          <div
            className="sw2-wallpaper-orb absolute -right-12 -bottom-14 h-60 w-60 rounded-full blur-3xl"
            style={{
              animationDelay: '-4.5s',
              background: isLight
                ? 'rgba(255, 90, 120, 0.18)'
                : 'rgba(214, 133, 255, 0.18)',
            }}
          />
        </>
      )}
    </div>
  );
};
