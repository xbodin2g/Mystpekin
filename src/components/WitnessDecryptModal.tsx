import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Eye,
  FlipVertical2,
  Grid,
  Grid3X3,
  Lightbulb,
  RotateCcw,
  RotateCw,
  Sparkles,
  Sun,
} from 'lucide-react';
import { DRAGON_INFO, WITNESSES } from '../game/constants.ts';
import { DecryptionMode, DragonColor, LocationId, WitnessClue } from '../game/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';

interface WitnessDecryptModalProps {
  witnessId: LocationId;
  clue: WitnessClue;
  initialMode: DecryptionMode;
  onSwitchMode: (mode: DecryptionMode) => void;
  onComplete: (autoApply: boolean) => void;
}

const SPY_TARGET_MAP: Record<DragonColor, string> = {
  red: 'DRAGONROUGE',
  green: 'DRAGONVERT!',
  blue: 'DRAGONBLEU!',
  gold: 'DRAGONOR!!!',
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const WitnessDecryptModal: React.FC<WitnessDecryptModalProps> = ({
  witnessId,
  clue,
  initialMode,
  onSwitchMode,
  onComplete,
}) => {
  const witness = WITNESSES[witnessId];
  const [mode, setMode] = useState<DecryptionMode>(initialMode);
  const [decoded, setDecoded] = useState(false);
  const [autoApply, setAutoApply] = useState(true);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const markDecoded = () => {
    if (!decoded) {
      soundEngine.playDecodeSuccess();
      setDecoded(true);
    }
  };

  const renderModernStage = () => {
    if (witness.kind === 'sage') {
      return (
        <TactileAstrolabeMirrorStage
          statement={clue.rawStatement}
          decoded={decoded}
          onDecode={markDecoded}
        />
      );
    }
    if (witness.kind === 'spy') {
      return (
        <TactileShadowLanternStage
          hidingDragon={clue.kind === 'spy' ? clue.hidingDragon : 'red'}
          statement={clue.rawStatement}
          decoded={decoded}
          onDecode={markDecoded}
        />
      );
    }
    if (witnessId === 'palais_jade' || witnessId === 'port') {
      return (
        <TactileSlidingTaquinStage
          seedKey={`${witnessId}:${clue.rawStatement}`}
          decoded={decoded}
          onDecode={markDecoded}
        />
      );
    }
    if (witnessId === 'laverie' || witnessId === 'bijouterie') {
      return (
        <TactileLogicSequenceStage
          seedKey={`${witnessId}:${clue.rawStatement}`}
          decoded={decoded}
          onDecode={markDecoded}
        />
      );
    }
    return (
      <TactileLightsOutLanternsStage
        seedKey={`${witnessId}:${clue.rawStatement}`}
        decoded={decoded}
        onDecode={markDecoded}
      />
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A0B08]/88 p-4 overflow-y-auto pekin-scroll">
      <div className="w-full max-w-2xl rounded-2xl bd-panel border-amber-400/55 bg-[#291410] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-amber-500/25 bg-[#381B14]">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <span>{witness.locationName}</span>
              <span aria-hidden="true">·</span>
              <span>{witness.roleDescription}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#FFF3D6]">
              Interrogatoire de {witness.witnessName}
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1C0C09] border border-amber-400/25">
            <button
              type="button"
              onClick={() => {
                setMode('classic');
                onSwitchMode('classic');
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'classic'
                  ? 'bg-[#D93829] text-white shadow'
                  : 'text-amber-100/75 hover:text-white'
              }`}
            >
              Classique Plateau
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('tactile');
                onSwitchMode('tactile');
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'tactile'
                  ? 'bg-amber-400 text-[#291410] shadow'
                  : 'text-amber-100/75 hover:text-white'
              }`}
            >
              Moderne (Myst / 7th Guest)
            </button>
          </div>
        </div>

        {/* Interactive Decoder Stage */}
        <div className="p-6 space-y-5">
          {mode === 'classic' ? (
            witness.kind === 'citizen' ? (
              <ClassicRedDecoderStage
                statement={clue.rawStatement}
                decoded={decoded}
                onDecode={markDecoded}
              />
            ) : witness.kind === 'sage' ? (
              <ClassicMirrorDecoderStage
                statement={clue.rawStatement}
                decoded={decoded}
                onDecode={markDecoded}
              />
            ) : (
              <ClassicSpyGridStage
                hidingDragon={clue.kind === 'spy' ? clue.hidingDragon : 'red'}
                statement={clue.rawStatement}
                decoded={decoded}
                onDecode={markDecoded}
              />
            )
          ) : (
            renderModernStage()
          )}

          {/* Decoded statement reveal */}
          <div
            className={`rounded-xl p-4 transition-all ${
              decoded
                ? 'bd-paper'
                : 'border-2 border-amber-500/25 bg-[#1C0D0A] text-amber-100/80'
            }`}
          >
            {decoded ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Message déchiffré et consigné dans votre carnet</span>
                </div>
                <p className="font-display text-xl font-bold text-[#3A1810]">
                  « {clue.rawStatement} »
                </p>
              </div>
            ) : (
              <p className="text-sm">
                Résolvez l’épreuve ci-dessus pour révéler la déclaration secrète de{' '}
                <strong className="text-amber-300">{witness.witnessName}</strong>.
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            {witness.kind === 'citizen' || witness.kind === 'sage' ? (
              <label className="flex items-center gap-2 text-xs font-semibold text-amber-100/85 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoApply}
                  onChange={(e) => setAutoApply(e.target.checked)}
                  className="accent-amber-400 w-4 h-4 rounded"
                />
                <span>
                  Mettre à jour ma Grille des Coupables (une fois le Sage consulté)
                </span>
              </label>
            ) : (
              <span className="text-xs font-semibold text-amber-300/90">
                Retenez bien le Dragon désigné par l’Espion pour l’accusation finale.
              </span>
            )}

            <div className="flex items-center gap-3 ml-auto">
              {!decoded && (
                <button
                  type="button"
                  onClick={markDecoded}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-amber-100 border border-amber-400/30 bg-[#3C1C14] hover:bg-[#4F251A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Révéler directement
                </button>
              )}
              <button
                type="button"
                disabled={!decoded}
                onClick={() => onComplete(autoApply)}
                className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                  decoded
                    ? 'bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/45 text-white shadow-lg cursor-pointer'
                    : 'bg-[#3D221B] text-amber-200/40 cursor-not-allowed'
                }`}
              >
                Noter & Terminer le tour
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * CLASSIC MODE 1: RED ACETATE DECODER (Citoyens)
 * ============================================================================ */
const ClassicRedDecoderStage: React.FC<{
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ statement, decoded, onDecode }) => {
  const [lensX, setLensX] = useState(14);
  const aligned = Math.abs(lensX - 50) <= 12;

  useEffect(() => {
    if (aligned && !decoded) {
      onDecode();
    }
  }, [aligned, decoded, onDecode]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Eye className="w-4 h-4 text-red-400" />
          Glissez le filtre rouge en acétate au centre de la carte parchemin
        </span>
        <span className="font-mono-nums text-amber-300">
          {aligned ? 'FILTRE ALIGNÉ' : 'CAMOUFLAGE ACTIF'}
        </span>
      </div>

      <div
        className="relative h-48 rounded-xl overflow-hidden border-2 border-amber-600/70 bg-gradient-to-b from-[#FFF8E6] to-[#F9E3B4] select-none cursor-ew-resize shadow-inner"
        style={{ perspective: '900px' }}
        onPointerMove={(e) => {
          if (e.buttons !== 1) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
          setLensX(pct);
        }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
          setLensX(pct);
        }}
      >
        {/* Warm BD card frame corners */}
        <div className="absolute inset-2 rounded-lg border-2 border-[#B45309]/35 pointer-events-none" />
        <div className="absolute top-2.5 right-3 text-[10px] font-bold tracking-widest text-[#9A3412]/70 pointer-events-none">
          CARTE TÉMOIN · PÉKIN
        </div>

        {/* Secret indigo message hidden under red interference pattern */}
        <div
          className="absolute inset-0 flex items-center justify-center px-10 text-center transition-opacity"
          style={{
            color: aligned ? '#0F3D5E' : '#7FB3D5',
            opacity: aligned ? 1 : 0.32,
          }}
        >
          <p className="font-display text-lg md:text-xl font-bold leading-snug">
            {statement}
          </p>
        </div>

        {/* Dense red camouflage pattern (neutralized under red acetate lens) */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            opacity: aligned ? 0.1 : 0.9,
            backgroundImage:
              'repeating-linear-gradient(28deg, rgba(217,56,41,0.85) 0px, rgba(217,56,41,0.85) 6px, transparent 6px, transparent 11px), repeating-linear-gradient(-35deg, rgba(239,68,68,0.78) 0px, rgba(239,68,68,0.78) 5px, transparent 5px, transparent 10px)',
          }}
        />

        {/* Movable 3D Red Acetate Lens in warm wooden handle */}
        <div
          className="absolute top-3 bottom-3 w-52 -ml-26 rounded-xl border-4 border-[#7C2D12] shadow-2xl pointer-events-none transition-transform duration-150"
          style={{
            left: `${lensX}%`,
            backgroundColor: 'rgba(217, 56, 41, 0.44)',
            boxShadow: '0 14px 28px rgba(0,0,0,0.45), inset 0 0 24px rgba(255,243,214,0.28)',
            transform: `rotateY(${(lensX - 50) * 0.25}deg)`,
          }}
        >
          <div className="absolute top-2 left-3 text-[10px] font-bold tracking-wider text-amber-100 bg-[#7C2D12]/90 px-2 py-0.5 rounded border border-amber-300/40">
            DÉCODEUR ROUGE
          </div>
        </div>
      </div>

      <input
        type="range"
        min={12}
        max={88}
        value={lensX}
        onChange={(e) => setLensX(Number(e.target.value))}
        aria-label="Position du décodeur rouge"
        className="w-full accent-[#D93829] cursor-pointer"
      />
    </div>
  );
};

/* ============================================================================
 * CLASSIC MODE 2: VERTICAL MIRROR DECODER (Le Sage)
 * ============================================================================ */
const ClassicMirrorDecoderStage: React.FC<{
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ statement, decoded, onDecode }) => {
  const [tilt, setTilt] = useState(18);
  const aligned = tilt >= 76;

  useEffect(() => {
    if (aligned && !decoded) onDecode();
  }, [aligned, decoded, onDecode]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <FlipVertical2 className="w-4 h-4 text-amber-300" />
          Redressez le miroir de bronze face aux flèches de la carte du Sage
        </span>
        <span className="font-mono-nums text-amber-300">{tilt}° / 90°</span>
      </div>

      <div
        className="relative h-52 rounded-xl border-2 border-amber-500/50 bg-gradient-to-b from-[#3A1912] to-[#230E0A] p-4 flex flex-col justify-between overflow-hidden"
        style={{ perspective: '800px' }}
      >
        {/* Vertical Brass-framed 3D Mirror Stand */}
        <div
          className="mx-auto w-4/5 h-24 rounded-t-xl border-4 border-amber-500 bg-gradient-to-b from-[#FFF3D6] via-[#E5E7EB] to-[#CBD5E1] flex items-center justify-center px-4 shadow-xl transition-transform duration-150 origin-bottom"
          style={{
            transform: `rotateX(${90 - tilt}deg)`,
          }}
        >
          <p
            className="font-display text-center text-base font-bold text-[#3A1810] transition-opacity"
            style={{ opacity: aligned ? 1 : 0.25 }}
          >
            {statement}
          </p>
        </div>

        {/* Flat Reversed Parchment Card with Arrows */}
        <div className="mx-auto w-4/5 h-16 rounded-lg bg-[#FFF3D6] border-2 border-amber-700/60 flex flex-col items-center justify-center px-3 shadow">
          <div className="text-[10px] font-bold text-[#9A3412] tracking-widest">
            ▲ ▲ ▲ CONTRE LE MIROIR ▲ ▲ ▲
          </div>
          <p
            className="font-bold text-sm text-[#4A180E]/80 select-none"
            style={{ transform: 'scaleY(-1)' }}
          >
            {statement}
          </p>
        </div>
      </div>

      <input
        type="range"
        min={15}
        max={90}
        value={tilt}
        onChange={(e) => setTilt(Number(e.target.value))}
        aria-label="Inclinaison du miroir du Sage"
        className="w-full accent-amber-400 cursor-pointer"
      />
    </div>
  );
};

/* ============================================================================
 * CLASSIC MODE 3: SPY STENCIL GRID (L'Espion)
 * ============================================================================ */
const ClassicSpyGridStage: React.FC<{
  hidingDragon: DragonColor;
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ hidingDragon, decoded, onDecode }) => {
  const [offsetX, setOffsetX] = useState(-38);
  const [angle, setAngle] = useState(-18);

  const aligned = Math.abs(offsetX) <= 8 && Math.abs(angle) <= 6;

  useEffect(() => {
    if (aligned && !decoded) onDecode();
  }, [aligned, decoded, onDecode]);

  const targetWord = SPY_TARGET_MAP[hidingDragon];
  const gridCells = useMemo(() => {
    const holeIndices = [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32];
    const randomLetters = 'XKQZWJPVBNMFHTYRLC';
    const cells: Array<{ char: string; isHole: boolean }> = [];
    let wordPtr = 0;
    for (let i = 0; i < 35; i++) {
      if (holeIndices.includes(i) && wordPtr < targetWord.length) {
        cells.push({ char: targetWord[wordPtr++], isHole: true });
      } else {
        cells.push({
          char: randomLetters[(i * 7 + targetWord.length) % randomLetters.length],
          isHole: false,
        });
      }
    }
    return cells;
  }, [targetWord]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Grid className="w-4 h-4 text-amber-400" />
          Superposez la grille SPY dorée exactement sur le parchemin chiffré
        </span>
        <span className="font-mono-nums text-amber-300">
          {aligned ? DRAGON_INFO[hidingDragon].name.toUpperCase() : 'DÉCALAGE'}
        </span>
      </div>

      <div className="relative h-48 rounded-xl border-2 border-amber-500/50 bg-[#331710] flex items-center justify-center overflow-hidden">
        {/* Underlying scrambled parchment letter matrix */}
        <div className="grid grid-cols-7 gap-2 p-4 bg-[#FDEBC2] rounded-lg border-2 border-[#7C2D12] w-72 shadow-lg">
          {gridCells.map((cell, i) => (
            <div
              key={i}
              className="h-6 flex items-center justify-center font-mono-nums font-bold text-sm text-[#3A1810]"
            >
              {cell.char}
            </div>
          ))}
        </div>

        {/* Perforated Lacquered Crimson SPY Grid Overlay */}
        <div
          className="absolute grid grid-cols-7 gap-2 p-4 rounded-lg border-2 border-amber-400 w-72 shadow-2xl pointer-events-none transition-transform duration-100"
          style={{
            transform: `translateX(${offsetX}px) rotate(${angle}deg)`,
          }}
        >
          {gridCells.map((cell, i) => (
            <div
              key={i}
              className={`h-6 rounded flex items-center justify-center ${
                cell.isHole
                  ? 'bg-transparent ring-2 ring-amber-400'
                  : 'bg-[#291410]/96'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label className="text-xs font-semibold text-amber-100/85 space-y-1">
          <span>Position horizontale</span>
          <input
            type="range"
            min={-60}
            max={60}
            value={offsetX}
            onChange={(e) => setOffsetX(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
        <label className="text-xs font-semibold text-amber-100/85 space-y-1">
          <span>Rotation de la grille</span>
          <input
            type="range"
            min={-30}
            max={30}
            value={angle}
            onChange={(e) => setAngle(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
      </div>
    </div>
  );
};

/* ============================================================================
 * MODERN MODE (MYST / 7TH GUEST) 1: TAQUIN IMPÉRIAL 3x3 (Palais & Port)
 * ============================================================================ */
const CHINESE_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八'];

function createSolvableTaquin(seed: number): (number | null)[] {
  const board: (number | null)[] = [1, 2, 3, 4, 5, 6, 7, 8, null];
  let emptyIdx = 8;
  let prevIdx = -1;
  let state = seed;

  const steps = 14;
  for (let s = 0; s < steps; s++) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const r = Math.floor(emptyIdx / 3);
    const c = emptyIdx % 3;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push(emptyIdx - 3);
    if (r < 2) neighbors.push(emptyIdx + 3);
    if (c > 0) neighbors.push(emptyIdx - 1);
    if (c < 2) neighbors.push(emptyIdx + 1);

    const choices = neighbors.filter((n) => n !== prevIdx);
    const pick = choices[state % choices.length];
    board[emptyIdx] = board[pick];
    board[pick] = null;
    prevIdx = emptyIdx;
    emptyIdx = pick;
  }

  // Ensure it never starts already solved
  const isAlreadySolved = board.every((v, idx) => (idx === 8 ? v === null : v === idx + 1));
  if (isAlreadySolved) {
    board[8] = board[7];
    board[7] = null;
  }
  return board;
}

const TactileSlidingTaquinStage: React.FC<{
  seedKey: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ seedKey, decoded, onDecode }) => {
  const initialBoard = useMemo(() => createSolvableTaquin(hashSeed(seedKey)), [seedKey]);
  const [tiles, setTiles] = useState<(number | null)[]>(initialBoard);
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    setTiles(initialBoard);
    setMoves(0);
  }, [initialBoard]);

  const solvedCount = tiles.filter((val, idx) => idx < 8 && val === idx + 1).length;
  const isSolved = tiles.every((val, idx) => (idx === 8 ? val === null : val === idx + 1));

  useEffect(() => {
    if (isSolved && !decoded) onDecode();
  }, [isSolved, decoded, onDecode]);

  const emptyIdx = tiles.indexOf(null);
  const canSlide = (idx: number) => {
    const r1 = Math.floor(idx / 3);
    const c1 = idx % 3;
    const r2 = Math.floor(emptyIdx / 3);
    const c2 = emptyIdx % 3;
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  };

  const handleTileClick = (idx: number) => {
    if (isSolved || !canSlide(idx)) return;
    soundEngine.playStepTick();
    setTiles((prev) => {
      const next = [...prev];
      const blank = next.indexOf(null);
      next[blank] = next[idx];
      next[idx] = null;
      return next;
    });
    setMoves((m) => m + 1);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Grid3X3 className="w-4 h-4 text-amber-300" />
          Taquin Impérial : reconstituez l’ordre de 1 à 8 en glissant les tablettes
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono-nums text-amber-300">
            {solvedCount}/8 · {moves} coup{moves > 1 ? 's' : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              setTiles(initialBoard);
              setMoves(0);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3C1C14] border border-amber-400/35 text-[11px] text-amber-200 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réinitialiser</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] p-4 flex items-center justify-center">
        <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#1D0B07] border-2 border-amber-500/50 shadow-inner">
          {tiles.map((val, idx) => {
            if (val === null) {
              return (
                <div
                  key="empty"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 border-dashed border-amber-400/25 bg-[#120604]/70"
                />
              );
            }
            const movable = canSlide(idx) && !isSolved;
            const inPlace = val === idx + 1;
            return (
              <button
                key={val}
                type="button"
                onClick={() => handleTileClick(idx)}
                disabled={!movable}
                className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center transition-all ${
                  inPlace
                    ? 'bg-gradient-to-b from-[#0F766E] to-[#064E3B] border-amber-300 text-[#FFF3D6]'
                    : 'bg-gradient-to-b from-[#B45309] to-[#78350F] border-amber-400/70 text-[#FFF8E6]'
                } ${
                  movable
                    ? 'cursor-pointer hover:scale-[1.03] hover:ring-2 hover:ring-amber-300 shadow-lg'
                    : 'cursor-default opacity-95'
                }`}
              >
                <span className="font-display text-2xl font-bold leading-none">
                  {val}
                </span>
                <span className="text-[11px] font-bold text-amber-200/85 mt-0.5">
                  {CHINESE_DIGITS[val]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * MODERN MODE (MYST / 7TH GUEST) 2: SERRURE LOGIQUE DU DRAGON (Laverie & Bijouterie)
 * ============================================================================ */
interface LogicRowSpec {
  id: string;
  hint: string;
  items: Array<{ label: string; colorHex?: string }>;
  options: Array<{ label: string; colorHex?: string }>;
  answerIndex: number;
}

function buildLogicRows(seed: number): LogicRowSpec[] {
  const variant = seed % 2;

  const row1: LogicRowSpec =
    variant === 0
      ? {
          id: 'loshu',
          hint: 'Carré Lo Shu : la somme des 3 sceaux vaut 15',
          items: [{ label: '4' }, { label: '9' }, { label: '?' }],
          options: [{ label: '2' }, { label: '3' }, { label: '5' }, { label: '7' }],
          answerIndex: 0,
        }
      : {
          id: 'loshu',
          hint: 'Carré Lo Shu : la somme des 3 sceaux vaut 15',
          items: [{ label: '8' }, { label: '1' }, { label: '?' }],
          options: [{ label: '4' }, { label: '6' }, { label: '5' }, { label: '9' }],
          answerIndex: 1,
        };

  const row2: LogicRowSpec =
    variant === 0
      ? {
          id: 'suite',
          hint: 'Suite régulière (+3 à chaque lanterne)',
          items: [{ label: '2' }, { label: '5' }, { label: '8' }, { label: '?' }],
          options: [{ label: '10' }, { label: '11' }, { label: '12' }, { label: '14' }],
          answerIndex: 1,
        }
      : {
          id: 'suite',
          hint: 'Suite régulière (+4 à chaque lanterne)',
          items: [{ label: '3' }, { label: '7' }, { label: '11' }, { label: '?' }],
          options: [{ label: '13' }, { label: '14' }, { label: '15' }, { label: '16' }],
          answerIndex: 2,
        };

  const seals = [
    { label: '龍', colorHex: '#D93829' },
    { label: '玉', colorHex: '#0F766E' },
    { label: '火', colorHex: '#D97706' },
    { label: '風', colorHex: '#2563EB' },
  ];

  const row3: LogicRowSpec =
    variant === 0
      ? {
          id: 'cycle',
          hint: 'Cycle impérial des 3 éléments (龍 · 玉 · 火)',
          items: [seals[0], seals[1], seals[2], seals[0], { label: '?' }],
          options: [seals[0], seals[1], seals[2], seals[3]],
          answerIndex: 1,
        }
      : {
          id: 'cycle',
          hint: 'Miroir symétrique du temple',
          items: [seals[1], seals[2], seals[3], seals[2], { label: '?' }],
          options: [seals[0], seals[1], seals[2], seals[3]],
          answerIndex: 1,
        };

  return [row1, row2, row3];
}

const TactileLogicSequenceStage: React.FC<{
  seedKey: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ seedKey, decoded, onDecode }) => {
  const rows = useMemo(() => buildLogicRows(hashSeed(seedKey)), [seedKey]);
  const [selected, setSelected] = useState<(number | null)[]>([null, null, null]);

  useEffect(() => {
    setSelected([null, null, null]);
  }, [seedKey]);

  const correctCount = rows.filter((row, idx) => selected[idx] === row.answerIndex).length;
  const allSolved = correctCount === rows.length;

  useEffect(() => {
    if (allSolved && !decoded) onDecode();
  }, [allSolved, decoded, onDecode]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Brain className="w-4 h-4 text-amber-300" />
          Déduction du Dragon : complétez les 3 séquences logiques
        </span>
        <span className="font-mono-nums text-amber-300">
          {correctCount} / {rows.length} VERROUS
        </span>
      </div>

      <div className="rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] p-3.5 space-y-3">
        {rows.map((row, rowIdx) => {
          const picked = selected[rowIdx];
          const isRowSolved = picked === row.answerIndex;
          const isWrong = picked !== null && !isRowSolved;

          return (
            <div
              key={row.id}
              className={`rounded-xl p-3 border-2 transition-colors ${
                isRowSolved
                  ? 'bg-[#0F3D35]/60 border-emerald-400/70'
                  : isWrong
                    ? 'bg-[#4C1513]/70 border-red-400/70'
                    : 'bg-[#1D0B07]/85 border-amber-500/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold text-amber-200/90">
                  {row.hint}
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    isRowSolved
                      ? 'text-emerald-300'
                      : isWrong
                        ? 'text-red-300'
                        : 'text-amber-300/70'
                  }`}
                >
                  {isRowSolved ? 'Verrou ouvert' : isWrong ? 'Incorrect' : 'À trouver'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Sequence items */}
                <div className="flex items-center gap-1.5">
                  {row.items.map((it, i) => {
                    const isBlank = it.label === '?';
                    const display =
                      isBlank && isRowSolved ? row.options[row.answerIndex] : it;
                    return (
                      <div
                        key={i}
                        style={
                          display.colorHex
                            ? { backgroundColor: display.colorHex }
                            : undefined
                        }
                        className={`w-9 h-9 rounded-lg flex items-center justify-center font-display text-base font-bold border-2 ${
                          isBlank && !isRowSolved
                            ? 'border-dashed border-amber-300 bg-amber-500/15 text-amber-200'
                            : display.colorHex
                              ? 'border-amber-200/80 text-white shadow'
                              : 'border-amber-500/40 bg-[#FFF3D6] text-[#3A1810]'
                        }`}
                      >
                        {display.label}
                      </div>
                    );
                  })}
                </div>

                {/* Candidate choice buttons */}
                <div className="flex items-center gap-1.5">
                  {row.options.map((opt, optIdx) => {
                    const active = picked === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => {
                          soundEngine.playStepTick();
                          setSelected((prev) => {
                            const next = [...prev];
                            next[rowIdx] = optIdx;
                            return next;
                          });
                        }}
                        style={
                          opt.colorHex ? { backgroundColor: opt.colorHex } : undefined
                        }
                        className={`w-9 h-9 rounded-lg font-display text-sm font-bold border-2 transition-transform cursor-pointer hover:scale-105 ${
                          active
                            ? optIdx === row.answerIndex
                              ? 'border-emerald-300 ring-2 ring-emerald-300 scale-105'
                              : 'border-red-400 ring-2 ring-red-400'
                            : opt.colorHex
                              ? 'border-white/50 text-white'
                              : 'border-amber-400/50 bg-[#4B2318] text-[#FFF3D6] hover:bg-[#5E2C1E]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * MODERN MODE (MYST / 7TH GUEST) 3: ÉCHIQUIER DES LANTERNES 3x3 (Lights-Out)
 * ============================================================================ */
function applyCrossToggle(grid: boolean[], idx: number): boolean[] {
  const next = [...grid];
  const r = Math.floor(idx / 3);
  const c = idx % 3;
  const targets = [idx];
  if (r > 0) targets.push(idx - 3);
  if (r < 2) targets.push(idx + 3);
  if (c > 0) targets.push(idx - 1);
  if (c < 2) targets.push(idx + 1);
  for (const t of targets) {
    next[t] = !next[t];
  }
  return next;
}

function createSolvableLanterns(seed: number): boolean[] {
  let grid = Array(9).fill(true) as boolean[];
  const idxA = seed % 9;
  const idxB = (seed + 4) % 9;
  const idxC = (seed + 7) % 9;
  grid = applyCrossToggle(grid, idxA);
  if (idxB !== idxA) grid = applyCrossToggle(grid, idxB);
  if (idxC !== idxA && idxC !== idxB) grid = applyCrossToggle(grid, idxC);
  if (grid.every(Boolean)) {
    grid = applyCrossToggle(grid, 4);
  }
  return grid;
}

const TactileLightsOutLanternsStage: React.FC<{
  seedKey: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ seedKey, decoded, onDecode }) => {
  const initialGrid = useMemo(() => createSolvableLanterns(hashSeed(seedKey)), [seedKey]);
  const [grid, setGrid] = useState<boolean[]>(initialGrid);

  useEffect(() => {
    setGrid(initialGrid);
  }, [initialGrid]);

  const litCount = grid.filter(Boolean).length;
  const allLit = litCount === 9;

  useEffect(() => {
    if (allLit && !decoded) onDecode();
  }, [allLit, decoded, onDecode]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Lightbulb className="w-4 h-4 text-amber-300" />
          Échiquier des Lanternes : allumez les 9 fenêtres (chaque clic inverse en croix)
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono-nums text-amber-300">{litCount} / 9 ALLUMÉES</span>
          <button
            type="button"
            onClick={() => setGrid(initialGrid)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3C1C14] border border-amber-400/35 text-[11px] text-amber-200 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réinitialiser</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] p-4 flex items-center justify-center">
        <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#1A0A07] border-2 border-amber-500/50 shadow-inner">
          {grid.map((lit, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (allLit) return;
                soundEngine.playStepTick();
                setGrid((prev) => applyCrossToggle(prev, idx));
              }}
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                lit
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] border-[#FFF8E6] text-[#451A03] shadow-lg'
                  : 'bg-[#291410] border-amber-500/25 text-amber-200/45 hover:border-amber-400/60'
              }`}
            >
              <Lightbulb className={`w-6 h-6 ${lit ? 'text-[#7C2D12]' : 'text-amber-300/35'}`} />
              <span className="text-[10px] font-bold">
                {lit ? 'Allumée' : 'Éteinte'}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * MODERN MODE (MYST / 7TH GUEST) 4: ASTROLABE OPTIQUE DU SAGE (Temple)
 * ============================================================================ */
const TactileAstrolabeMirrorStage: React.FC<{
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ decoded, onDecode }) => {
  const [mirrorA, setMirrorA] = useState(15);
  const [mirrorB, setMirrorB] = useState(72);
  const hitA = Math.abs(mirrorA - 45) <= 5;
  const hitB = Math.abs(mirrorB - 45) <= 5;
  const solved = hitA && hitB;

  useEffect(() => {
    if (solved && !decoded) onDecode();
  }, [solved, decoded, onDecode]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Sun className="w-4 h-4 text-amber-300" />
          Astrolabe du Temple : orientez les 2 miroirs de bronze à 45° pour éclairer la Stèle
        </span>
        <span className="font-mono-nums text-amber-300">
          {solved ? 'STÈLE ÉCLAIRÉE' : 'CALIBRAGE'}
        </span>
      </div>

      <div className="rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] p-3">
        <svg viewBox="0 0 420 150" className="w-full h-36">
          <circle cx="38" cy="36" r="14" fill="#D93829" stroke="#FACC15" strokeWidth="2.5" />
          <text x="38" y="64" textAnchor="middle" fill="#FDE047" fontSize="9" fontWeight="bold">
            LANTERNE
          </text>

          <line
            x1="52"
            y1="36"
            x2="145"
            y2="36"
            stroke="#FDE047"
            strokeWidth="4"
            strokeOpacity="0.92"
          />

          <g transform={`translate(145, 36) rotate(${mirrorA})`}>
            <rect
              x="-24"
              y="-4"
              width="48"
              height="8"
              rx="3"
              fill={hitA ? '#10B981' : '#E5E7EB'}
              stroke="#FACC15"
              strokeWidth="2"
            />
          </g>

          <line
            x1="145"
            y1="36"
            x2={hitA ? 145 : 145 + (mirrorA - 45) * 2.4}
            y2="112"
            stroke="#FDE047"
            strokeWidth="3.5"
            strokeOpacity={hitA ? 0.92 : 0.45}
            strokeDasharray={hitA ? undefined : '5 4'}
          />

          <g transform={`translate(145, 112) rotate(${-mirrorB})`}>
            <rect
              x="-24"
              y="-4"
              width="48"
              height="8"
              rx="3"
              fill={hitB ? '#10B981' : '#E5E7EB'}
              stroke="#FACC15"
              strokeWidth="2"
            />
          </g>

          {hitA && (
            <line
              x1="145"
              y1="112"
              x2="365"
              y2={hitB ? 112 : 112 + (mirrorB - 45) * 1.8}
              stroke="#FDE047"
              strokeWidth="4"
              strokeOpacity={hitB ? 0.96 : 0.45}
            />
          )}

          <rect
            x="355"
            y="78"
            width="42"
            height="58"
            rx="6"
            fill={solved ? '#FACC15' : '#4B2318'}
            stroke="#FDE047"
            strokeWidth="2"
          />
          <text
            x="376"
            y="110"
            textAnchor="middle"
            fill={solved ? '#291410' : '#FFF3D6'}
            fontSize="10"
            fontWeight="bold"
          >
            VÉRITÉ
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label className="text-xs font-semibold text-amber-100/85 space-y-1">
          <span>Miroir Nord ({mirrorA}°)</span>
          <input
            type="range"
            min={10}
            max={80}
            value={mirrorA}
            onChange={(e) => setMirrorA(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
        <label className="text-xs font-semibold text-amber-100/85 space-y-1">
          <span>Miroir Sud ({mirrorB}°)</span>
          <input
            type="range"
            min={10}
            max={80}
            value={mirrorB}
            onChange={(e) => setMirrorB(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
      </div>
    </div>
  );
};

/* ============================================================================
 * MODERN MODE (MYST / 7TH GUEST) 5: HORLOGERIE DES OMBRES (L'Espion)
 * ============================================================================ */
const TactileShadowLanternStage: React.FC<{
  hidingDragon: DragonColor;
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ hidingDragon, decoded, onDecode }) => {
  const [rotOuter, setRotOuter] = useState(120);
  const [rotInner, setRotInner] = useState(240);
  const aligned = rotOuter % 360 === 0 && rotInner % 360 === 0;

  useEffect(() => {
    if (aligned && !decoded) onDecode();
  }, [aligned, decoded, onDecode]);

  const dragonInfo = DRAGON_INFO[hidingDragon];

  const stepOuter = (delta: number) => {
    soundEngine.playStepTick();
    setRotOuter((prev) => (prev + delta + 360) % 360);
  };
  const stepInner = (delta: number) => {
    soundEngine.playStepTick();
    setRotInner((prev) => (prev + delta + 360) % 360);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-400" />
          Horlogerie des Ombres : alignez les 2 engrenages sur 0° pour révéler le Dragon
        </span>
        <span className="font-mono-nums text-amber-300">
          {aligned ? dragonInfo.name.toUpperCase() : 'OMBRES BROUILLÉES'}
        </span>
      </div>

      <div className="relative h-48 rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] flex items-center justify-center overflow-hidden">
        {/* Top alignment pin */}
        <div className="absolute top-2 text-[10px] font-bold text-amber-300">
          ▼ 0° ▼
        </div>

        {/* Glowing Dragon Silhouette */}
        <div
          className="w-28 h-28 rounded-full flex items-center justify-center font-display font-bold text-center text-sm px-2 border-4 transition-all duration-300 shadow-xl"
          style={{
            backgroundColor: aligned ? dragonInfo.hex : '#3D1E17',
            borderColor: aligned ? '#FDE047' : '#78350F',
            color: '#FFFFFF',
            opacity: aligned ? 1 : 0.35,
          }}
        >
          {aligned ? dragonInfo.name : '?'}
        </div>

        {/* Rotating Brass & Crimson Shadow Masks */}
        <div
          className="absolute w-40 h-40 rounded-full border-4 border-dashed border-amber-300/80 pointer-events-none transition-transform duration-150"
          style={{ transform: `rotate(${rotOuter}deg)` }}
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-amber-400 border border-[#291410]" />
        </div>
        <div
          className="absolute w-32 h-32 rounded-full border-4 border-dotted border-red-400/90 pointer-events-none transition-transform duration-150"
          style={{ transform: `rotate(${rotInner}deg)` }}
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-red-400 border border-[#291410]" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="text-xs font-semibold text-amber-100/85 space-y-1.5">
          <div className="flex items-center justify-between">
            <span>Roue Extérieure ({rotOuter}°)</span>
            <button
              type="button"
              onClick={() => stepOuter(30)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#4B2318] border border-amber-400/35 text-amber-200 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              <span>+30°</span>
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={330}
            step={30}
            value={rotOuter}
            onChange={(e) => {
              soundEngine.playStepTick();
              setRotOuter(Number(e.target.value));
            }}
            className="w-full accent-amber-400"
          />
        </div>
        <div className="text-xs font-semibold text-amber-100/85 space-y-1.5">
          <div className="flex items-center justify-between">
            <span>Roue Intérieure ({rotInner}°)</span>
            <button
              type="button"
              onClick={() => stepInner(30)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#4B2318] border border-amber-400/35 text-amber-200 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              <span>+30°</span>
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={330}
            step={30}
            value={rotInner}
            onChange={(e) => {
              soundEngine.playStepTick();
              setRotInner(Number(e.target.value));
            }}
            className="w-full accent-red-500"
          />
        </div>
      </div>
    </div>
  );
};
