import React from 'react';
import sheet1 from '../assets/images/suspects_sheet_1_1796907500150.jpg';
import sheet2 from '../assets/images/suspects_sheet_2_1796907500121.jpg';
import sheet3 from '../assets/images/suspects_sheet_3_1796907501246.jpg';
import { Suspect } from '../game/types.ts';

interface SuspectPortraitProps {
  suspect: Suspect;
  eliminated?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'full';
}

const SHEETS = [sheet1, sheet2, sheet3];

/**
 * Maps suspect id (1..12) cleanly to its 2x2 cell inside the 3 Franco-Belge BD sheets.
 * Normalized SVG coordinates over a 300x200 sheet, inset safely away from the outer margin & divider lines.
 */
function getPortraitCrop(suspectId: number) {
  const zeroIdx = Math.max(0, Math.min(11, suspectId - 1));
  const sheetIdx = Math.floor(zeroIdx / 4);
  const cellIdx = zeroIdx % 4;
  const col = cellIdx % 2; // 0 = left, 1 = right
  const row = Math.floor(cellIdx / 2); // 0 = top, 1 = bottom

  const vx = col === 0 ? 14 : 156;
  const vy = row === 0 ? 11 : 104;
  const vw = 130;
  const vh = 85;

  return {
    sheet: SHEETS[sheetIdx],
    viewBox: `${vx} ${vy} ${vw} ${vh}`,
  };
}

export const SuspectPortrait: React.FC<SuspectPortraitProps> = ({
  suspect,
  eliminated = false,
  size = 'md',
}) => {
  const { sheet, viewBox } = getPortraitCrop(suspect.id);

  const sizeClass =
    size === 'sm'
      ? 'w-16 h-14'
      : size === 'lg'
        ? 'w-28 h-24'
        : size === 'full'
          ? 'w-full aspect-[4/3]'
          : 'w-24 h-20';

  return (
    <div
      className={`relative ${sizeClass} shrink-0 select-none rounded-lg overflow-hidden border-2 ${
        eliminated
          ? 'border-slate-600 grayscale opacity-45'
          : 'border-[#0F172A] shadow-md'
      } bg-[#F5ECD7]`}
    >
      <svg
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label={`Portrait BD de ${suspect.name}`}
      >
        <image
          href={sheet}
          x="0"
          y="0"
          width="300"
          height="200"
          preserveAspectRatio="none"
        />
      </svg>

      {eliminated && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/20">
          <div className="w-[85%] h-1.5 bg-[#D93829] rotate-12 rounded-full shadow-lg" />
          <div className="w-[85%] h-1.5 bg-[#D93829] -rotate-12 rounded-full shadow-lg absolute" />
        </div>
      )}
    </div>
  );
};
