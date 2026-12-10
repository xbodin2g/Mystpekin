import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FlipVertical2,
  Grid,
  Sparkles,
  Sun,
  RotateCw,
  Eraser,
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

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0E18]/85 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-amber-400/35 bg-[#171C2E] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-white/10 bg-[#121624]">
          <div>
            <div className="flex items-center gap-2 text-xs text-amber-300/90">
              <span>{witness.locationName}</span>
              <span aria-hidden="true">·</span>
              <span>{witness.roleDescription}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#F5ECD7]">
              Interrogatoire de {witness.witnessName}
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/40 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode('classic');
                onSwitchMode('classic');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'classic'
                  ? 'bg-[#D93829] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Mode Classique 3D
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('tactile');
                onSwitchMode('tactile');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'tactile'
                  ? 'bg-[#EAB308] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Mini-énigme 3D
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
          ) : witness.kind === 'citizen' ? (
            witnessId === 'palais_jade' ||
            witnessId === 'laverie' ||
            witnessId === 'port' ? (
              <TactileJadeSealStage
                statement={clue.rawStatement}
                decoded={decoded}
                onDecode={markDecoded}
              />
            ) : (
              <TactileInkRubbingStage
                statement={clue.rawStatement}
                decoded={decoded}
                onDecode={markDecoded}
              />
            )
          ) : witness.kind === 'sage' ? (
            <TactileAstrolabeMirrorStage
              statement={clue.rawStatement}
              decoded={decoded}
              onDecode={markDecoded}
            />
          ) : (
            <TactileShadowLanternStage
              hidingDragon={clue.kind === 'spy' ? clue.hidingDragon : 'red'}
              statement={clue.rawStatement}
              decoded={decoded}
              onDecode={markDecoded}
            />
          )}

          {/* Decoded statement reveal */}
          <div
            className={`rounded-xl border p-4 transition-all ${
              decoded
                ? 'border-amber-400/50 bg-[#F5ECD7] text-slate-900'
                : 'border-white/10 bg-black/25 text-slate-400'
            }`}
          >
            {decoded ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Message déchiffré et consigné dans votre carnet</span>
                </div>
                <p className="font-display text-xl font-bold text-slate-900">
                  « {clue.rawStatement} »
                </p>
              </div>
            ) : (
              <p className="text-sm">
                Manipulez le décodeur ci-dessus pour révéler la déclaration secrète de{' '}
                <strong className="text-slate-200">{witness.witnessName}</strong>.
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            {witness.kind === 'citizen' || witness.kind === 'sage' ? (
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoApply}
                  onChange={(e) => setAutoApply(e.target.checked)}
                  className="accent-amber-400 w-4 h-4 rounded"
                />
                <span>
                  Mettre à jour automatiquement ma Grille des Coupables (une fois le Sage consulté)
                </span>
              </label>
            ) : (
              <span className="text-xs text-amber-300/80">
                Retenez bien le Dragon désigné par l’Espion pour l’accusation finale.
              </span>
            )}

            <div className="flex items-center gap-3 ml-auto">
              {!decoded && (
                <button
                  type="button"
                  onClick={markDecoded}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 border border-white/15 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  Révéler directement
                </button>
              )}
              <button
                type="button"
                disabled={!decoded}
                onClick={() => onComplete(autoApply)}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                  decoded
                    ? 'bg-[#D93829] hover:bg-[#B91C1C] text-white shadow-lg cursor-pointer'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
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
  const [lensX, setLensX] = useState(14); // 0..100%

  const aligned = Math.abs(lensX - 50) <= 12;

  useEffect(() => {
    if (aligned && !decoded) {
      onDecode();
    }
  }, [aligned, decoded, onDecode]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <Eye className="w-4 h-4 text-red-400" />
          Faites glisser la lentille rouge 3D au centre de la carte Citoyen
        </span>
        <span className="font-mono-nums text-amber-300">
          {aligned ? 'ALIGNÉ' : 'CAMOUFLAGE ACTIF'}
        </span>
      </div>

      <div
        className="relative h-48 rounded-xl overflow-hidden border-2 border-amber-500/40 bg-[#FDF8EE] select-none cursor-ew-resize"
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
        {/* Secret cyan/blue message hidden under red interference pattern */}
        <div
          className="absolute inset-0 flex items-center justify-center px-10 text-center transition-opacity"
          style={{
            color: aligned ? '#0F3D5E' : '#85C1E9',
            opacity: aligned ? 1 : 0.35,
          }}
        >
          <p className="font-display text-lg md:text-xl font-bold leading-snug">
            {statement}
          </p>
        </div>

        {/* Dense red camouflage pattern (neutralized under red acetate lens!) */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            opacity: aligned ? 0.12 : 0.92,
            backgroundImage:
              'repeating-linear-gradient(28deg, rgba(220,38,38,0.85) 0px, rgba(220,38,38,0.85) 6px, transparent 6px, transparent 11px), repeating-linear-gradient(-35deg, rgba(239,68,68,0.8) 0px, rgba(239,68,68,0.8) 5px, transparent 5px, transparent 10px)',
          }}
        />

        {/* Movable 3D Red Acetate Lens */}
        <div
          className="absolute top-3 bottom-3 w-52 -ml-26 rounded-xl border-4 border-[#991B1B] shadow-2xl pointer-events-none transition-transform duration-150"
          style={{
            left: `${lensX}%`,
            backgroundColor: 'rgba(220, 38, 38, 0.42)',
            boxShadow: '0 14px 28px rgba(0,0,0,0.45), inset 0 0 24px rgba(255,255,255,0.22)',
            transform: `rotateY(${(lensX - 50) * 0.25}deg)`,
          }}
        >
          <div className="absolute top-2 left-3 text-[10px] font-bold tracking-wider text-white/90 bg-red-900/80 px-2 py-0.5 rounded">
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
  const [tilt, setTilt] = useState(18); // Target: >= 78 degrees vertical
  const aligned = tilt >= 76;

  useEffect(() => {
    if (aligned && !decoded) onDecode();
  }, [aligned, decoded, onDecode]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <FlipVertical2 className="w-4 h-4 text-indigo-300" />
          Redressez le miroir face aux flèches de la carte du Sage
        </span>
        <span className="font-mono-nums text-amber-300">{tilt}° / 90°</span>
      </div>

      <div
        className="relative h-52 rounded-xl border-2 border-indigo-400/40 bg-[#111525] p-4 flex flex-col justify-between overflow-hidden"
        style={{ perspective: '800px' }}
      >
        {/* Vertical 3D Mirror Stand */}
        <div
          className="mx-auto w-4/5 h-24 rounded-t-xl border-4 border-amber-400/80 bg-gradient-to-b from-slate-200 to-slate-400 flex items-center justify-center px-4 shadow-xl transition-transform duration-150 origin-bottom"
          style={{
            transform: `rotateX(${90 - tilt}deg)`,
          }}
        >
          <p
            className="font-display text-center text-base font-bold text-indigo-950 transition-opacity"
            style={{ opacity: aligned ? 1 : 0.25 }}
          >
            {statement}
          </p>
        </div>

        {/* Flat Reversed Card with Arrows */}
        <div className="mx-auto w-4/5 h-16 rounded-lg bg-[#F5ECD7] border border-amber-700/40 flex flex-col items-center justify-center px-3">
          <div className="text-[10px] font-bold text-indigo-900 tracking-widest">
            ▲ ▲ ▲ CONTRE LE MIROIR ▲ ▲ ▲
          </div>
          <p
            className="font-semibold text-sm text-indigo-900/75 select-none"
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
        className="w-full accent-indigo-400 cursor-pointer"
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
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <Grid className="w-4 h-4 text-amber-400" />
          Superposez la grille SPY exactement sur les bords de la carte
        </span>
        <span className="font-mono-nums text-amber-300">
          {aligned ? DRAGON_INFO[hidingDragon].name.toUpperCase() : 'DÉCALAGE'}
        </span>
      </div>

      <div className="relative h-48 rounded-xl border-2 border-amber-500/40 bg-[#F5ECD7] flex items-center justify-center overflow-hidden">
        {/* Underlying scrambled letter matrix */}
        <div className="grid grid-cols-7 gap-2 p-4 bg-[#E7D8B6] rounded-lg border-2 border-slate-800/40 w-72">
          {gridCells.map((cell, i) => (
            <div
              key={i}
              className="h-6 flex items-center justify-center font-mono-nums font-bold text-sm text-slate-800"
            >
              {cell.char}
            </div>
          ))}
        </div>

        {/* Perforated Black SPY Grid Overlay */}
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
                  ? 'bg-transparent ring-2 ring-amber-400/90'
                  : 'bg-[#121624]/95'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label className="text-xs text-slate-300 space-y-1">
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
        <label className="text-xs text-slate-300 space-y-1">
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
 * TACTILE VIDEO-GAME MODE 1A: ROTATING 3D JADE SEAL RINGS (Citoyens)
 * ============================================================================ */
const TactileJadeSealStage: React.FC<{
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ statement, decoded, onDecode }) => {
  const [rings, setRings] = useState<[number, number, number]>([2, 4, 1]);
  const allZero = rings[0] === 0 && rings[1] === 0 && rings[2] === 0;

  useEffect(() => {
    if (allZero && !decoded) onDecode();
  }, [allZero, decoded, onDecode]);

  const rotateRing = (idx: 0 | 1 | 2) => {
    soundEngine.playStepTick();
    setRings((prev) => {
      const next = [...prev] as [number, number, number];
      next[idx] = (next[idx] + 1) % 6;
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <RotateCw className="w-4 h-4 text-emerald-400" />
          Cliquez sur les 3 anneaux de jade pour aligner les encoches dorées vers le haut
        </span>
        <span className="font-mono-nums text-emerald-300">
          {rings.filter((r) => r === 0).length} / 3 ALIGNÉS
        </span>
      </div>

      <div className="relative h-52 rounded-xl border border-emerald-400/30 bg-[#0F1524] flex items-center justify-center">
        {/* Top Alignment Marker */}
        <div className="absolute top-2 left-1/2 -translate-x-1/2 text-amber-400 font-bold text-xs">
          ▼ SCEAU IMPÉRIAL ▼
        </div>

        {/* Concentric interactive rings */}
        {[
          { idx: 0 as const, size: 176, color: '#065F46', border: '#10B981' },
          { idx: 1 as const, size: 124, color: '#991B1B', border: '#F87171' },
          { idx: 2 as const, size: 74, color: '#92400E', border: '#FACC15' },
        ].map((r) => {
          const deg = rings[r.idx] * 60;
          const aligned = rings[r.idx] === 0;
          return (
            <button
              key={r.idx}
              type="button"
              onClick={() => rotateRing(r.idx)}
              style={{
                width: r.size,
                height: r.size,
                backgroundColor: r.color,
                borderColor: aligned ? '#FDE047' : r.border,
                transform: `rotate(${deg}deg)`,
              }}
              className="absolute rounded-full border-4 transition-transform duration-200 shadow-xl cursor-pointer hover:brightness-110"
              aria-label={`Tourner l'anneau ${r.idx + 1}`}
            >
              {/* Gold alignment notch at top (0 deg) */}
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-amber-300 border-2 border-slate-950" />
            </button>
          );
        })}

        <div className="pointer-events-none z-10 text-[11px] font-bold text-amber-200">
          {allZero ? 'OUVERT' : 'TOURNER'}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * TACTILE VIDEO-GAME MODE 1B: CHARCOAL STONE RUBBING (Citoyens)
 * ============================================================================ */
const TactileInkRubbingStage: React.FC<{
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ statement, decoded, onDecode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);
  const revealedRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#3B3F54';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle stone grain
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 160; i++) {
      ctx.fillRect(
        Math.random() * canvas.width,
        Math.random() * canvas.height,
        3,
        3,
      );
    }
    ctx.fillStyle = '#CBD5E1';
    ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Frottez la stèle pour révéler la gravure...', canvas.width / 2, canvas.height / 2);
  }, []);

  const rubAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.buttons !== 1 && e.type !== 'pointerdown') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d')!;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.fill();

    revealedRef.current = Math.min(100, revealedRef.current + 3.5);
    setProgress(Math.round(revealedRef.current));
    if (revealedRef.current >= 68 && !decoded) {
      onDecode();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <Eraser className="w-4 h-4 text-amber-300" />
          Passez le pinceau sur la stèle de pierre pour révéler l’estampe
        </span>
        <span className="font-mono-nums text-amber-300">{progress}%</span>
      </div>

      <div className="relative h-44 rounded-xl overflow-hidden border-2 border-amber-500/40 bg-[#F5ECD7] flex items-center justify-center p-6 text-center">
        <p className="font-display text-lg font-bold text-slate-900 select-none">
          {statement}
        </p>
        <canvas
          ref={canvasRef}
          width={640}
          height={180}
          onPointerDown={rubAt}
          onPointerMove={rubAt}
          className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
        />
      </div>
    </div>
  );
};

