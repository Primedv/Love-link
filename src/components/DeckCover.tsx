import { useState } from 'react';
import { CalendarHeart, HeartHandshake, Sparkles } from 'lucide-react';
import type { ContentPack } from '../shared/types.ts';

interface DeckCoverProps {
  pack: ContentPack;
  className?: string;
}

export function DeckCover({ pack, className = 'aspect-[16/10]' }: DeckCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (pack.coverImage && !imgFailed) {
    return (
      <div
        className={`relative w-full overflow-hidden ${className}`}
        style={{ backgroundColor: 'var(--media-bg)' }}
      >
        <img
          src={pack.coverImage}
          alt={`${pack.title} deck`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'linear-gradient(to top, var(--media-scrim), transparent 65%)',
          }}
        />
      </div>
    );
  }

  const iconMap = {
    'memory-lane': Sparkles,
    'date-night-roulette': CalendarHeart,
    'love-language-quiz': HeartHandshake,
  } as Record<string, React.FC<{ className?: string; strokeWidth?: number }>>;
  const Icon = iconMap[pack.game] ?? Sparkles;

  const glowColor =
    pack.game === 'memory-lane'
      ? 'var(--accent-soft)'
      : pack.game === 'date-night-roulette'
        ? 'var(--primary-soft)'
        : 'var(--glow-soft)';

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center overflow-hidden p-5 ${className}`}
      style={{
        background: `radial-gradient(circle at 28% 22%, ${glowColor}, transparent 60%), var(--surface-2)`,
      }}
    >
      <div
        className="flex h-full w-full max-w-[230px] flex-col items-center justify-center gap-2.5 rounded-xl border px-4 py-5 text-center"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <Icon className="h-6 w-6" strokeWidth={1.5} />
        <span className="font-display text-xl leading-tight" style={{ color: 'var(--text)' }}>
          {pack.title}
        </span>
      </div>
    </div>
  );
}
