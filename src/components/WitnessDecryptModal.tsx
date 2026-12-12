import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FlipVertical2,
  Grid,
  Grid3X3,
  Lightbulb,
  Palette,
  Puzzle,
  RotateCcw,
  RotateCw,
  Sparkles,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import puzzleBellTower from '../assets/images/puzzle_bell_tower_1797031002614.jpg';
import puzzleCanalSampan from '../assets/images/puzzle_canal_sampan_1797030979780.jpg';
import puzzleDragonParade from '../assets/images/puzzle_dragon_parade_1797030958222.jpg';
import puzzleGoldenJeweler from '../assets/images/puzzle_golden_jeweler_1797031005381.jpg';
import puzzleHarborJunk from '../assets/images/puzzle_harbor_junk_1797031004197.jpg';
import puzzleImperialTea from '../assets/images/puzzle_imperial_tea_1797030959114.jpg';
import puzzleJadePalace from '../assets/images/puzzle_jade_palace_1797030958273.jpg';
import puzzleLacquerFeast from '../assets/images/puzzle_lacquer_feast_1797030982176.jpg';
import puzzleLotusPavilion from '../assets/images/puzzle_lotus_pavilion_1797031003293.jpg';
import puzzleNightMarket from '../assets/images/puzzle_night_market_1797030979810.jpg';
import puzzleRickshawAlley from '../assets/images/puzzle_rickshaw_alley_1797030959051.jpg';
import puzzleSilkLaundry from '../assets/images/puzzle_silk_laundry_1797030979964.jpg';
import { soundEngine } from '../audio/soundEngine.ts';
import { voiceService } from '../audio/voiceService.ts';
import { DRAGON_INFO, WITNESSES } from '../game/constants.ts';
import { DecryptionMode, DragonColor, LocationId, WitnessClue } from '../game/types.ts';
import { WitnessPortrait } from './WitnessPortrait.tsx';

type CitizenPuzzleVariant = 'puzzle' | 'taquin' | 'logic' | 'lights' | 'pekidoku' | 'colorsort';

