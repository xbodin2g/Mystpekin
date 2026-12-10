import React, { useState } from 'react';
import { WITNESSES } from '../game/constants.ts';
import { Mystery } from '../game/types.ts';

interface MysteryIllustrationProps {
  mystery: Mystery;
  className?: string;
}

const PALETTE_THEMES = {
  twilight: { bg: '#161D35', glow: '#D97706', hill: '#232B47', accent: '#F59E0B' },
  crimson: { bg: '#2B1218', glow: '#DC2626', hill: '#3D1922', accent: '#FDE047' },
  jade: { bg: '#0E2421', glow: '#10B981', hill: '#143832', accent: '#A7F3D0' },
  gold: { bg: '#261D10', glow: '#EAB308', hill: '#3B2D18', accent: '#FEF08A' },
};

export const MysteryIllustration: React.FC<MysteryIllustrationProps> = ({
  mystery,
  className = 'h-44 w-full',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (mystery.imagePath && !imgFailed) {
    return (
      <div className={`relative overflow-hidden rounded-xl border-2 border-amber-400/40 bg-[#291410] ${className}`}>
        <img
          src={mystery.imagePath}
          alt={mystery.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/70 to-transparent pointer-events-none" />
      </div>
    );
  }

  const spec = mystery.illustrationSpec ?? {
    palette: 'twilight',
    landmark: 'palais_jade',
    motif: 'lantern',
    caption: mystery.title,
  };
  const pal = PALETTE_THEMES[spec.palette];
  const landmarkInfo = WITNESSES[spec.landmark];

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-amber-400/30 ${className}`}
      style={{ backgroundColor: pal.bg }}
    >
      <svg viewBox="0 0 400 220" className="w-full h-full">
        {/* Moon & Dusk Sky Glow */}
        <circle cx="315" cy="54" r="28" fill="#FEF3C7" opacity="0.92" />
        <circle cx="315" cy="54" r="46" fill={pal.glow} opacity="0.18" />

        {/* Twinkling twilight stars */}
        {[
          [48, 34],
          [110, 24],
          [190, 42],
          [255, 22],
          [365, 32],
        ].map(([sx, sy], i) => (
          <circle key={i} cx={sx} cy={sy} r="2" fill="#FDE68A" opacity="0.7" />
        ))}

        {/* Peking rooftops silhouette */}
        <path
          d="M0 175 L45 145 L88 152 L135 120 L180 148 L245 136 L305 112 L355 144 L400 132 L400 220 L0 220 Z"
          fill={pal.hill}
          stroke="#0A0D16"
          strokeWidth="2.5"
        />

        {/* Hero Chinese Pagoda Roof */}
        <g transform="translate(135, 76)">
          <path
            d="M0 52 Q65 36 130 52 L112 28 Q65 20 18 28 Z"
            fill={landmarkInfo.roofColor}
            stroke="#0A0D16"
            strokeWidth="3"
          />
          <path
            d="M22 28 Q65 16 108 28 L92 10 Q65 4 38 10 Z"
            fill={landmarkInfo.roofColor}
            stroke="#0A0D16"
            strokeWidth="3"
          />
          <rect
            x="24"
            y="52"
            width="82"
            height="58"
            fill="#F5ECD7"
            stroke="#0A0D16"
            strokeWidth="2.5"
          />
          <rect x="46" y="66" width="38" height="44" fill={pal.glow} opacity="0.85" />
        </g>

        {/* Swaying Hanging Lanterns */}
        <g className="animate-lantern-sway" style={{ transformOrigin: '65px 0px' }}>
          <line x1="65" y1="0" x2="65" y2="56" stroke="#FACC15" strokeWidth="2" />
          <ellipse cx="65" cy="70" rx="14" ry="18" fill="#DC2626" stroke="#0A0D16" strokeWidth="2.5" />
          <rect x="59" y="50" width="12" height="5" fill="#FACC15" />
        </g>
        <g className="animate-lantern-sway" style={{ transformOrigin: '335px 0px' }}>
          <line x1="335" y1="0" x2="335" y2="74" stroke="#FACC15" strokeWidth="2" />
          <ellipse cx="335" cy="88" rx="12" ry="16" fill="#DC2626" stroke="#0A0D16" strokeWidth="2.5" />
          <rect x="330" y="70" width="10" height="4" fill="#FACC15" />
        </g>

        {/* Silhouette Thief / Detective Motif */}
        <g transform="translate(26, 152)">
          <circle cx="24" cy="18" r="9" fill="#0A0D16" />
          <polygon points="8,14 24,4 40,14" fill="#EAB308" stroke="#0A0D16" strokeWidth="2" />
          <path d="M14 28 L34 28 L38 56 L10 56 Z" fill="#0A0D16" />
        </g>
      </svg>

      <div className="absolute inset-x-0 bottom-0 px-3 py-1.5 bg-gradient-to-t from-black/85 to-transparent">
        <div className="text-[11px] text-amber-200/90 truncate">{spec.caption}</div>
      </div>
    </div>
  );
};
