import React from 'react';
import { Suspect } from '../game/types.ts';

interface SuspectPortraitProps {
  suspect: Suspect;
  eliminated?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const ROBE_COLORS: Record<Suspect['robeColor'], { main: string; trim: string }> = {
  rouge: { main: '#B91C1C', trim: '#FDE047' },
  bleu: { main: '#1D4ED8', trim: '#BAE6FD' },
  vert: { main: '#047857', trim: '#FEF08A' },
  or: { main: '#CA8A04', trim: '#FEF9C3' },
};

export const SuspectPortrait: React.FC<SuspectPortraitProps> = ({
  suspect,
  eliminated = false,
  size = 'md',
}) => {
  const robe = ROBE_COLORS[suspect.robeColor];
  const dim = size === 'sm' ? 'w-14 h-14' : size === 'lg' ? 'w-24 h-24' : 'w-20 h-20';
  const { hat, glasses, mustache, scar, longHair, fan } = suspect.traits;

  return (
    <div className={`relative ${dim} shrink-0 select-none`}>
      <svg
        viewBox="0 0 100 100"
        className={`w-full h-full rounded-lg border-2 ${
          eliminated ? 'border-slate-600 grayscale opacity-45' : 'border-amber-400/80'
        } bg-[#1E253B]`}
      >
        {/* Subtle parchment/halo backdrop */}
        <circle cx="50" cy="48" r="38" fill="#2A3352" />

        {/* Long hair behind shoulders */}
        {longHair ? (
          <path
            d="M27 38 C22 55 21 76 26 92 L74 92 C79 76 78 55 73 38 Z"
            fill="#14161F"
            stroke="#090B10"
            strokeWidth="2.5"
          />
        ) : null}

        {/* Tunic / Robe */}
        <path
          d="M18 98 C20 72 34 66 50 66 C66 66 80 72 82 98 Z"
          fill={robe.main}
          stroke="#090B10"
          strokeWidth="2.5"
        />
        <path
          d="M40 67 L50 82 L60 67"
          fill="none"
          stroke={robe.trim}
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Neck & Head */}
        <rect x="44" y="57" width="12" height="12" fill={suspect.skinTone} stroke="#090B10" strokeWidth="2" />
        <ellipse
          cx="50"
          cy="43"
          rx="18"
          ry="21"
          fill={suspect.skinTone}
          stroke="#090B10"
          strokeWidth="2.5"
        />

        {/* Short hair cap if not longHair */}
        {!longHair && !hat && (
          <path
            d="M32 39 C32 23 68 23 68 39 C62 31 38 31 32 39 Z"
            fill="#14161F"
            stroke="#090B10"
            strokeWidth="2"
          />
        )}

        {/* Hat (distinct Chinese cap / conical hat) */}
        {hat && (
          <g>
            <path
              d="M22 31 L50 13 L78 31 Z"
              fill={robe.trim}
              stroke="#090B10"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect
              x="31"
              y="28"
              width="38"
              height="6"
              rx="2"
              fill={robe.main}
              stroke="#090B10"
              strokeWidth="2"
            />
            <circle cx="50" cy="14" r="3.5" fill="#DC2626" stroke="#090B10" strokeWidth="1.5" />
          </g>
        )}

        {/* Eyes */}
        <circle cx="42" cy="42" r="2.3" fill="#090B10" />
        <circle cx="58" cy="42" r="2.3" fill="#090B10" />
        <path d="M37 37 Q42 35 46 37" stroke="#090B10" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M54 37 Q58 35 63 37" stroke="#090B10" strokeWidth="2" fill="none" strokeLinecap="round" />

        {/* Scar */}
        {scar && (
          <path
            d="M57 46 L64 55 M59 51 L63 49"
            stroke="#DC2626"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}

        {/* Glasses */}
        {glasses && (
          <g stroke="#FDE047" strokeWidth="2" fill="rgba(186,230,253,0.2)">
            <circle cx="42" cy="42" r="6" />
            <circle cx="58" cy="42" r="6" />
            <line x1="48" y1="42" x2="52" y2="42" />
          </g>
        )}

        {/* Mouth & Mustache */}
        <path d="M45 55 Q50 57 55 55" stroke="#7C2D12" strokeWidth="2" fill="none" strokeLinecap="round" />
        {mustache && (
          <path
            d="M50 50 C44 48 37 51 34 57 C39 54 45 53 50 52 C55 53 61 54 66 57 C63 51 56 48 50 50 Z"
            fill="#14161F"
            stroke="#090B10"
            strokeWidth="1.2"
          />
        )}

        {/* Folding Fan */}
        {fan && (
          <g transform="translate(69, 69) rotate(-18)">
            <path
              d="M0 18 L-12 -2 A16 16 0 0 1 12 -2 Z"
              fill="#FEF3C7"
              stroke="#090B10"
              strokeWidth="2"
            />
            <line x1="0" y1="18" x2="-5" y2="-1" stroke="#D93829" strokeWidth="1.3" />
            <line x1="0" y1="18" x2="0" y2="-2" stroke="#D93829" strokeWidth="1.3" />
            <line x1="0" y1="18" x2="5" y2="-1" stroke="#D93829" strokeWidth="1.3" />
          </g>
        )}
      </svg>

      {eliminated && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[90%] h-1 bg-red-500/90 rotate-45 rounded-full shadow" />
          <div className="w-[90%] h-1 bg-red-500/90 -rotate-45 rounded-full shadow absolute" />
        </div>
      )}
    </div>
  );
};
