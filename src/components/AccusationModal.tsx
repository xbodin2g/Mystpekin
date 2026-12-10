import React, { useState } from 'react';
import { ShieldAlert, Sparkles } from 'lucide-react';
import { DRAGON_INFO, SUSPECTS } from '../game/constants.ts';
import { DragonColor } from '../game/types.ts';
import { SuspectPortrait } from './SuspectPortrait.tsx';

interface AccusationModalProps {
  dragon: DragonColor;
  mysteryTitle: string;
  eliminatedIds: number[];
  culpritId: number;
  onConfirmAccusation: (suspectId: number) => void;
  onCancel?: () => void;
}

export const AccusationModal: React.FC<AccusationModalProps> = ({
  dragon,
  mysteryTitle,
  eliminatedIds,
  onConfirmAccusation,
}) => {
  const [selectedSuspectId, setSelectedSuspectId] = useState<number | null>(() => {
    const remaining = SUSPECTS.filter((s) => !eliminatedIds.includes(s.id));
    return remaining.length === 1 ? remaining[0].id : null;
  });
  const [verifying, setVerifying] = useState(false);

  const dragonInfo = DRAGON_INFO[dragon];
  const selectedSuspect = SUSPECTS.find((s) => s.id === selectedSuspectId);

  const handleSubmit = () => {
    if (!selectedSuspectId || verifying) return;
    setVerifying(true);
    window.setTimeout(() => {
      onConfirmAccusation(selectedSuspectId);
    }, 1150);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#180B08]/90 p-3 sm:p-4 overflow-y-auto pekin-scroll">
      <div className="w-full max-w-5xl rounded-2xl border-2 border-amber-400/60 bg-[#2A1410] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] my-auto">
        <div className="px-6 py-4 bg-[#1E0E0B] border-b border-amber-500/25 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <span
                className="inline-block w-2.5 h-2.5 rounded-full border border-white/40"
                style={{ backgroundColor: dragonInfo.hex }}
              />
              <span>Accusation sous le {dragonInfo.name}</span>
              <span aria-hidden="true">·</span>
              <span>{mysteryTitle}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#FFF3D6]">
              Carte Écran « Qui est le coupable ? »
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-amber-100 bg-[#5C1A16] border border-red-400/50 px-3.5 py-2 rounded-xl">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-300" />
            <span>Attention : une fausse accusation vous élimine !</span>
          </div>
        </div>

        <div className="p-6 overflow-y-auto pekin-scroll space-y-5">
          {verifying && selectedSuspect ? (
            <div className="py-10 flex flex-col items-center justify-center space-y-4 text-center">
              <div className="relative w-80 h-32 rounded-xl border-4 border-amber-400 bg-[#D93829] flex items-center justify-center shadow-2xl">
                <div className="w-24 h-20 rounded-lg bg-[#FFF8E6] border-4 border-[#3A1810] flex flex-col items-center justify-center">
                  <span className="text-[10px] font-bold text-[#8C4A1C]">VERDICT</span>
                  <span className="font-mono-nums text-2xl font-bold text-[#2D120B]">
                    N°{selectedSuspect.id}
                  </span>
                </div>
              </div>
              <p className="font-display text-2xl text-amber-200 flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                Vérification de la carte écran en cours...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {SUSPECTS.map((s) => {
                const isEliminated = eliminatedIds.includes(s.id);
                const isSelected = selectedSuspectId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSuspectId(s.id)}
                    className={`flex flex-col gap-2 p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-amber-300 bg-[#FDE68A] text-[#2D120B] ring-2 ring-amber-300 shadow-[0_4px_0_#92400E]'
                        : isEliminated
                          ? 'border-[#5C3126] bg-[#3B1E18] text-amber-200/70 opacity-55 hover:opacity-85'
                          : 'border-[#9A5322] bg-gradient-to-b from-[#FFF8E6] to-[#FDE8B8] text-[#3A1810] hover:border-[#D93829]'
                    }`}
                  >
                    <SuspectPortrait suspect={s} eliminated={isEliminated} size="full" />
                    <div className="px-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display font-bold text-sm truncate">
                          {s.name}
                        </span>
                        <span
                          className={`font-mono-nums text-xs font-bold ${
                            isEliminated ? 'text-amber-300/60' : 'text-[#B91C1C]'
                          }`}
                        >
                          N°{s.id}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] font-semibold truncate ${
                          isEliminated ? 'text-amber-200/60' : 'text-[#7C3A1D]'
                        }`}
                      >
                        {s.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#1E0E0B] border-t border-amber-500/25 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-amber-100/90 font-medium">
            {selectedSuspect ? (
              <span>
                « J’accuse <strong className="text-amber-300">{selectedSuspect.name}</strong> (N°
                {selectedSuspect.id}) sous le{' '}
                <strong className="text-amber-300">{dragonInfo.name}</strong> ! »
              </span>
            ) : (
              <span>Sélectionnez le suspect à accuser.</span>
            )}
          </div>
          <button
            type="button"
            disabled={!selectedSuspectId || verifying}
            onClick={handleSubmit}
            className="px-6 py-2.5 rounded-xl font-display font-bold text-base bg-[#D93829] hover:bg-[#B91C1C] disabled:bg-[#4A251D] disabled:text-amber-200/40 text-[#FFF8E6] shadow-[0_3px_0_#7F1D1D] transition-colors cursor-pointer whitespace-nowrap"
          >
            Prononcer l’accusation
          </button>
        </div>
      </div>
    </div>
  );
};
