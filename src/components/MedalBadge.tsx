import type { MedalTier } from '../game/types';

interface MedalBadgeProps {
  tier: MedalTier;
}

const MEDAL_STYLES: Record<
  Exclude<MedalTier, 'NONE'>,
  { label: string; outer: string; inner: string; rim: string; ribbon: string }
> = {
  BRONZE: {
    label: 'Bronze Medal',
    outer: '#D97706',
    inner: '#F59E0B',
    rim: '#92400E',
    ribbon: '#DC2626',
  },
  SILVER: {
    label: 'Silver Medal',
    outer: '#CBD5E1',
    inner: '#F1F5F9',
    rim: '#64748B',
    ribbon: '#2563EB',
  },
  GOLD: {
    label: 'Gold Medal',
    outer: '#FACC15',
    inner: '#FEF08A',
    rim: '#B45309',
    ribbon: '#DC2626',
  },
  PLATINUM: {
    label: 'Platinum Medal',
    outer: '#A5F3FC',
    inner: '#ECFEFF',
    rim: '#0891B2',
    ribbon: '#7C3AED',
  },
};

export function MedalBadge({ tier }: MedalBadgeProps) {
  if (tier === 'NONE') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-slate-600 bg-slate-800/60 text-xs font-semibold text-slate-400"
          aria-label="No medal earned"
        >
          10+
        </div>
        <span className="text-xs font-medium text-slate-400">No Medal</span>
      </div>
    );
  }

  const style = MEDAL_STYLES[tier];

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg
        viewBox="0 0 64 64"
        className="h-16 w-16 drop-shadow-md"
        role="img"
        aria-label={style.label}
      >
        {/* Ribbon */}
        <path d="M22 4 L30 22 L20 22 L14 4 Z" fill={style.ribbon} />
        <path d="M42 4 L34 22 L44 22 L50 4 Z" fill={style.ribbon} />
        {/* Coin outer */}
        <circle cx="32" cy="38" r="21" fill={style.outer} stroke={style.rim} strokeWidth="2.5" />
        {/* Coin inner */}
        <circle cx="32" cy="38" r="15" fill={style.inner} stroke={style.rim} strokeWidth="1.5" />
        {/* Star emblem */}
        <path
          d="M32 27 L34.9 33.4 L41.9 34.2 L36.7 39 L38.1 45.9 L32 42.4 L25.9 45.9 L27.3 39 L22.1 34.2 L29.1 33.4 Z"
          fill={style.rim}
        />
      </svg>
      <span className="text-xs font-semibold text-slate-200">{style.label}</span>
    </div>
  );
}
