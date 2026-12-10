import React, { useState } from 'react';
import { BookOpen, FileText, Users, X, RotateCcw } from 'lucide-react';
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

interface DeductionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  player: PlayerState;
  mystery: Mystery;
  logs: GameLogEntry[];
  canEditGrid: boolean;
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
  onToggleSuspect,
}) => {
  const [tab, setTab] = useState<'grid' | 'notes' | 'story'>('grid');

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
    <div className="fixed inset-y-0 right-0 z-40 w-full max-w-3xl bg-[#151A2C] border-l border-amber-400/30 shadow-2xl flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 bg-[#111524] border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-amber-300">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: player.colorHex }}
            />
            <span>Carnet secret de {player.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums">{remainingCount}/12 suspects restants</span>
          </div>
          <h2 className="font-display text-xl font-bold text-[#F5ECD7]">
            Fiche des Suspects & Carnet d’Enquête
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Fermer le carnet"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-2 bg-[#111524]/70 border-b border-white/10">
        <button
          type="button"
          onClick={() => setTab('grid')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'grid'
              ? 'bg-[#D93829] text-white'
              : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Fiche Coupables ({remainingCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('notes')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'notes'
              ? 'bg-[#D93829] text-white'
              : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Feuille d’Indices ({player.clues.length}/8)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('story')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'story'
              ? 'bg-[#D93829] text-white'
              : 'text-slate-300 hover:bg-white/5'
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
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>
                Tous les suspects réunis sur la fiche : cliquez sur un portrait pour le rayer ou le rétablir.
              </span>
              {canEditGrid && player.eliminatedSuspectIds.length > 0 && (
                <button
                  type="button"
                  onClick={resetGrid}
                  className="flex items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tout réinitialiser</span>
                </button>
              )}
            </div>

            {/* Quick trait elimination helpers */}
            {canEditGrid && (
              <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-2">
                <div className="text-[11px] font-semibold text-amber-300">
                  Élimination rapide par indice (garder uniquement ceux qui…)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(TRAIT_LABELS) as SuspectTraitKey[]).map((key) => (
                    <React.Fragment key={key}>
                      <button
                        type="button"
                        onClick={() => applyQuickFilter(key, true)}
                        className="px-2 py-1 rounded text-[11px] bg-white/10 hover:bg-emerald-700/60 text-slate-200 transition-colors cursor-pointer"
                      >
                        + {TRAIT_LABELS[key].label}
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickFilter(key, false)}
                        className="px-2 py-1 rounded text-[11px] bg-white/10 hover:bg-red-800/60 text-slate-300 transition-colors cursor-pointer"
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
                        ? 'border-slate-700 bg-[#1B2133] opacity-55'
                        : 'border-amber-500/50 bg-[#F5ECD7] text-slate-900 hover:border-[#D93829] shadow-lg'
                    } ${canEditGrid ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <SuspectPortrait suspect={s} eliminated={elim} size="full" />
                    <div className="px-0.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-display font-bold text-sm truncate ${
                            elim ? 'text-slate-300 line-through' : 'text-slate-900'
                          }`}
                        >
                          {s.name}
                        </span>
                        <span
                          className={`font-mono-nums text-xs font-bold ${
                            elim ? 'text-slate-400' : 'text-[#B91C1C]'
                          }`}
                        >
                          N°{s.id}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] font-medium truncate ${
                          elim ? 'text-slate-400' : 'text-slate-600'
                        }`}
                      >
                        {s.title}
                      </div>
                      <div
                        className={`text-[11px] leading-snug pt-0.5 ${
                          elim ? 'text-slate-500' : 'text-slate-700'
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
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 p-3.5 text-sm text-amber-100">
                Espion : Le coupable se cache sous le{' '}
                <strong>{DRAGON_INFO[player.knownDragon].name}</strong>.
              </div>
            )}

            {ALL_WITNESS_ORDER.map((locId) => {
              const info = WITNESSES[locId];
              const clue = player.clues.find((c) => c.witnessId === locId);
              const isConfirmedLiar = hasVisitedSage && player.knownLiars.includes(locId);

              return (
                <div
                  key={locId}
                  className={`rounded-xl border p-3.5 ${
                    clue
                      ? isConfirmedLiar
                        ? 'border-red-500/40 bg-red-950/30'
                        : 'border-amber-400/30 bg-[#1D243B]'
                      : 'border-white/10 bg-black/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-sm text-[#F5ECD7]">
                        {info.witnessName}
                      </span>
                      <span className="text-xs text-slate-400 ml-2">
                        {info.locationName}
                      </span>
                    </div>
                    {clue ? (
                      <span
                        className={`text-xs font-semibold ${
                          isConfirmedLiar ? 'text-red-300' : 'text-emerald-300'
                        }`}
                      >
                        {isConfirmedLiar ? 'Menteur (inverser)' : 'Interrogé'}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Non visité</span>
                    )}
                  </div>

                  {clue && (
                    <p className="text-sm text-slate-200 mt-1.5">
                      « {clue.rawStatement} »
                    </p>
                  )}

                  {clue &&
                    isConfirmedLiar &&
                    clue.kind === 'citizen' &&
                    clue.trait &&
                    clue.traitValue !== undefined && (
                      <p className="text-xs text-amber-300 mt-1">
                        Vérité déduite :{' '}
                        {!clue.traitValue
                          ? TRAIT_LABELS[clue.trait].trueText
                          : TRAIT_LABELS[clue.trait].falseText}
                      </p>
                    )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'story' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-amber-400/30 bg-[#F5ECD7] text-slate-900 p-4 space-y-2">
              <div className="text-xs font-semibold text-red-800">
                Énigme N°{mystery.number} · {mystery.difficulty}
              </div>
              <h3 className="font-display text-lg font-bold">{mystery.title}</h3>
              <p className="text-sm leading-relaxed">{mystery.story}</p>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-amber-300">
                Journal de la partie
              </h4>
              <div className="space-y-2">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg bg-black/25 border border-white/10 px-3 py-2 text-xs flex items-start gap-2.5"
                  >
                    <span
                      className="w-2 h-2 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: entry.colorHex }}
                    />
                    <div className="text-slate-200">
                      <span className="font-mono-nums text-slate-400 mr-1.5">
                        T{entry.turn}
                      </span>
                      <strong className="text-[#F5ECD7]">{entry.playerName}</strong>{' '}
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