/* ============================================================================
 * TACTILE VIDEO-GAME MODE 2: SAGE LANTERN MIRROR ASTROLABE (Le Sage)
 * ============================================================================ */
const TactileAstrolabeMirrorStage: React.FC<{
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ decoded, onDecode }) => {
  const [mirrorA, setMirrorA] = useState(15); // target: 42..48
  const [mirrorB, setMirrorB] = useState(72); // target: 42..48
  const hitA = Math.abs(mirrorA - 45) <= 5;
  const hitB = Math.abs(mirrorB - 45) <= 5;
  const solved = hitA && hitB;

  useEffect(() => {
    if (solved && !decoded) onDecode();
  }, [solved, decoded, onDecode]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <Sun className="w-4 h-4 text-amber-300" />
          Orientez les 2 miroirs de jade à 45° pour éclairer la Stèle de Vérité
        </span>
        <span className="font-mono-nums text-amber-300">
          {solved ? 'STÈLE ÉCLAIRÉE' : 'CALIBRAGE'}
        </span>
      </div>

      <div className="rounded-xl border border-indigo-400/35 bg-[#0F1424] p-3">
        <svg viewBox="0 0 420 150" className="w-full h-36">
          {/* Lantern Emitter (top-left) */}
          <circle cx="38" cy="36" r="14" fill="#DC2626" stroke="#FACC15" strokeWidth="2.5" />
          <text x="38" y="64" textAnchor="middle" fill="#FDE047" fontSize="9">
            LANTERNE
          </text>

          {/* Beam segment 1: Lantern -> Mirror A */}
          <line
            x1="52"
            y1="36"
            x2="145"
            y2="36"
            stroke="#FDE047"
            strokeWidth="4"
            strokeOpacity="0.9"
          />

          {/* Mirror A */}
          <g transform={`translate(145, 36) rotate(${mirrorA})`}>
            <rect
              x="-24"
              y="-4"
              width="48"
              height="8"
              rx="3"
              fill={hitA ? '#34D399' : '#94A3B8'}
              stroke="#FACC15"
              strokeWidth="2"
            />
          </g>

          {/* Beam segment 2: Mirror A -> Mirror B */}
          <line
            x1="145"
            y1="36"
            x2={hitA ? 145 : 145 + (mirrorA - 45) * 2.4}
            y2="112"
            stroke="#FDE047"
            strokeWidth="3.5"
            strokeOpacity={hitA ? 0.9 : 0.45}
            strokeDasharray={hitA ? undefined : '5 4'}
          />

          {/* Mirror B */}
          <g transform={`translate(145, 112) rotate(${-mirrorB})`}>
            <rect
              x="-24"
              y="-4"
              width="48"
              height="8"
              rx="3"
              fill={hitB ? '#34D399' : '#94A3B8'}
              stroke="#FACC15"
              strokeWidth="2"
            />
          </g>

          {/* Beam segment 3: Mirror B -> Stele */}
          {hitA && (
            <line
              x1="145"
              y1="112"
              x2="365"
              y2={hitB ? 112 : 112 + (mirrorB - 45) * 1.8}
              stroke="#FDE047"
              strokeWidth="4"
              strokeOpacity={hitB ? 0.95 : 0.45}
            />
          )}

          {/* Truth Stele */}
          <rect
            x="355"
            y="78"
            width="42"
            height="58"
            rx="6"
            fill={solved ? '#FACC15' : '#334155'}
            stroke="#FDE047"
            strokeWidth="2"
          />
          <text
            x="376"
            y="110"
            textAnchor="middle"
            fill={solved ? '#1E293B' : '#CBD5E1'}
            fontSize="10"
            fontWeight="bold"
          >
            VÉRITÉ
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label className="text-xs text-slate-300 space-y-1">
          <span>Miroir Nord ({mirrorA}°)</span>
          <input
            type="range"
            min={10}
            max={80}
            value={mirrorA}
            onChange={(e) => setMirrorA(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>
        <label className="text-xs text-slate-300 space-y-1">
          <span>Miroir Sud ({mirrorB}°)</span>
          <input
            type="range"
            min={10}
            max={80}
            value={mirrorB}
            onChange={(e) => setMirrorB(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>
      </div>
    </div>
  );
};

/* ============================================================================
 * TACTILE VIDEO-GAME MODE 3: SHADOW PUPPET LANTERN DISCS (L'Espion)
 * ============================================================================ */
const TactileShadowLanternStage: React.FC<{
  hidingDragon: DragonColor;
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ hidingDragon, decoded, onDecode }) => {
  const [rotOuter, setRotOuter] = useState(120);
  const [rotInner, setRotInner] = useState(240);
  const aligned =
    (rotOuter % 360 === 0 || rotOuter % 360 === 360) &&
    (rotInner % 360 === 0 || rotInner % 360 === 360);

  useEffect(() => {
    if (aligned && !decoded) onDecode();
  }, [aligned, decoded, onDecode]);

  const dragonInfo = DRAGON_INFO[hidingDragon];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-400" />
          Alignez les deux écrans d’ombres chinoises (0°) pour révéler le Dragon
        </span>
        <span className="font-mono-nums text-amber-300">
          {aligned ? dragonInfo.name.toUpperCase() : 'OMBRES BROUILLÉES'}
        </span>
      </div>

      <div className="relative h-48 rounded-xl border-2 border-amber-500/40 bg-[#1B1312] flex items-center justify-center overflow-hidden">
        {/* Glowing Dragon Silhouette */}
        <div
          className="w-28 h-28 rounded-full flex items-center justify-center font-display font-bold text-center text-sm px-2 border-4 transition-all duration-300"
          style={{
            backgroundColor: aligned ? dragonInfo.hex : '#292524',
            borderColor: aligned ? '#FDE047' : '#57534E',
            color: '#FFFFFF',
            opacity: aligned ? 1 : 0.25,
          }}
        >
          {aligned ? dragonInfo.name : '?'}
        </div>

        {/* Rotating Shadow Masks */}
        <div
          className="absolute w-40 h-40 rounded-full border-4 border-dashed border-amber-300/70 pointer-events-none transition-transform duration-150"
          style={{ transform: `rotate(${rotOuter}deg)` }}
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-amber-400" />
        </div>
        <div
          className="absolute w-32 h-32 rounded-full border-4 border-dotted border-red-400/80 pointer-events-none transition-transform duration-150"
          style={{ transform: `rotate(${rotInner}deg)` }}
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-red-400" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label className="text-xs text-slate-300 space-y-1">
          <span>Disque Extérieur ({rotOuter}°)</span>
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
        </label>
        <label className="text-xs text-slate-300 space-y-1">
          <span>Disque Intérieur ({rotInner}°)</span>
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
        </label>
      </div>
    </div>
  );
};
