import React, { useEffect, useState } from 'react';
import { BookOpen, FileText, Users, Volume2, X, RotateCcw } from 'lucide-react';
import { voiceService } from '../audio/voiceService.ts';
import {
  DRAGON_INFO,
  SUSPECTS,
  TRAIT_LABELS,
  WITNESSES,
} from '../game/constants.ts';
import {
  GameLogEntry,
  LocationId,
  Mystery,
  PlayerState,
  SuspectTraitKey,
} from '../game/types.ts';
import { SuspectPortrait } from './SuspectPortrait.tsx';
import { WitnessPortrait } from './WitnessPortrait.tsx';

interface DeductionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  player: PlayerState;
  mystery: Mystery;
  logs: GameLogEntry[];
  canEditGrid: boolean;
  requestedTab?: 'grid' | 'notes' | 'story';
  tabRequestSeq?: number;
  onToggleSuspect: (suspectId: number) => void;
}

const ALL_WITNESS_ORDER: LocationId[] = [
  'palais_jade',
  'laverie',
  'bijouterie',
  'salon_beaute',
  'port',
  'restaurant',
  'temple',
  'marche',
];

export const DeductionDrawer: React.FC<DeductionDrawerProps> = ({
  isOpen,
  onClose,
  player,
  mystery,
  logs,
  canEditGrid,
  requestedTab,
  tabRequestSeq,
  onToggleSuspect,
}) => {
  const [tab, setTab] = useState<'grid' | 'notes' | 'story'>('grid');

  useEffect(() => {
    if (requestedTab && tabRequestSeq) {
      setTab(requestedTab);
    }
  }, [requestedTab, tabRequestSeq]);

  if (!isOpen) return null;

  const remainingCount = SUSPECTS.length - player.eliminatedSuspectIds.length;
  const hasVisitedSage = player.clues.some((c) => c.kind === 'sage');

  const applyQuickFilter = (trait: SuspectTraitKey, valueToKeep: boolean) => {
    if (!canEditGrid) return;
    SUSPECTS.forEach((s) => {
      const shouldEliminate = s.traits[trait] !== valueToKeep;
      const isElim = player.eliminatedSuspectIds.includes(s.id);
      if (shouldEliminate && !isElim) {
        onToggleSuspect(s.id);
      }
    });
  };

  const resetGrid = () => {
    if (!canEditGrid) return;
    player.eliminatedSuspectIds.forEach((id) => onToggleSuspect(id));
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-3xl bg-[#291410] border-l-2 border-amber-400/55 shadow-2xl flex flex-col text-[#FFF3D6]">
      {/* Header */}
      <div className="px-5 py-4 bg-[#1E0E0B] border-b border-amber-500/25 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full border border-white/50"
              style={{ backgroundColor: player.colorHex }}
            />
            <span>Carnet secret de {player.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums">{remainingCount}/12 suspects restants</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#FFF3D6]">
            Fiche des Suspects & Carnet d’Enquête
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-amber-200 hover:text-white hover:bg-amber-500/20 transition-colors cursor-pointer"
          aria-label="Fermer le carnet"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 p-2 bg-[#1E0E0B]/85 border-b border-amber-500/20">
        <button
          type="button"
          onClick={() => setTab('grid')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-display text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'grid'
              ? 'bg-[#D93829] text-[#FFF8E6] shadow-md'
              : 'text-amber-100/80 hover:bg-amber-500/15'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Fiche Coupables ({remainingCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('notes')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-display text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'notes'
              ? 'bg-[#D93829] text-[#FFF8E6] shadow-md'
              : 'text-amber-100/80 hover:bg-amber-500/15'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Feuille d’Indices ({player.clues.length}/8)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('story')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-display text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'story'
              ? 'bg-[#D93829] text-[#FFF8E6] shadow-md'
              : 'text-amber-100/80 hover:bg-amber-500/15'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Énigme & Journal</span>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto pekin-scroll p-5 space-y-4">
        {tab === 'grid' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100/90">
              <span>
                Tous les suspects réunis sur la fiche : cliquez sur un portrait pour le rayer ou le rétablir.
              </span>
              {canEditGrid && player.eliminatedSuspectIds.length > 0 && (
                <button
                  type="button"
                  onClick={resetGrid}
                  className="flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tout réinitialiser</span>
                </button>
              )}
            </div>

            {/* Quick trait elimination helpers */}
            {canEditGrid && (
              <div className="rounded-xl bg-[#3A1E17] border border-amber-400/30 p-3.5 space-y-2">
                <div className="font-display text-xs font-semibold text-amber-300">
                  Élimination rapide par indice (garder uniquement ceux qui…)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(TRAIT_LABELS) as SuspectTraitKey[]).map((key) => (
                    <React.Fragment key={key}>
                      <button
                        type="button"
                        onClick={() => applyQuickFilter(key, true)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#22110E] border border-amber-400/25 hover:bg-emerald-700/75 text-amber-100 transition-colors cursor-pointer"
                      >
                        + {TRAIT_LABELS[key].label}
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickFilter(key, false)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#22110E] border border-amber-400/20 hover:bg-red-800/75 text-amber-200/90 transition-colors cursor-pointer"
                      >
                        Sans {TRAIT_LABELS[key].label.toLowerCase()}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {SUSPECTS.map((s) => {
                const elim = player.eliminatedSuspectIds.includes(s.id);
                const traitBadges = [
                  s.traits.hat ? 'Chapeau' : null,
                  s.traits.glasses ? 'Lunettes' : null,
                  s.traits.mustache ? 'Moustache' : null,
                  s.traits.scar ? 'Cicatrice' : null,
                  s.traits.longHair ? 'Cheveux longs' : 'Cheveux courts',
                  s.traits.fan ? 'Éventail' : null,
                ].filter(Boolean);

                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!canEditGrid}
                    onClick={() => onToggleSuspect(s.id)}
                    className={`flex flex-col gap-2 p-2.5 rounded-xl border-2 text-left transition-all ${
                      elim
                        ? 'border-[#5C3126] bg-[#3B1E18] opacity-55'
                        : 'border-[#9A5322] bg-gradient-to-b from-[#FFF8E6] to-[#FDE8B8] text-[#3A1810] hover:border-[#D93829] shadow-[0_4px_0_rgba(20,7,5,0.4)]'
                    } ${canEditGrid ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <SuspectPortrait suspect={s} eliminated={elim} size="full" />
                    <div className="px-0.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-display font-bold text-sm truncate ${
                            elim ? 'text-amber-200/80 line-through' : 'text-[#2D120B]'
                          }`}
                        >
                          {s.name}
                        </span>
                        <span
                          className={`font-mono-nums text-xs font-bold ${
                            elim ? 'text-amber-300/60' : 'text-[#B91C1C]'
                          }`}
                        >
                          N°{s.id}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] font-bold truncate ${
                          elim ? 'text-amber-200/60' : 'text-[#7C3A1D]'
                        }`}
                      >
                        {s.title}
                      </div>
                      <div
                        className={`text-[11px] leading-snug pt-0.5 font-medium ${
                          elim ? 'text-amber-200/50' : 'text-[#4B2317]'
                        }`}
                      >
                        {traitBadges.join(' · ')}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {tab === 'notes' && (
          <div className="space-y-3">
            {player.knownDragon && (
              <div className="rounded-xl border-2 border-amber-400/60 bg-amber-500/20 p-3.5 text-sm text-amber-100 font-semibold">
                Espion : Le coupable se cache sous le{' '}
                <strong className="text-amber-300">{DRAGON_INFO[player.knownDragon].name}</strong>.
              </div>
            )}

            {ALL_WITNESS_ORDER.map((locId) => {
              const info = WITNESSES[locId];
              const clue = player.clues.find((c) => c.witnessId === locId);
              const isConfirmedLiar = hasVisitedSage && player.knownLiars.includes(locId);

              return (
                <div
                  key={locId}
                  className={`rounded-xl border-2 p-3.5 ${
                    clue
                      ? isConfirmedLiar
                        ? 'border-red-400/60 bg-[#4A1818]'
                        : 'border-[#B4692B] bg-[#FFF6DF] text-[#3A1810]'
                      : 'border-amber-400/20 bg-[#1F0F0C]/70 text-amber-100/75'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <WitnessPortrait witnessId={locId} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span
                            className={`font-display font-bold text-base ${
                              clue && !isConfirmedLiar ? 'text-[#2D120B]' : 'text-[#FFF3D6]'
                            }`}
                          >
                            {info.witnessName}
                          </span>
                          <span
                            className={`text-xs ml-2 font-semibold ${
                              clue && !isConfirmedLiar ? 'text-[#8C4A1C]' : 'text-amber-300/70'
                            }`}
                          >
                            {info.locationName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {clue && (
                            <button
                              type="button"
                              onClick={() => voiceService.speak(clue.rawStatement, locId, true)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                isConfirmedLiar
                                  ? 'bg-red-950/60 hover:bg-red-900 text-amber-200 border border-red-400/40'
                                  : 'bg-[#8C4A1C]/15 hover:bg-[#8C4A1C]/25 text-[#4A180E] border border-[#8C4A1C]/30'
                              }`}
                              title="Réécouter ce témoignage"
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>Voix</span>
                            </button>
                          )}
                          {clue ? (
                            <span
                              className={`text-xs font-bold ${
                                isConfirmedLiar ? 'text-red-300' : 'text-emerald-800'
                              }`}
                            >
                              {isConfirmedLiar ? 'Menteur (à inverser)' : 'Interrogé'}
                            </span>
                          ) : (
                            <span className="text-xs text-amber-200/45">Non visité</span>
                          )}
                        </div>
                      </div>

                      {clue && (
                        <p
                          className={`text-sm font-semibold mt-1.5 ${
                            isConfirmedLiar ? 'text-amber-100' : 'text-[#3A1810]'
                          }`}
                        >
                          « {clue.rawStatement} »
                        </p>
                      )}

                      {clue &&
                        isConfirmedLiar &&
                        clue.kind === 'citizen' &&
                        clue.trait &&
                        clue.traitValue !== undefined && (
                          <p className="text-xs font-bold text-amber-300 mt-1">
                            Vérité déduite :{' '}
                            {!clue.traitValue
                              ? TRAIT_LABELS[clue.trait].trueText
                              : TRAIT_LABELS[clue.trait].falseText}
                          </p>
                        )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'story' && (
          <div className="space-y-5">
            <div className="rounded-xl bd-paper p-5 space-y-2">
              <div className="text-xs font-bold text-[#B91C1C]">
                Énigme N°{mystery.number} · {mystery.difficulty}
              </div>
              <h3 className="font-display text-xl font-bold text-[#2D120B]">
                {mystery.title}
              </h3>
              <p className="text-sm font-medium leading-relaxed text-[#4B2317]">
                {mystery.story}
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="font-display text-sm font-bold text-amber-300">
                Journal de la partie
              </h4>
              <div className="space-y-2">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl bg-[#1F0F0C] border border-amber-500/20 px-3.5 py-2.5 text-xs flex items-start gap-2.5"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: entry.colorHex }}
                    />
                    <div className="text-amber-100/90">
                      <span className="font-mono-nums text-amber-400/70 mr-1.5">
                        T{entry.turn}
                      </span>
                      <strong className="text-[#FFF3D6]">{entry.playerName}</strong>{' '}
                      {entry.message}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
