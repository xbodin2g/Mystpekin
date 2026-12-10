import React, { useState } from 'react';
import { WITNESSES } from '../game/constants.ts';
import { Mystery } from '../game/types.ts';

interface MysteryIllustrationProps {
  mystery: Mystery;
  className?: string;
}

const PALETTE_THEMES = {
  twilight: { skyTop: '#1A2342', skyBot: '#D97706', hill: '#2D1D2F', road: '#F3D8A0', accent: '#F59E0B' },
  crimson: { skyTop: '#2E1118', skyBot: '#DC2626', hill: '#451A1C', road: '#F6DFB0', accent: '#FDE047' },
  jade: { skyTop: '#0E2926', skyBot: '#10B981', hill: '#174038', road: '#EFE3BE', accent: '#A7F3D0' },
  gold: { skyTop: '#331E0E', skyBot: '#F59E0B', hill: '#4A2B13', road: '#FFF0C2', accent: '#FEF08A' },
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
  const isBellScene = mystery.id === 'm11_cloche' || mystery.title.toLowerCase().includes('cloche');
  const isGoldenLanternScene =
    mystery.id === 'm12_lanterne_or' || mystery.title.toLowerCase().includes('lanterne');

  return (
    <div
      className={`relative overflow-hidden rounded-xl border-2 border-amber-400/45 ${className}`}
      style={{ backgroundColor: pal.skyTop }}
    >
      <svg viewBox="0 0 400 300" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`sky_${mystery.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.skyTop} />
            <stop offset="68%" stopColor={pal.skyBot} stopOpacity="0.65" />
            <stop offset="100%" stopColor="#291410" />
          </linearGradient>
          <radialGradient id={`glow_${mystery.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Franco-Belge twilight gouache sky */}
        <rect width="400" height="300" fill={`url(#sky_${mystery.id})`} />

        {/* Full Moon & halo */}
        <circle cx="318" cy="64" r="56" fill={`url(#glow_${mystery.id})`} />
        <circle cx="318" cy="64" r="28" fill="#FFF7D6" stroke="#0F172A" strokeWidth="2.5" />

        {/* Stars */}
        {[
          [42, 34],
          [98, 52],
          [165, 26],
          [238, 44],
          [368, 36],
        ].map(([sx, sy], i) => (
          <circle key={i} cx={sx} cy={sy} r="2.2" fill="#FDE68A" opacity="0.85" />
        ))}

        {/* Distant Peking silhouettes */}
        <path
          d="M0 210 L42 182 L94 190 L146 152 L212 178 L278 148 L336 176 L400 158 L400 300 L0 300 Z"
          fill={pal.hill}
          stroke="#0F172A"
          strokeWidth="2.5"
        />

        {/* Curved cobblestone plaza foreground */}
        <path
          d="M0 228 Q200 206 400 230 L400 300 L0 300 Z"
          fill={pal.road}
          stroke="#0F172A"
          strokeWidth="3"
        />
        <path d="M55 268 Q200 250 345 268" stroke="#9A3412" strokeWidth="2" fill="none" opacity="0.35" />

        {/* Side courtyards & timber shopfronts */}
        <g>
          <rect x="14" y="138" width="84" height="92" fill="#F5E1B8" stroke="#0F172A" strokeWidth="3" />
          <path d="M4 140 Q56 122 108 140 L94 114 Q56 106 18 114 Z" fill="#9A3412" stroke="#0F172A" strokeWidth="3" />
          <rect x="34" y="164" width="44" height="44" fill="#FBBF24" stroke="#0F172A" strokeWidth="2.5" />

          <rect x="302" y="142" width="84" height="88" fill="#EAD5AD" stroke="#0F172A" strokeWidth="3" />
          <path d="M292 144 Q344 126 396 144 L382 118 Q344 110 306 118 Z" fill="#0F766E" stroke="#0F172A" strokeWidth="3" />
          <rect x="322" y="168" width="44" height="42" fill="#F59E0B" stroke="#0F172A" strokeWidth="2.5" />
        </g>

        {/* Hero Landmark Pagoda / Bell Tower */}
        {isBellScene ? (
          <g transform="translate(120, 62)">
            {/* Stone belfry base */}
            <rect x="26" y="128" width="108" height="48" fill="#D6C7A7" stroke="#0F172A" strokeWidth="3" />
            {/* Timber belfry pillars */}
            <rect x="40" y="64" width="12" height="68" fill="#8B2E1B" stroke="#0F172A" strokeWidth="2.5" />
            <rect x="108" y="64" width="12" height="68" fill="#8B2E1B" stroke="#0F172A" strokeWidth="2.5" />
            {/* Silent Bronze Bell */}
            <path
              d="M62 72 Q80 62 98 72 L106 118 L54 118 Z"
              fill="#D97706"
              stroke="#0F172A"
              strokeWidth="3"
            />
            <ellipse cx="80" cy="118" rx="26" ry="5" fill="#92400E" stroke="#0F172A" strokeWidth="2.5" />
            {/* Missing clapper sparkle & thief note */}
            <circle cx="80" cy="126" r="5" fill="none" stroke="#EF4444" strokeWidth="2.5" strokeDasharray="3 2" />
            {/* Curved Pagoda Roofs */}
            <path d="M6 68 Q80 48 154 68 L134 38 Q80 28 26 38 Z" fill="#1E3A8A" stroke="#0F172A" strokeWidth="3" />
            <path d="M30 38 Q80 22 130 38 L108 14 Q80 6 52 14 Z" fill="#1E3A8A" stroke="#0F172A" strokeWidth="3" />
          </g>
        ) : (
          <g transform="translate(118, 72)">
            <rect x="26" y="72" width="112" height="90" fill="#FFF3D6" stroke="#0F172A" strokeWidth="3" />
            <rect x="58" y="96" width="48" height="66" fill="#D93829" stroke="#0F172A" strokeWidth="2.5" />
            <rect x="64" y="102" width="36" height="54" fill="#FDE047" opacity="0.88" />
            <path
              d="M2 72 Q82 50 162 72 L140 42 Q82 32 24 42 Z"
              fill={landmarkInfo.roofColor}
              stroke="#0F172A"
              strokeWidth="3"
            />
            <path
              d="M28 42 Q82 26 136 42 L114 16 Q82 8 50 16 Z"
              fill={landmarkInfo.roofColor}
              stroke="#0F172A"
              strokeWidth="3"
            />
          </g>
        )}

        {/* Golden Lantern centerpiece or Motif spotlight */}
        {isGoldenLanternScene && (
          <g transform="translate(182, 118)">
            <circle cx="18" cy="24" r="32" fill={`url(#glow_${mystery.id})`} />
            <ellipse cx="18" cy="24" rx="18" ry="22" fill="#FACC15" stroke="#0F172A" strokeWidth="3" />
            <line x1="18" y1="2" x2="18" y2="46" stroke="#9A3412" strokeWidth="2" />
            <ellipse cx="18" cy="24" rx="9" ry="22" fill="none" stroke="#9A3412" strokeWidth="2" />
            <rect x="11" y="-1" width="14" height="5" fill="#991B1B" stroke="#0F172A" strokeWidth="2" />
            <rect x="11" y="45" width="14" height="5" fill="#991B1B" stroke="#0F172A" strokeWidth="2" />
          </g>
        )}

        {/* Swaying foreground red lanterns */}
        <g className="animate-lantern-sway" style={{ transformOrigin: '56px 0px' }}>
          <line x1="56" y1="0" x2="56" y2="54" stroke="#FACC15" strokeWidth="2.5" />
          <ellipse cx="56" cy="70" rx="15" ry="19" fill="#D93829" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="49" y="50" width="14" height="5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.5" />
        </g>
        <g className="animate-lantern-sway" style={{ transformOrigin: '344px 0px' }}>
          <line x1="344" y1="0" x2="344" y2="62" stroke="#FACC15" strokeWidth="2.5" />
          <ellipse cx="344" cy="78" rx="14" ry="18" fill="#D93829" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="338" y="59" width="12" height="5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.5" />
        </g>

        {/* Detective silhouette & fleeing suspect footprints */}
        <g transform="translate(26, 198)">
          <circle cx="26" cy="18" r="10" fill="#1E0E0B" />
          <polygon points="8,14 26,2 44,14" fill="#F59E0B" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M14 28 L38 28 L44 64 L8 64 Z" fill="#1E0E0B" stroke="#0F172A" strokeWidth="2" />
        </g>
      </svg>

      <div className="absolute inset-x-0 bottom-0 px-3 py-1.5 bg-gradient-to-t from-black/85 to-transparent">
        <div className="text-[11px] font-semibold text-amber-200/95 truncate">{spec.caption}</div>
      </div>
    </div>
  );
};