interface WitnessDecryptModalProps {
  witnessId: LocationId;
  clue: WitnessClue;
  initialMode: DecryptionMode;
  onSwitchMode: (mode: DecryptionMode) => void;
  onOpenNotebook?: (preferredTab?: 'grid' | 'notes') => void;
  onDecodedChange?: (decoded: boolean) => void;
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

function defaultCitizenPuzzle(witnessId: LocationId): CitizenPuzzleVariant {
  switch (witnessId) {
    case 'palais_jade':
      return 'taquin';
    case 'laverie':
      return 'pekidoku';
    case 'bijouterie':
      return 'colorsort';
    case 'salon_beaute':
      return 'lights';
    case 'port':
      return 'logic';
    case 'restaurant':
      return 'puzzle';
    default:
      return 'puzzle';
  }
}

export const WitnessDecryptModal: React.FC<WitnessDecryptModalProps> = ({
  witnessId,
  clue,
  initialMode,
  onSwitchMode,
  onOpenNotebook,
  onDecodedChange,
  onComplete,
}) => {
  const witness = WITNESSES[witnessId];
  const [mode, setMode] = useState<DecryptionMode>(initialMode);
  const [citizenPuzzle, setCitizenPuzzle] = useState<CitizenPuzzleVariant>(() =>
    defaultCitizenPuzzle(witnessId),
  );
  const [decoded, setDecoded] = useState(false);
  const [autoApply, setAutoApply] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(voiceService.speaking);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(voiceService.notice);
  const onDecodedChangeRef = useRef(onDecodedChange);
  onDecodedChangeRef.current = onDecodedChange;

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setCitizenPuzzle(defaultCitizenPuzzle(witnessId));
    setDecoded(false);
    onDecodedChangeRef.current?.(false);
  }, [witnessId]);

  useEffect(() => {
    const unsub = voiceService.subscribe(() => {
      setIsSpeaking(voiceService.speaking);
      setVoiceNotice(voiceService.notice);
    });
    return () => {
      unsub();
      voiceService.stop();
    };
  }, []);

  const markDecoded = () => {
    if (!decoded) {
      soundEngine.playDecodeSuccess();
      setDecoded(true);
      onDecodedChangeRef.current?.(true);
      if (!soundEngine.muted) {
        voiceService.speak(clue.rawStatement, witnessId);
      }
    }
  };

  const toggleVoiceRead = () => {
    if (isSpeaking) {
      voiceService.stop();
    } else {
      voiceService.speak(clue.rawStatement, witnessId, true);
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

    const seedKey = `${witnessId}:${clue.rawStatement}`;
    const puzzleTabs: Array<{ id: CitizenPuzzleVariant; label: string }> = [
      { id: 'puzzle', label: 'Puzzle' },
      { id: 'pekidoku', label: 'Pékidoku' },
      { id: 'colorsort', label: 'Tri Couleurs' },
      { id: 'logic', label: 'Éducation Dragon' },
      { id: 'taquin', label: 'Taquin' },
      { id: 'lights', label: 'Lanternes' },
    ];

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          {puzzleTabs.map((pt) => (
            <button
              key={pt.id}
              type="button"
              onClick={() => setCitizenPuzzle(pt.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                citizenPuzzle === pt.id
                  ? 'bg-amber-400 text-[#291410] border-amber-200 shadow'
                  : 'bg-[#1D0B08] text-amber-200/80 border-amber-500/25 hover:border-amber-400/60'
              }`}
            >
              {pt.label}
            </button>
          ))}
        </div>

        {citizenPuzzle === 'puzzle' && (
          <TactilePicturePuzzleStage
            witnessId={witnessId}
            seedKey={seedKey}
            decoded={decoded}
            onDecode={markDecoded}
          />
        )}
        {citizenPuzzle === 'taquin' && (
          <TactileSlidingTaquinStage seedKey={seedKey} decoded={decoded} onDecode={markDecoded} />
        )}
        {citizenPuzzle === 'logic' && (
          <TactileLogicSequenceStage seedKey={seedKey} decoded={decoded} onDecode={markDecoded} />
        )}
        {citizenPuzzle === 'lights' && (
          <TactileLightsOutLanternsStage seedKey={seedKey} decoded={decoded} onDecode={markDecoded} />
        )}
        {citizenPuzzle === 'pekidoku' && (
          <TactilePekidokuStage seedKey={seedKey} decoded={decoded} onDecode={markDecoded} />
        )}
        {citizenPuzzle === 'colorsort' && (
          <TactileColorSortStage seedKey={seedKey} decoded={decoded} onDecode={markDecoded} />
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-start sm:items-center justify-center bg-[#1A0B08]/88 p-3 sm:p-4 overflow-y-auto pekin-scroll">
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-amber-400/55 bg-[#291410] shadow-2xl my-auto">
        {/* Header with Illustrated BD Witness Portrait */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-amber-500/25 bg-[#381B14]">
          <div className="flex items-center gap-3.5 min-w-0">
            <WitnessPortrait witnessId={witnessId} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-300">
                <span>{witness.locationName}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{witness.roleDescription}</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFF3D6] truncate">
                Interrogatoire de {witness.witnessName}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenNotebook && (
              <button
                type="button"
                onClick={() => onOpenNotebook(decoded ? 'notes' : 'grid')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/45 text-xs font-bold text-amber-100 cursor-pointer shadow"
                title="Consulter mes indices et suspects sans quitter l'interrogatoire"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                <span>Carnet</span>
              </button>
            )}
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
                Moderne (Énigmes)
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Decoder Stage */}
        <div className="p-5 sm:p-6 space-y-5">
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

          {/* Decoded statement reveal with witness speech bubble & voice synthesis */}
          <div
            className={`rounded-xl p-4 transition-all ${
              decoded
                ? 'bd-paper'
                : 'border-2 border-amber-500/25 bg-[#1C0D0A] text-amber-100/80'
            }`}
          >
            {decoded ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                <WitnessPortrait witnessId={witnessId} size="sm" className="hidden sm:block" />
                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Témoignage consigné dans votre carnet</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {onOpenNotebook && (
                        <button
                          type="button"
                          onClick={() => onOpenNotebook('notes')}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/45 text-amber-100 text-xs font-bold shadow cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                          <span>Consulter mon Carnet</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={toggleVoiceRead}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#D93829] hover:bg-[#B91C1C] text-white text-xs font-bold shadow cursor-pointer"
                      >
                        {isSpeaking ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5" />
                            <span>Arrêter la voix</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Écouter le témoin</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="font-display text-lg sm:text-xl font-bold text-[#3A1810]">
                    « {clue.rawStatement} »
                  </p>
                  {voiceNotice && (
                    <p className="text-[11px] font-semibold text-[#9A3412] leading-snug">
                      {voiceNotice}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm">
                Résolvez l’épreuve ci-dessus pour révéler et entendre la déclaration secrète de{' '}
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
                onClick={() => {
                  voiceService.stop();
                  onComplete(autoApply);
                }}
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
 * CLASSIC MODE 1: RED ACETATE LOUPE DECODER (Citoyens)
 * Upgraded: Ornate parchment seal card + carved teak & brass ruby lens magnifier
 * ============================================================================ */
const ClassicRedDecoderStage: React.FC<{
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ statement, decoded, onDecode }) => {
  const [lensX, setLensX] = useState(16);
  const aligned = Math.abs(lensX - 50) <= 12;

  useEffect(() => {
    if (aligned && !decoded) {
      onDecode();
    }
  }, [aligned, decoded, onDecode]);

  const moveFromClient = (el: HTMLDivElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    const pct = Math.max(12, Math.min(88, ((clientX - rect.left) / rect.width) * 100));
    setLensX(pct);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Eye className="w-4 h-4 text-red-400" />
          Glissez la loupe en acétate rouge au centre de la carte de Pékin
        </span>
        <span className="font-mono-nums text-amber-300">
          {aligned ? 'FILTRE ALIGNÉ' : 'CAMOUFLAGE ACTIF'}
        </span>
      </div>

      <div
        className="relative h-56 rounded-xl overflow-hidden border-[3px] border-[#92400E] bg-gradient-to-br from-[#FFF9EA] via-[#FDECC8] to-[#F3D19C] select-none cursor-ew-resize shadow-[inset_0_2px_18px_rgba(120,53,15,0.28)]"
        style={{ perspective: '950px' }}
        onPointerMove={(e) => {
          if (e.buttons !== 1) return;
          moveFromClient(e.currentTarget, e.clientX);
        }}
        onClick={(e) => moveFromClient(e.currentTarget, e.clientX)}
      >
        {/* Double Chinese border corner filigree */}
        <div className="absolute inset-2.5 rounded-lg border-2 border-[#B91C1C]/35 pointer-events-none" />
        <div className="absolute inset-4 rounded border border-[#D97706]/40 pointer-events-none" />
        <div className="absolute top-3 left-4 text-[10px] font-bold tracking-widest text-[#991B1B]/75 pointer-events-none">
          龍 · ARCHIVE DE PÉKIN
        </div>
        <div className="absolute top-3 right-4 px-2 py-0.5 rounded bg-[#991B1B] text-[#FEF3C7] text-[10px] font-bold tracking-widest pointer-events-none">
          CONFIDENTIEL
        </div>

        {/* Secret cyan/indigo text hidden beneath dense crimson interference */}
        <div
          className="absolute inset-0 flex items-center justify-center px-12 text-center transition-all duration-200"
          style={{
            color: aligned ? '#0C3B5E' : '#93C5FD',
            opacity: aligned ? 1 : 0.25,
            filter: aligned ? 'none' : 'blur(0.8px)',
          }}
        >
          <p className="font-display text-lg md:text-xl font-bold leading-snug drop-shadow-sm">
            {statement}
          </p>
        </div>

        {/* Rich optical crimson interference weave */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            opacity: aligned ? 0.08 : 0.92,
            backgroundImage:
              'repeating-linear-gradient(24deg, rgba(220,38,38,0.88) 0px, rgba(220,38,38,0.88) 6px, transparent 6px, transparent 11px), repeating-linear-gradient(-30deg, rgba(239,68,68,0.82) 0px, rgba(239,68,68,0.82) 5px, transparent 5px, transparent 10px), radial-gradient(circle at 20% 50%, rgba(185,28,28,0.18), transparent 60%)',
          }}
        />

        {/* Carved Wood & Brass Ruby Acetate Magnifier */}
        <div
          className="absolute top-4 bottom-8 w-52 -ml-26 pointer-events-none transition-transform duration-100"
          style={{
            left: `${lensX}%`,
            transform: `rotateY(${(lensX - 50) * 0.22}deg)`,
          }}
        >
          {/* Ornate brass & rosewood bezel */}
          <div
            className="w-full h-full rounded-2xl border-[5px] border-[#78350F] ring-2 ring-[#F59E0B] relative overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, rgba(220,38,38,0.52) 0%, rgba(185,28,28,0.38) 55%, rgba(254,202,202,0.34) 100%)',
              boxShadow:
                '0 16px 32px rgba(28,12,8,0.55), inset 0 0 24px rgba(254,243,199,0.32)',
            }}
          >
            {/* Glass specular streak */}
            <div
              className="absolute -top-6 -left-6 w-24 h-56 rotate-12 pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)',
              }}
            />
            <div className="absolute top-2 left-2.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-amber-100 bg-[#5C1E12]/90 px-2.5 py-0.5 rounded border border-amber-300/60">
              <span>VERRE RUBIS</span>
            </div>
            {/* Corner brass rivets */}
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-300 border border-[#451A03]" />
            <span className="absolute bottom-1.5 left-1.5 w-2 h-2 rounded-full bg-amber-300 border border-[#451A03]" />
            <span className="absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-300 border border-[#451A03]" />
          </div>
          {/* Turned Rosewood Handle */}
          <div className="mx-auto w-7 h-9 -mt-1 rounded-b-xl bg-gradient-to-r from-[#451A03] via-[#92400E] to-[#451A03] border-2 border-[#F59E0B]/70 shadow-lg" />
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
 * CLASSIC MODE 2: VERTICAL BRONZE & JADE MIRROR DECODER (Le Sage)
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
          Redressez le miroir de bronze du Temple pour lire le reflet du Sage
        </span>
        <span className="font-mono-nums text-amber-300">{tilt}° / 90°</span>
      </div>

      <div
        className="relative h-60 rounded-xl border-2 border-amber-500/60 bg-gradient-to-b from-[#2A1410] via-[#3A1912] to-[#1D0B08] p-4 flex flex-col justify-between overflow-hidden shadow-inner"
        style={{ perspective: '900px' }}
      >
        {/* Subtle temple incense glow */}
        <div
          className="absolute inset-x-0 top-0 h-28 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 25%, rgba(250,204,21,0.22), transparent 68%)',
          }}
        />

        {/* Ornate Gilded Bronze & Jade Vertical Mirror Stand */}
        <div className="relative mx-auto w-[86%] flex flex-col items-center">
          <div
            className="w-full h-28 rounded-t-3xl border-[5px] border-[#D97706] ring-2 ring-[#FDE047]/70 flex items-center justify-center px-5 shadow-[0_14px_30px_rgba(0,0,0,0.55)] transition-transform duration-150 origin-bottom relative overflow-hidden"
            style={{
              background:
                'linear-gradient(145deg, #FFFBEB 0%, #E2E8F0 45%, #F8FAFC 65%, #CBD5E1 100%)',
              transform: `rotateX(${90 - tilt}deg)`,
            }}
          >
            {/* Mirror edge jade cabochons */}
            <span className="absolute top-1.5 left-1/2 -translate-x-1/2 w-5 h-2.5 rounded-full bg-emerald-600 border border-[#064E3B]" />
            <p
              className="font-display text-center text-base sm:text-lg font-bold text-[#2D120B] transition-opacity"
              style={{ opacity: aligned ? 1 : 0.22 }}
            >
              {statement}
            </p>
          </div>
          {/* Carved Brass Hinge Pedestal */}
          <div className="w-4/5 h-2.5 rounded-full bg-gradient-to-r from-[#78350F] via-[#F59E0B] to-[#78350F] border border-[#0F172A]" />
        </div>

        {/* Reversed Parchment Card on the Table */}
        <div className="mx-auto w-[86%] h-18 rounded-xl bg-gradient-to-b from-[#FFF6DF] to-[#F5DCAB] border-2 border-[#92400E] flex flex-col items-center justify-center px-4 shadow-lg relative">
          <div className="text-[10px] font-bold text-[#991B1B] tracking-widest">
            ▲ ▲ ▲ PAROLE INVERSÉE DU SAGE ▲ ▲ ▲
          </div>
          <p
            className="font-bold text-sm text-[#4A180E]/80 select-none text-center truncate max-w-full"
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
 * CLASSIC MODE 3: SPY GOLD-FILIGREE STENCIL GRID (L'Espion)
 * ============================================================================ */
const ClassicSpyGridStage: React.FC<{
  hidingDragon: DragonColor;
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ hidingDragon, decoded, onDecode }) => {
  const [offsetX, setOffsetX] = useState(-38);
  const [angle, setAngle] = useState(-16);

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
          Alignez la grille SPY laquée sur la matrice secrète (glissez ou réglez)
        </span>
        <span className="font-mono-nums text-amber-300">
          {aligned ? DRAGON_INFO[hidingDragon].name.toUpperCase() : 'DÉCALAGE'}
        </span>
      </div>

      <div
        className="relative h-60 rounded-xl border-2 border-amber-500/60 bg-gradient-to-b from-[#331710] to-[#1D0B08] flex items-center justify-center overflow-hidden cursor-ew-resize select-none"
        onPointerMove={(e) => {
          if (e.buttons !== 1) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width - 0.5) * 120;
          setOffsetX(Math.max(-60, Math.min(60, Math.round(relX))));
        }}
      >
        {/* Underlying Scrambled Parchment Letter Matrix (exact 5x7 cell layout) */}
        <div className="grid grid-cols-7 gap-2 p-4 bg-gradient-to-br from-[#FFF8E6] to-[#F7D99E] rounded-xl border-[3px] border-[#78350F] w-80 shadow-xl">
          {gridCells.map((cell, i) => (
            <div
              key={i}
              className="h-6 flex items-center justify-center font-mono-nums font-bold text-sm leading-none text-[#3A1810]"
            >
              {cell.char}
            </div>
          ))}
        </div>

        {/* Perforated Lacquered Rosewood & Brass SPY Card (identical 5x7 geometry; footer outside flow so holes align pixel-for-pixel!) */}
        <div
          className="absolute grid grid-cols-7 gap-2 p-4 rounded-xl border-[3px] border-[#F59E0B] w-80 shadow-2xl pointer-events-none transition-transform duration-100"
          style={{
            transform: `translateX(${offsetX}px) rotate(${angle}deg)`,
          }}
        >
          {gridCells.map((cell, i) => (
            <div
              key={i}
              className={`h-6 rounded flex items-center justify-center ${
                cell.isHole
                  ? aligned
                    ? 'bg-transparent ring-2 ring-[#FDE047] shadow-[inset_0_0_8px_rgba(250,204,21,0.7)]'
                    : 'bg-transparent ring-2 ring-amber-400/80'
                  : 'bg-[#29120D]/96 border border-amber-700/30'
              }`}
            />
          ))}
          <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-0.5 text-[9px] font-bold tracking-[0.22em] text-amber-300 bg-[#1D0B08] border border-amber-500/40 rounded">
            GRILLE IMPÉRIALE · S.P.Y.
          </div>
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
            className="w-full accent-amber-400 cursor-pointer"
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
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
};

/* ============================================================================
 * MODERN MODE 1: TAQUIN IMPÉRIAL 3x3 (Palais & Port)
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
 * MODERN MODE 2: SERRURE LOGIQUE DU DRAGON (4 variants vérifiés)
 * ============================================================================ */
export interface LogicRowSpec {
  id: string;
  hint: string;
  items: Array<{ label: string; colorHex?: string }>;
  options: Array<{ label: string; colorHex?: string }>;
  answerIndex: number;
}

export function buildLogicRows(seed: number): LogicRowSpec[] {
  const s = Math.abs(seed);

  const row1Choices: LogicRowSpec[] = [
    {
      id: 'loshu_1',
      hint: 'Carré Lo Shu : la somme des 3 sceaux vaut 15',
      items: [{ label: '4' }, { label: '9' }, { label: '?' }],
      options: [{ label: '2' }, { label: '3' }, { label: '5' }, { label: '7' }],
      answerIndex: 0,
    },
    {
      id: 'loshu_2',
      hint: 'Carré Lo Shu : la somme des 3 sceaux vaut 15',
      items: [{ label: '8' }, { label: '1' }, { label: '?' }],
      options: [{ label: '4' }, { label: '6' }, { label: '5' }, { label: '9' }],
      answerIndex: 1,
    },
    {
      id: 'loshu_3',
      hint: 'Carré Lo Shu : la somme des 3 sceaux vaut 15',
      items: [{ label: '6' }, { label: '7' }, { label: '?' }],
      options: [{ label: '2' }, { label: '3' }, { label: '4' }, { label: '8' }],
      answerIndex: 0,
    },
    {
      id: 'loshu_4',
      hint: 'Carré Lo Shu : la somme des 3 sceaux vaut 15',
      items: [{ label: '3' }, { label: '5' }, { label: '?' }],
      options: [{ label: '4' }, { label: '6' }, { label: '8' }, { label: '7' }],
      answerIndex: 3,
    },
    {
      id: 'loshu_5',
      hint: 'Carré Lo Shu : la somme des 3 sceaux vaut 15',
      items: [{ label: '2' }, { label: '7' }, { label: '?' }],
      options: [{ label: '4' }, { label: '5' }, { label: '6' }, { label: '9' }],
      answerIndex: 2,
    },
    {
      id: 'triade_24',
      hint: 'Trio du Palais : produit des deux premiers = résultat',
      items: [{ label: '3' }, { label: '8' }, { label: '?' }],
      options: [{ label: '11' }, { label: '18' }, { label: '24' }, { label: '27' }],
      answerIndex: 2,
    },
    {
      id: 'balance_20',
      hint: 'Balance du Marchand : la somme des 3 poids vaut 20',
      items: [{ label: '7' }, { label: '9' }, { label: '?' }],
      options: [{ label: '3' }, { label: '4' }, { label: '5' }, { label: '6' }],
      answerIndex: 1,
    },
    {
      id: 'trio_21',
      hint: 'Lanternes Impériales : somme exacte = 21',
      items: [{ label: '6' }, { label: '8' }, { label: '?' }],
      options: [{ label: '5' }, { label: '7' }, { label: '8' }, { label: '9' }],
      answerIndex: 1,
    },
  ];

  const row2Choices: LogicRowSpec[] = [
    {
      id: 'suite_p3',
      hint: 'Suite régulière (+3 à chaque lanterne)',
      items: [{ label: '2' }, { label: '5' }, { label: '8' }, { label: '?' }],
      options: [{ label: '10' }, { label: '11' }, { label: '12' }, { label: '14' }],
      answerIndex: 1,
    },
    {
      id: 'suite_p4',
      hint: 'Suite régulière (+4 à chaque lanterne)',
      items: [{ label: '3' }, { label: '7' }, { label: '11' }, { label: '?' }],
      options: [{ label: '13' }, { label: '14' }, { label: '15' }, { label: '16' }],
      answerIndex: 2,
    },
    {
      id: 'suite_m4',
      hint: 'Suite décroissante (-4 à chaque étape)',
      items: [{ label: '19' }, { label: '15' }, { label: '11' }, { label: '?' }],
      options: [{ label: '6' }, { label: '7' }, { label: '8' }, { label: '9' }],
      answerIndex: 1,
    },
    {
      id: 'suite_x2',
      hint: 'Doublement impérial (×2 à chaque pas)',
      items: [{ label: '2' }, { label: '4' }, { label: '8' }, { label: '?' }],
      options: [{ label: '10' }, { label: '12' }, { label: '16' }, { label: '18' }],
      answerIndex: 2,
    },
    {
      id: 'suite_fib',
      hint: 'Suite du Sage : chaque chiffre = somme des 2 précédents',
      items: [{ label: '2' }, { label: '3' }, { label: '5' }, { label: '8' }, { label: '?' }],
      options: [{ label: '11' }, { label: '12' }, { label: '13' }, { label: '15' }],
      answerIndex: 2,
    },
    {
      id: 'suite_sq',
      hint: 'Pas des Tuiles : écart grandissant (+2, +4, +6…)',
      items: [{ label: '1' }, { label: '3' }, { label: '7' }, { label: '?' }],
      options: [{ label: '11' }, { label: '12' }, { label: '13' }, { label: '15' }],
      answerIndex: 2,
    },
    {
      id: 'suite_p5',
      hint: 'Carillon du Temple (+5 à chaque coup)',
      items: [{ label: '4' }, { label: '9' }, { label: '14' }, { label: '?' }],
      options: [{ label: '17' }, { label: '18' }, { label: '19' }, { label: '21' }],
      answerIndex: 2,
    },
    {
      id: 'suite_alt',
      hint: 'Alternance du Dragon (+5, puis -2, +5, puis -2)',
      items: [{ label: '6' }, { label: '11' }, { label: '9' }, { label: '14' }, { label: '?' }],
      options: [{ label: '10' }, { label: '12' }, { label: '16' }, { label: '19' }],
      answerIndex: 1,
    },
  ];

  const seals = [
    { label: '龍', colorHex: '#D93829' },
    { label: '玉', colorHex: '#0F766E' },
    { label: '火', colorHex: '#D97706' },
    { label: '風', colorHex: '#2563EB' },
  ];

  const row3Choices: LogicRowSpec[] = [
    {
      id: 'cycle_1',
      hint: 'Cycle impérial des 3 éléments (龍 · 玉 · 火)',
      items: [seals[0], seals[1], seals[2], seals[0], { label: '?' }],
      options: [seals[0], seals[1], seals[2], seals[3]],
      answerIndex: 1,
    },
    {
      id: 'mirror_1',
      hint: 'Miroir symétrique du temple',
      items: [seals[1], seals[2], seals[3], seals[2], { label: '?' }],
      options: [seals[0], seals[1], seals[2], seals[3]],
      answerIndex: 1,
    },
    {
      id: 'cycle_2',
      hint: 'Ronde des 3 éléments (火 · 龍 · 風)',
      items: [seals[2], seals[0], seals[3], seals[2], seals[0], { label: '?' }],
      options: [seals[0], seals[1], seals[2], seals[3]],
      answerIndex: 3,
    },
    {
      id: 'mirror_2',
      hint: 'Miroir du Pavillon de Jade',
      items: [seals[0], seals[3], seals[1], seals[3], { label: '?' }],
      options: [seals[0], seals[1], seals[2], seals[3]],
      answerIndex: 0,
    },
    {
      id: 'pairs_1',
      hint: 'Sceaux jumeaux par paires (玉 玉 · 火 火 · 龍 ?)',
      items: [seals[1], seals[1], seals[2], seals[2], seals[0], { label: '?' }],
      options: [seals[0], seals[1], seals[2], seals[3]],
      answerIndex: 0,
    },
    {
      id: 'quad_1',
      hint: 'Garde des Quatre Vents (quel sceau manque à la lignée ?)',
      items: [seals[3], seals[0], seals[1], { label: '?' }],
      options: [seals[0], seals[1], seals[2], seals[3]],
      answerIndex: 2,
    },
    {
      id: 'alt_seals',
      hint: 'Alternance Vent et Jade (風 · 玉 · 風 · 玉 · ?)',
      items: [seals[3], seals[1], seals[3], seals[1], { label: '?' }],
      options: [seals[0], seals[1], seals[2], seals[3]],
      answerIndex: 3,
    },
  ];

  const r1 = row1Choices[s % row1Choices.length];
  const r2 = row2Choices[Math.floor(s / 7) % row2Choices.length];
  const r3 = row3Choices[Math.floor(s / 13) % row3Choices.length];
  return [r1, r2, r3];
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
 * MODERN MODE 3: ÉCHIQUIER DES LANTERNES 3x3 (Lights-Out)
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
 * MODERN MODE 4: ASTROLABE OPTIQUE DU SAGE (Temple)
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
 * MODERN MODE 5: CADRAN DES QUATRE DRAGONS COUPLE (L'Espion) + INDICE BFS
 * ============================================================================ */
export function applySpyDialMove(
  rings: [number, number, number],
  ringIdx: 0 | 1 | 2,
  dir: 1 | -1,
): [number, number, number] {
  const [r0, r1, r2] = rings;
  if (ringIdx === 0) {
    return [(r0 + dir + 6) % 6, (r1 + dir + 6) % 6, r2];
  }
  if (ringIdx === 1) {
    return [r0, (r1 + dir + 6) % 6, (r2 + dir * 2 + 12) % 6];
  }
  return [(r0 + dir * 2 + 12) % 6, r1, (r2 + dir + 6) % 6];
}

export function findSpyDialHintMove(
  start: [number, number, number],
): { ringIdx: 0 | 1 | 2; dir: 1 | -1; remainingMoves: number } | null {
  if (start[0] === 0 && start[1] === 0 && start[2] === 0) return null;
  const encode = (s: [number, number, number]) => `${s[0]},${s[1]},${s[2]}`;
  const moves: Array<{ ringIdx: 0 | 1 | 2; dir: 1 | -1 }> = [
    { ringIdx: 0, dir: 1 },
    { ringIdx: 0, dir: -1 },
    { ringIdx: 1, dir: 1 },
    { ringIdx: 1, dir: -1 },
    { ringIdx: 2, dir: 1 },
    { ringIdx: 2, dir: -1 },
  ];

  const queue: Array<{
    state: [number, number, number];
    firstMove: { ringIdx: 0 | 1 | 2; dir: 1 | -1 } | null;
    depth: number;
  }> = [{ state: start, firstMove: null, depth: 0 }];
  const visited = new Set<string>([encode(start)]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.state[0] === 0 && cur.state[1] === 0 && cur.state[2] === 0 && cur.firstMove) {
      return { ...cur.firstMove, remainingMoves: cur.depth };
    }
    for (const m of moves) {
      const next = applySpyDialMove(cur.state, m.ringIdx, m.dir);
      const key = encode(next);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({
          state: next,
          firstMove: cur.firstMove ?? m,
          depth: cur.depth + 1,
        });
      }
    }
  }
  return null;
}

export function createSolvableSpyDial(seed: number): [number, number, number] {
  let state: [number, number, number] = [0, 0, 0];
  let rng = seed || 17;
  const moves: Array<[number, number, number]> = [
    [1, 1, 0],
    [0, 1, 2],
    [2, 0, 1],
    [5, 5, 0],
    [0, 5, 4],
    [4, 0, 5],
  ];
  for (let i = 0; i < 6; i++) {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    const m = moves[rng % moves.length];
    state = [
      (state[0] + m[0]) % 6,
      (state[1] + m[1]) % 6,
      (state[2] + m[2]) % 6,
    ];
  }
  if (state[0] === 0 && state[1] === 0 && state[2] === 0) {
    state = [1, 2, 2];
  }
  return state;
}

const TactileShadowLanternStage: React.FC<{
  hidingDragon: DragonColor;
  statement: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ hidingDragon, statement, decoded, onDecode }) => {
  const initialRings = useMemo(
    () => createSolvableSpyDial(hashSeed(`${hidingDragon}:${statement}`)),
    [hidingDragon, statement],
  );
  const [rings, setRings] = useState<[number, number, number]>(initialRings);
  const [moves, setMoves] = useState(0);
  const [hintMove, setHintMove] = useState<{
    ringIdx: 0 | 1 | 2;
    dir: 1 | -1;
    remainingMoves: number;
  } | null>(null);

  useEffect(() => {
    setRings(initialRings);
    setMoves(0);
    setHintMove(null);
  }, [initialRings]);

  const aligned = rings[0] === 0 && rings[1] === 0 && rings[2] === 0;

  useEffect(() => {
    if (aligned && !decoded) onDecode();
  }, [aligned, decoded, onDecode]);

  const dragonInfo = DRAGON_INFO[hidingDragon];

  const turnRing = (ringIdx: 0 | 1 | 2, dir: 1 | -1) => {
    if (aligned) return;
    soundEngine.playStepTick();
    setHintMove(null);
    setRings((curr) => applySpyDialMove(curr, ringIdx, dir));
    setMoves((m) => m + 1);
  };

  const ringConfigs: Array<{
    idx: 0 | 1 | 2;
    label: string;
    coupling: string;
    accent: string;
  }> = [
    {
      idx: 0,
      label: 'Anneau Extérieur',
      coupling: 'Entraîne le Médian (×1)',
      accent: 'border-amber-400 text-amber-200',
    },
    {
      idx: 1,
      label: 'Anneau Médian',
      coupling: 'Entraîne l’Intérieur (×2)',
      accent: 'border-red-400 text-red-200',
    },
    {
      idx: 2,
      label: 'Anneau Intérieur',
      coupling: 'Entraîne l’Extérieur (×2)',
      accent: 'border-emerald-400 text-emerald-200',
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-400" />
          Cadran des Quatre Dragons : alignez les 3 repères sur 0° (engrenages couplés)
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono-nums text-amber-300">
            {aligned
              ? dragonInfo.name.toUpperCase()
              : `${moves} coup${moves > 1 ? 's' : ''}`}
          </span>
          {!aligned && (
            <button
              type="button"
              onClick={() => setHintMove(findSpyDialHintMove(rings))}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0F766E]/80 hover:bg-[#0F766E] border border-emerald-400/50 text-[11px] text-emerald-100 cursor-pointer"
              title="Suggérer le prochain meilleur coup"
            >
              <Lightbulb className="w-3 h-3" />
              <span>Indice</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setRings(initialRings);
              setMoves(0);
              setHintMove(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3C1C14] border border-amber-400/35 text-[11px] text-amber-200 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réinitialiser</span>
          </button>
        </div>
      </div>

      {hintMove && !aligned && (
        <div className="text-xs font-bold text-emerald-200 bg-[#0F3D35]/75 border border-emerald-400/45 rounded-lg px-3 py-1.5">
          Conseil ({hintMove.remainingMoves} coup{hintMove.remainingMoves > 1 ? 's' : ''} restant
          {hintMove.remainingMoves > 1 ? 's' : ''}) : tournez{' '}
          <strong className="text-amber-300">{ringConfigs[hintMove.ringIdx].label}</strong> de{' '}
          <strong className="text-amber-300">{hintMove.dir === 1 ? '+60°' : '-60°'}</strong>.
        </div>
      )}

      <div className="relative h-52 rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] flex items-center justify-center overflow-hidden">
        <div className="absolute top-2 px-2 py-0.5 rounded bg-[#1A0A07] border border-amber-400/50 text-[10px] font-bold text-amber-300">
          ▼ CIBLE 0° ▼
        </div>

        <div
          className="w-24 h-24 rounded-full flex items-center justify-center font-display font-bold text-center text-xs px-2 border-4 transition-all duration-300 shadow-xl"
          style={{
            backgroundColor: aligned ? dragonInfo.hex : '#3D1E17',
            borderColor: aligned ? '#FDE047' : '#78350F',
            color: '#FFFFFF',
            opacity: aligned ? 1 : 0.4,
          }}
        >
          {aligned ? dragonInfo.name : 'SCELLÉ'}
        </div>

        <div
          className={`absolute w-44 h-44 rounded-full border-4 pointer-events-none transition-transform duration-200 ${
            rings[0] === 0 ? 'border-amber-300' : 'border-amber-500/55 border-dashed'
          }`}
          style={{ transform: `rotate(${rings[0] * 60}deg)` }}
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-amber-300 border-2 border-[#291410]" />
        </div>

        <div
          className={`absolute w-36 h-36 rounded-full border-4 pointer-events-none transition-transform duration-200 ${
            rings[1] === 0 ? 'border-red-300' : 'border-red-400/65 border-dotted'
          }`}
          style={{ transform: `rotate(${rings[1] * 60}deg)` }}
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-red-400 border-2 border-[#291410]" />
        </div>

        <div
          className={`absolute w-28 h-28 rounded-full border-4 pointer-events-none transition-transform duration-200 ${
            rings[2] === 0 ? 'border-emerald-300' : 'border-emerald-400/65 border-dashed'
          }`}
          style={{ transform: `rotate(${rings[2] * 60}deg)` }}
        >
          <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#291410]" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {ringConfigs.map((cfg) => {
          const deg = rings[cfg.idx] * 60;
          const isZero = rings[cfg.idx] === 0;
          const isHintMinus = hintMove?.ringIdx === cfg.idx && hintMove.dir === -1;
          const isHintPlus = hintMove?.ringIdx === cfg.idx && hintMove.dir === 1;
          return (
            <div
              key={cfg.idx}
              className={`rounded-xl border p-2.5 bg-[#1D0B07]/90 space-y-1.5 ${
                isZero ? 'border-emerald-400/70' : 'border-amber-500/30'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={cfg.accent.split(' ')[1]}>{cfg.label}</span>
                <span className="font-mono-nums text-amber-200">
                  {deg}°{isZero ? ' ✓' : ''}
                </span>
              </div>
              <div className="text-[10px] text-amber-100/70">{cfg.coupling}</div>
              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  disabled={aligned}
                  onClick={() => turnRing(cfg.idx, -1)}
                  className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border text-[11px] font-bold text-[#FFF3D6] cursor-pointer disabled:opacity-45 ${
                    isHintMinus
                      ? 'bg-emerald-700 border-emerald-300 ring-2 ring-emerald-300'
                      : 'bg-[#4B2318] hover:bg-[#5E2C1E] border-amber-400/30'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>-60°</span>
                </button>
                <button
                  type="button"
                  disabled={aligned}
                  onClick={() => turnRing(cfg.idx, 1)}
                  className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border text-[11px] font-bold text-[#FFF3D6] cursor-pointer disabled:opacity-45 ${
                    isHintPlus
                      ? 'bg-emerald-700 border-emerald-300 ring-2 ring-emerald-300'
                      : 'bg-[#4B2318] hover:bg-[#5E2C1E] border-amber-400/30'
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                  <span>+60°</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * MODERN MODE 6: PÉKIDOKU 4x4 (Assimilé Meowdoku — Pavillons & Sceaux Chinois)
 * ============================================================================ */
const PEKIDOKU_SIGILS: Record<number, { kanji: string; name: string; bg: string }> = {
  1: { kanji: '龍', name: 'Dragon', bg: '#B91C1C' },
  2: { kanji: '玉', name: 'Jade', bg: '#0F766E' },
  3: { kanji: '金', name: 'Or', bg: '#B45309' },
  4: { kanji: '蓮', name: 'Lotus', bg: '#7E22CE' },
};

const PEKIDOKU_PATTERNS: Array<{ solution: number[]; givens: boolean[] }> = [
  {
    solution: [
      1, 2, 3, 4,
      3, 4, 1, 2,
      2, 1, 4, 3,
      4, 3, 2, 1,
    ],
    givens: [
      true, false, true, false,
      false, true, false, true,
      true, false, true, false,
      false, true, false, true,
    ],
  },
  {
    solution: [
      2, 4, 1, 3,
      1, 3, 2, 4,
      4, 2, 3, 1,
      3, 1, 4, 2,
    ],
    givens: [
      true, true, false, false,
      false, false, true, true,
      true, false, true, false,
      false, true, false, true,
    ],
  },
  {
    solution: [
      4, 1, 2, 3,
      2, 3, 4, 1,
      1, 4, 3, 2,
      3, 2, 1, 4,
    ],
    givens: [
      false, true, true, false,
      true, false, false, true,
      false, true, true, false,
      true, false, false, true,
    ],
  },
  {
    solution: [
      3, 1, 4, 2,
      2, 4, 3, 1,
      1, 3, 2, 4,
      4, 2, 1, 3,
    ],
    givens: [
      true, false, false, true,
      false, true, true, false,
      true, false, false, true,
      false, true, true, false,
    ],
  },
];

export function buildPekidokuPuzzle(seed: number): {
  initial: (number | null)[];
  solution: number[];
  fixed: boolean[];
} {
  const s = Math.abs(seed);
  const pat = PEKIDOKU_PATTERNS[s % PEKIDOKU_PATTERNS.length];
  const syms = [1, 2, 3, 4];
  for (let i = syms.length - 1; i > 0; i--) {
    const j = (s + i * 5) % (i + 1);
    const tmp = syms[i];
    syms[i] = syms[j];
    syms[j] = tmp;
  }
  const solution = pat.solution.map((v) => syms[v - 1]);
  const initial = solution.map((v, i) => (pat.givens[i] ? v : null));
  return { initial, solution, fixed: [...pat.givens] };
}

export function isPekidokuSolved(board: (number | null)[]): boolean {
  if (board.some((v) => v === null)) return false;
  for (let r = 0; r < 4; r++) {
    const rowSet = new Set([board[r * 4], board[r * 4 + 1], board[r * 4 + 2], board[r * 4 + 3]]);
    if (rowSet.size !== 4) return false;
  }
  for (let c = 0; c < 4; c++) {
    const colSet = new Set([board[c], board[c + 4], board[c + 8], board[c + 12]]);
    if (colSet.size !== 4) return false;
  }
  for (let br = 0; br < 2; br++) {
    for (let bc = 0; bc < 2; bc++) {
      const boxSet = new Set([
        board[br * 8 + bc * 2],
        board[br * 8 + bc * 2 + 1],
        board[br * 8 + 4 + bc * 2],
        board[br * 8 + 4 + bc * 2 + 1],
      ]);
      if (boxSet.size !== 4) return false;
    }
  }
  return true;
}

const TactilePekidokuStage: React.FC<{
  seedKey: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ seedKey, decoded, onDecode }) => {
  const puzzle = useMemo(() => buildPekidokuPuzzle(hashSeed(seedKey)), [seedKey]);
  const [board, setBoard] = useState<(number | null)[]>(puzzle.initial);
  const [selectedCell, setSelectedCell] = useState<number | null>(() => {
    const firstEmpty = puzzle.initial.findIndex((v) => v === null);
    return firstEmpty >= 0 ? firstEmpty : null;
  });

  useEffect(() => {
    setBoard(puzzle.initial);
    const firstEmpty = puzzle.initial.findIndex((v) => v === null);
    setSelectedCell(firstEmpty >= 0 ? firstEmpty : null);
  }, [puzzle]);

  const solved = isPekidokuSolved(board);
  const filledCount = board.filter((v) => v !== null).length;

  useEffect(() => {
    if (solved && !decoded) onDecode();
  }, [solved, decoded, onDecode]);

  const hasConflict = (idx: number): boolean => {
    const val = board[idx];
    if (val === null) return false;
    const r = Math.floor(idx / 4);
    const c = idx % 4;
    const br = Math.floor(r / 2) * 2;
    const bc = Math.floor(c / 2) * 2;
    for (let k = 0; k < 4; k++) {
      const rowIdx = r * 4 + k;
      if (rowIdx !== idx && board[rowIdx] === val) return true;
      const colIdx = k * 4 + c;
      if (colIdx !== idx && board[colIdx] === val) return true;
    }
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) {
        const boxIdx = (br + dr) * 4 + (bc + dc);
        if (boxIdx !== idx && board[boxIdx] === val) return true;
      }
    }
    return false;
  };

  const assignSymbol = (sym: number | null) => {
    if (solved || selectedCell === null || puzzle.fixed[selectedCell]) return;
    soundEngine.playStepTick();
    setBoard((prev) => {
      const next = [...prev];
      next[selectedCell] = sym;
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Grid3X3 className="w-4 h-4 text-amber-300" />
          Pékidoku : chaque ligne, colonne et pavillon 2×2 doit contenir les 4 sceaux différents
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono-nums text-amber-300">{filledCount}/16 CASES</span>
          {!solved && (
            <button
              type="button"
              onClick={() => {
                const target =
                  selectedCell !== null && board[selectedCell] !== puzzle.solution[selectedCell]
                    ? selectedCell
                    : board.findIndex((v, i) => v !== puzzle.solution[i]);
                if (target >= 0) {
                  soundEngine.playStepTick();
                  setBoard((prev) => {
                    const next = [...prev];
                    next[target] = puzzle.solution[target];
                    return next;
                  });
                }
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0F766E]/80 hover:bg-[#0F766E] border border-emerald-400/50 text-[11px] text-emerald-100 cursor-pointer"
            >
              <Lightbulb className="w-3 h-3" />
              <span>Indice</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setBoard(puzzle.initial)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3C1C14] border border-amber-400/35 text-[11px] text-amber-200 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réinitialiser</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] p-4 flex flex-col sm:flex-row items-center justify-center gap-5">
        {/* 4x4 Pagoda Grid */}
        <div className="grid grid-cols-4 gap-1.5 p-2.5 rounded-xl bg-[#1A0A07] border-2 border-amber-500/55 shadow-inner">
          {board.map((val, idx) => {
            const isFixed = puzzle.fixed[idx];
            const isSel = selectedCell === idx;
            const conflict = hasConflict(idx);
            const r = Math.floor(idx / 4);
            const c = idx % 4;
            const boxBorderClass = `${c === 1 ? 'mr-1.5' : ''} ${r === 1 ? 'mb-1.5' : ''}`;
            const sig = val ? PEKIDOKU_SIGILS[val] : null;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (!isFixed && !solved) setSelectedCell(idx);
                }}
                style={sig ? { backgroundColor: sig.bg } : undefined}
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 flex flex-col items-center justify-center transition-all ${boxBorderClass} ${
                  conflict
                    ? 'border-red-400 ring-2 ring-red-400'
                    : isSel
                      ? 'border-amber-300 ring-2 ring-amber-300 scale-105'
                      : isFixed
                        ? 'border-amber-200/75 opacity-95'
                        : 'border-amber-500/35 bg-[#2B1510]'
                } ${isFixed || solved ? 'cursor-default' : 'cursor-pointer hover:border-amber-300'}`}
              >
                {sig ? (
                  <>
                    <span className="font-display text-lg font-bold text-white leading-none">
                      {sig.kanji}
                    </span>
                    <span className="text-[9px] font-bold text-amber-100/90 mt-0.5">
                      {val}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-amber-300/35 font-bold">?</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Symbol Selector Pad */}
        <div className="flex flex-wrap sm:flex-col gap-2 justify-center">
          {[1, 2, 3, 4].map((sym) => {
            const sig = PEKIDOKU_SIGILS[sym];
            return (
              <button
                key={sym}
                type="button"
                disabled={solved || selectedCell === null || puzzle.fixed[selectedCell]}
                onClick={() => assignSymbol(sym)}
                style={{ backgroundColor: sig.bg }}
                className="px-3 py-2 rounded-xl border-2 border-amber-300/60 text-white font-display font-bold text-sm flex items-center gap-2 shadow hover:scale-105 transition-transform cursor-pointer disabled:opacity-45"
              >
                <span className="text-base">{sig.kanji}</span>
                <span className="text-xs font-sans">{sig.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            disabled={solved || selectedCell === null || puzzle.fixed[selectedCell]}
            onClick={() => assignSymbol(null)}
            className="px-3 py-1.5 rounded-xl border border-amber-400/35 bg-[#2B1510] text-amber-200 text-xs font-bold hover:text-white cursor-pointer disabled:opacity-40"
          >
            Effacer
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * MODERN MODE 7: TRI DES LANTERNES / ÉPICES (Assimilé Color Sort)
 * ============================================================================ */
const SORT_COLORS: Record<number, { name: string; hex: string; border: string }> = {
  1: { name: 'Rubis', hex: '#DC2626', border: '#FCA5A5' },
  2: { name: 'Jade', hex: '#10B981', border: '#A7F3D0' },
  3: { name: 'Safran', hex: '#F59E0B', border: '#FDE68A' },
  4: { name: 'Indigo', hex: '#3B82F6', border: '#BFDBFE' },
};

export function createSolvableColorSort(seed: number): number[][] {
  const jars: number[][] = [
    [1, 1, 1, 1],
    [2, 2, 2, 2],
    [3, 3, 3, 3],
    [4, 4, 4, 4],
    [],
    [],
  ];

  const flat = [
    1, 2, 3, 4,
    2, 3, 4, 1,
    3, 4, 1, 2,
    4, 1, 2, 3,
  ];
  let rng = Math.abs(seed) || 37;
  for (let i = flat.length - 1; i > 0; i--) {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    const j = rng % (i + 1);
    const tmp = flat[i];
    flat[i] = flat[j];
    flat[j] = tmp;
  }

  for (let j = 0; j < 4; j++) {
    jars[j] = flat.slice(j * 4, j * 4 + 4);
  }

  const alreadyUniform = jars
    .slice(0, 4)
    .every((tube) => tube.every((c) => c === tube[0]));
  if (alreadyUniform) {
    const tmp = jars[0][3];
    jars[0][3] = jars[1][3];
    jars[1][3] = tmp;
  }
  return jars;
}

export function isColorSortSolved(jars: number[][]): boolean {
  return jars.every(
    (tube) => tube.length === 0 || (tube.length === 4 && tube.every((c) => c === tube[0])),
  );
}

const TactileColorSortStage: React.FC<{
  seedKey: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ seedKey, decoded, onDecode }) => {
  const initialJars = useMemo(() => createSolvableColorSort(hashSeed(seedKey)), [seedKey]);
  const [jars, setJars] = useState<number[][]>(initialJars);
  const [history, setHistory] = useState<number[][][]>([]);
  const [selectedJar, setSelectedJar] = useState<number | null>(null);

  useEffect(() => {
    setJars(initialJars);
    setHistory([]);
    setSelectedJar(null);
  }, [initialJars]);

  const solved = isColorSortSolved(jars);
  const completedJars = jars.filter(
    (t) => t.length === 4 && t.every((c) => c === t[0]),
  ).length;

  useEffect(() => {
    if (solved && !decoded) onDecode();
  }, [solved, decoded, onDecode]);

  const canPour = (fromIdx: number, toIdx: number): boolean => {
    if (fromIdx === toIdx) return false;
    const src = jars[fromIdx];
    const dst = jars[toIdx];
    if (src.length === 0 || dst.length >= 4) return false;
    if (dst.length === 0) return true;
    return src[src.length - 1] === dst[dst.length - 1];
  };

  const handleJarClick = (idx: number) => {
    if (solved) return;
    if (selectedJar === null) {
      if (jars[idx].length > 0) {
        soundEngine.playStepTick();
        setSelectedJar(idx);
      }
      return;
    }
    if (selectedJar === idx) {
      setSelectedJar(null);
      return;
    }
    if (canPour(selectedJar, idx)) {
      soundEngine.playCardFlip();
      const prevCopy = jars.map((t) => [...t]);
      const next = jars.map((t) => [...t]);
      const movingColor = next[selectedJar][next[selectedJar].length - 1];
      while (
        next[selectedJar].length > 0 &&
        next[selectedJar][next[selectedJar].length - 1] === movingColor &&
        next[idx].length < 4
      ) {
        next[idx].push(next[selectedJar].pop()!);
      }
      setHistory((h) => [...h, prevCopy]);
      setJars(next);
      setSelectedJar(null);
    } else if (jars[idx].length > 0) {
      soundEngine.playStepTick();
      setSelectedJar(idx);
    } else {
      setSelectedJar(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Palette className="w-4 h-4 text-amber-300" />
          Tri des Lanternes : regroupez les perles de même couleur dans chaque jarre
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono-nums text-amber-300">{completedJars}/4 JARRES</span>
          <button
            type="button"
            disabled={history.length === 0 || solved}
            onClick={() => {
              if (history.length === 0) return;
              const prev = history[history.length - 1];
              setJars(prev);
              setHistory((h) => h.slice(0, -1));
              setSelectedJar(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3C1C14] border border-amber-400/35 text-[11px] text-amber-200 hover:text-white cursor-pointer disabled:opacity-40"
          >
            <Undo2 className="w-3 h-3" />
            <span>Annuler</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setJars(initialJars);
              setHistory([]);
              setSelectedJar(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3C1C14] border border-amber-400/35 text-[11px] text-amber-200 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réinitialiser</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] p-4 flex flex-wrap items-end justify-center gap-3 sm:gap-4 min-h-48">
        {jars.map((tube, idx) => {
          const isSelected = selectedJar === idx;
          const isValidTarget = selectedJar !== null && canPour(selectedJar, idx);
          const isUniformFull =
            tube.length === 4 && tube.every((c) => c === tube[0]);

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleJarClick(idx)}
              className={`w-12 sm:w-14 h-36 rounded-b-2xl rounded-t-lg border-2 p-1.5 flex flex-col-reverse items-center justify-start gap-1.5 transition-all cursor-pointer ${
                isSelected
                  ? '-translate-y-2 border-amber-300 ring-2 ring-amber-300 bg-[#2F1510]'
                  : isValidTarget
                    ? 'border-emerald-300 ring-2 ring-emerald-400/70 bg-[#1B3328]/70'
                    : isUniformFull
                      ? 'border-amber-300 bg-[#2A1912]'
                      : 'border-amber-500/45 bg-[#1B0A07]/90 hover:border-amber-300/80'
              }`}
            >
              {tube.map((colorId, bIdx) => {
                const col = SORT_COLORS[colorId];
                const isTopSelected = isSelected && bIdx === tube.length - 1;
                return (
                  <span
                    key={bIdx}
                    style={{
                      backgroundColor: col.hex,
                      borderColor: col.border,
                    }}
                    className={`w-7 h-7 sm:w-8 sm:h-6 rounded-full border-2 shadow-md transition-transform ${
                      isTopSelected ? '-translate-y-1.5 scale-110' : ''
                    }`}
                    title={col.name}
                  />
                );
              })}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 8. Citizen Puzzle 6: Puzzle Estampe 3x3 (TactilePicturePuzzleStage)
// ---------------------------------------------------------------------------
export function createSolvablePicturePuzzle(seed: number): number[] {
  const arr = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let rng = (seed >>> 0) || 48271;
  const nextRand = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng / 4294967296;
  };

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }

  const correctCount = arr.filter((v, idx) => v === idx).length;
  if (correctCount > 3) {
    return [4, 7, 0, 8, 2, 6, 1, 5, 3];
  }
  return arr;
}

export function isPicturePuzzleSolved(order: number[]): boolean {
  return order.length === 9 && order.every((pieceId, slotIdx) => pieceId === slotIdx);
}

interface PuzzleArtwork {
  id: string;
  title: string;
  src: string;
}

const PUZZLE_ARTWORKS: PuzzleArtwork[] = [
  { id: 'dragon_parade', title: 'Parade du Dragon Émeraude', src: puzzleDragonParade },
  { id: 'rickshaw_alley', title: 'Course de Pousse-Pousse', src: puzzleRickshawAlley },
  { id: 'jade_palace', title: 'Cour du Palais de Jade', src: puzzleJadePalace },
  { id: 'imperial_tea', title: 'Jardin de Thé Impérial', src: puzzleImperialTea },
  { id: 'night_market', title: 'Marché de Nuit aux Épices', src: puzzleNightMarket },
  { id: 'canal_sampan', title: 'Sampans du Grand Canal', src: puzzleCanalSampan },
  { id: 'silk_laundry', title: 'Cour des Soieries', src: puzzleSilkLaundry },
  { id: 'lacquer_feast', title: 'Banquet du Canard Laqué', src: puzzleLacquerFeast },
  { id: 'golden_jeweler', title: 'Échoppe du Joaillier', src: puzzleGoldenJeweler },
  { id: 'lotus_pavilion', title: 'Pavillon aux Lotus', src: puzzleLotusPavilion },
  { id: 'bell_tower', title: 'Tour de la Cloche', src: puzzleBellTower },
  { id: 'harbor_junk', title: 'Jonques du Port', src: puzzleHarborJunk },
];

const WITNESS_PREFERRED_ARTWORK: Partial<Record<LocationId, number>> = {
  palais_jade: 2,
  laverie: 6,
  marche: 4,
  salon_beaute: 9,
  port: 11,
  restaurant: 7,
  temple: 10,
  bijouterie: 8,
};

const TactilePicturePuzzleStage: React.FC<{
  witnessId: LocationId;
  seedKey: string;
  decoded: boolean;
  onDecode: () => void;
}> = ({ witnessId, seedKey, decoded, onDecode }) => {
  const defaultArtIdx = useMemo(() => {
    const baseOffset = WITNESS_PREFERRED_ARTWORK[witnessId] ?? 0;
    return (baseOffset + (hashSeed(seedKey) % PUZZLE_ARTWORKS.length)) % PUZZLE_ARTWORKS.length;
  }, [witnessId, seedKey]);

  const [artIndex, setArtIndex] = useState<number>(defaultArtIdx);
  const initialOrder = useMemo(
    () => createSolvablePicturePuzzle(hashSeed(`${seedKey}:art:${artIndex}`)),
    [seedKey, artIndex],
  );
  const [order, setOrder] = useState<number[]>(initialOrder);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    setArtIndex(defaultArtIdx);
  }, [defaultArtIdx]);

  useEffect(() => {
    setOrder(initialOrder);
    setSelectedSlot(null);
  }, [initialOrder]);

  const artwork = PUZZLE_ARTWORKS[artIndex] ?? PUZZLE_ARTWORKS[0];
  const solved = isPicturePuzzleSolved(order);
  const alignedCount = order.filter((pieceId, slotIdx) => pieceId === slotIdx).length;

  useEffect(() => {
    if (solved && !decoded) {
      onDecode();
    }
  }, [solved, decoded, onDecode]);

  const handleTileClick = (slotIdx: number) => {
    if (solved) return;
    if (selectedSlot === null) {
      soundEngine.playStepTick();
      setSelectedSlot(slotIdx);
      return;
    }
    if (selectedSlot === slotIdx) {
      setSelectedSlot(null);
      return;
    }

    soundEngine.playCardFlip();
    setOrder((prev) => {
      const next = [...prev];
      const tmp = next[selectedSlot];
      next[selectedSlot] = next[slotIdx];
      next[slotIdx] = tmp;
      return next;
    });
    setSelectedSlot(null);
  };

  const applyHint = () => {
    if (solved) return;
    const targetSlot = order.findIndex((pieceId, idx) => pieceId !== idx);
    if (targetSlot < 0) return;
    const holderSlot = order.indexOf(targetSlot);
    if (holderSlot < 0) return;
    soundEngine.playCardFlip();
    setOrder((prev) => {
      const next = [...prev];
      const tmp = next[targetSlot];
      next[targetSlot] = next[holderSlot];
      next[holderSlot] = tmp;
      return next;
    });
    setSelectedSlot(null);
  };

  const cycleArtwork = (delta: number) => {
    if (solved) return;
    soundEngine.playStepTick();
    setArtIndex((prev) => (prev + delta + PUZZLE_ARTWORKS.length) % PUZZLE_ARTWORKS.length);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-100/90">
        <span className="flex items-center gap-1.5">
          <Puzzle className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{artwork.title} — échangez deux pièces pour reconstituer l’illustration</span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-nums text-amber-300 mr-1">{alignedCount}/9 PIÈCES</span>
          <div className="inline-flex items-center rounded border border-amber-400/35 bg-[#3C1C14] overflow-hidden">
            <button
              type="button"
              disabled={solved}
              onClick={() => cycleArtwork(-1)}
              className="px-1.5 py-0.5 text-amber-200 hover:text-white cursor-pointer disabled:opacity-40"
              title="Illustration précédente"
              aria-label="Illustration précédente"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-nums text-[11px] px-1.5 text-amber-200">
              {artIndex + 1}/{PUZZLE_ARTWORKS.length}
            </span>
            <button
              type="button"
              disabled={solved}
              onClick={() => cycleArtwork(1)}
              className="px-1.5 py-0.5 text-amber-200 hover:text-white cursor-pointer disabled:opacity-40"
              title="Illustration suivante"
              aria-label="Illustration suivante"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
              showPreview
                ? 'bg-amber-400 text-[#291410] border-amber-200'
                : 'bg-[#3C1C14] border-amber-400/35 text-amber-200 hover:text-white'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Modèle</span>
          </button>
          <button
            type="button"
            disabled={solved}
            onClick={applyHint}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3C1C14] border border-amber-400/35 text-[11px] text-amber-200 hover:text-white cursor-pointer disabled:opacity-40"
          >
            <Lightbulb className="w-3 h-3" />
            <span>Indice</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOrder(initialOrder);
              setSelectedSlot(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3C1C14] border border-amber-400/35 text-[11px] text-amber-200 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Rebrasser</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#3A1912] to-[#230E0A] p-4 flex flex-col sm:flex-row items-center justify-center gap-4">
        <div
          className={`grid grid-cols-3 p-2 rounded-xl bg-[#180A07] border border-amber-500/35 shadow-inner w-full max-w-[312px] ${
            solved ? 'gap-0.5' : 'gap-1.5'
          }`}
        >
          {order.map((pieceId, slotIdx) => {
            const srcRow = Math.floor(pieceId / 3);
            const srcCol = pieceId % 3;
            const isSelected = selectedSlot === slotIdx;
            const isAligned = pieceId === slotIdx;

            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => handleTileClick(slotIdx)}
                className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all cursor-pointer select-none bg-[#230E0A] ${
                  isSelected
                    ? 'scale-105 z-10 border-amber-300 ring-2 ring-amber-300 shadow-xl'
                    : solved
                      ? 'border-emerald-400/80 rounded-none'
                      : isAligned
                        ? 'border-emerald-400/75 hover:border-amber-300'
                        : 'border-amber-600/45 hover:border-amber-300'
                }`}
                aria-label={`Emplacement ${slotIdx + 1}, pièce ${pieceId + 1}`}
              >
                <span
                  aria-hidden="true"
                  className="block w-full h-full"
                  style={{
                    backgroundImage: `url(${artwork.src})`,
                    backgroundSize: '300% 300%',
                    backgroundPosition: `${srcCol * 50}% ${srcRow * 50}%`,
                    backgroundRepeat: 'no-repeat',
                  }}
                />
                {!solved && (
                  <span
                    className={`absolute bottom-1 right-1 px-1 rounded text-[9px] font-bold leading-tight shadow ${
                      isAligned
                        ? 'bg-emerald-950/85 text-emerald-200 border border-emerald-400/60'
                        : 'bg-[#1D0B08]/80 text-amber-200/90'
                    }`}
                  >
                    {pieceId + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {showPreview && (
          <div className="shrink-0 flex flex-col items-center gap-1.5">
            <div className="w-36 h-36 rounded-xl overflow-hidden border-2 border-amber-300/75 shadow-lg bg-[#180A07]">
              <img
                src={artwork.src}
                alt={artwork.title}
                className="w-full h-full object-cover block"
              />
            </div>
            <span className="text-[11px] font-bold text-amber-200/90 text-center max-w-[144px]">
              {artwork.title}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};


