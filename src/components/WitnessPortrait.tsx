import React from 'react';
import witnessesSheet1 from '../assets/images/witnesses_sheet_1_1796931016810.jpg';
import witnessesSheet2 from '../assets/images/witnesses_sheet_2_1796931016598.jpg';
import { WITNESSES } from '../game/constants.ts';
import { LocationId } from '../game/types.ts';

interface WitnessPortraitProps {
  witnessId: LocationId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const WITNESS_CELL_MAP: Record<
  LocationId,
  { sheet: string; col: 0 | 1; row: 0 | 1 }
> = {
  palais_jade: { sheet: witnessesSheet1, col: 0, row: 0 },
  laverie: { sheet: witnessesSheet1, col: 1, row: 0 },
  marche: { sheet: witnessesSheet1, col: 0, row: 1 },
  salon_beaute: { sheet: witnessesSheet1, col: 1, row: 1 },
  port: { sheet: witnessesSheet2, col: 0, row: 0 },
  restaurant: { sheet: witnessesSheet2, col: 1, row: 0 },
  temple: { sheet: witnessesSheet2, col: 0, row: 1 },
  bijouterie: { sheet: witnessesSheet2, col: 1, row: 1 },
};

export const WitnessPortrait: React.FC<WitnessPortraitProps> = ({
  witnessId,
  size = 'md',
  className = '',
}) => {
  const mapping = WITNESS_CELL_MAP[witnessId];
  const info = WITNESSES[witnessId];

  const vx = mapping.col === 0 ? 13 : 156;
  const vy = mapping.row === 0 ? 10 : 104;
  const vw = 131;
  const vh = 86;

  const sizeClass =
    size === 'xs'
      ? 'w-11 h-9'
      : size === 'sm'
        ? 'w-16 h-12'
        : size === 'lg'
          ? 'w-28 h-21'
          : 'w-20 h-15';

  return (
    <div
      className={`relative ${sizeClass} shrink-0 select-none rounded-xl overflow-hidden border-2 border-amber-400/75 shadow-lg bg-[#2B140E] ${className}`}
    >
      <svg
        viewBox={`${vx} ${vy} ${vw} ${vh}`}
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label={`Portrait de ${info.witnessName} (${info.locationName})`}
      >
        <image
          href={mapping.sheet}
          x="0"
          y="0"
          width="300"
          height="200"
          preserveAspectRatio="none"
        />
      </svg>
    </div>
  );
};
