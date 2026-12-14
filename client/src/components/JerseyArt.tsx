import { useId } from 'react';

type Props = {
  primary: string;
  secondary: string;
  name?: string | null;
  number?: string | null;
  className?: string;
};

/** A drawn shirt in the club's colours, used when a jersey has no photo yet. */
export function JerseyArt({ primary, secondary, name, number, className }: Props) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label="Jersey illustration">
      <defs>
        <linearGradient id={`shade-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        <filter id={`drop-${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#000" floodOpacity="0.45" />
        </filter>
      </defs>
      <g filter={`url(#drop-${id})`}>
        <path
          d="M84 30 L58 38 L18 70 L38 108 L62 96 L62 214 Q120 224 178 214 L178 96 L202 108 L222 70 L182 38 L156 30 Q148 50 120 50 Q92 50 84 30 Z"
          fill={primary}
        />
        {/* Sleeve cuffs */}
        <path d="M18 70 L38 108 L48 103 L28 65 Z" fill={secondary} />
        <path d="M222 70 L202 108 L192 103 L212 65 Z" fill={secondary} />
        {/* Collar */}
        <path
          d="M84 30 Q92 50 120 50 Q148 50 156 30 L148 28 Q142 42 120 42 Q98 42 92 28 Z"
          fill={secondary}
        />
        <path
          d="M84 30 L58 38 L18 70 L38 108 L62 96 L62 214 Q120 224 178 214 L178 96 L202 108 L222 70 L182 38 L156 30 Q148 50 120 50 Q92 50 84 30 Z"
          fill={`url(#shade-${id})`}
        />
      </g>
      {name && (
        <text
          x="120"
          y="88"
          textAnchor="middle"
          fill={secondary}
          style={{ font: '700 15px var(--font-display)', letterSpacing: '2px' }}
        >
          {name.toUpperCase().slice(0, 14)}
        </text>
      )}
      {number && (
        <text
          x="120"
          y={name ? 170 : 160}
          textAnchor="middle"
          fill={secondary}
          style={{ font: '700 72px var(--font-display)' }}
        >
          {number}
        </text>
      )}
    </svg>
  );
}
