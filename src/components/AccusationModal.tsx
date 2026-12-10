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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E18]/90 p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-amber-400/45 bg-[#161B2E] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 bg-[#111524] border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-amber-300">
              <span
                className="inline-block w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: dragonInfo.hex }}
              />
              <span>Accusation sous le {dragonInfo.name}</span>
              <span aria-hidden="true">·</span>
              <span>{mysteryTitle}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#F5ECD7]">
              Carte Écran « Qui est le coupable ? »
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs text-red-300 bg-red-950/50 border border-red-500/30 px-3 py-1.5 rounded-lg">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Attention : une fausse accusation vous élimine !</span>
          </div>
        </div>

        <div className="p-6 overflow-y-auto pekin-scroll space-y-5">
          {verifying && selectedSuspect ? (
            <div className="py-10 flex flex-col items-center justify-center space-y-4 text-center">
              <div className="relative w-80 h-32 rounded-xl border-4 border-amber-400 bg-[#D93829] flex items-center justify-center shadow-2xl">
                <div className="w-24 h-20 rounded-lg bg-[#F5ECD7] border-4 border-slate-900 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-bold text-slate-500">VERDICT</span>
                  <span className="font-mono-nums text-2xl font-bold text-slate-900">
                    N°{selectedSuspect.id}
                  </span>
                </div>
              </div>
              <p className="font-display text-xl text-amber-200 flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                Vérification de la carte écran en cours...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {SUSPECTS.map((s) => {
                const isEliminated = eliminatedIds.includes(s.id);
                const isSelected = selectedSuspectId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSuspectId(s.id)}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-amber-400/15 ring-2 ring-amber-400/60'
                        : isEliminated
                          ? 'border-white/5 bg-black/25 opacity-55 hover:opacity-85'
                          : 'border-white/15 bg-white/5 hover:border-amber-300/60'
                    }`}
                  >
                    <SuspectPortrait suspect={s} eliminated={isEliminated} size="sm" />
                    <div className="min-w-0">
                      <div className="font-mono-nums text-[11px] text-amber-300">
                        N°{s.id}
                      </div>
                      <div className="font-semibold text-sm text-[#F5ECD7] truncate">
                        {s.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {s.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#111524] border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-slate-300">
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
            className="px-6 py-2.5 rounded-lg font-semibold text-sm bg-[#D93829] hover:bg-[#B91C1C] disabled:bg-slate-700 disabled:text-slate-400 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Prononcer l’accusation
          </button>
        </div>
      </div>
    </div>
  );
};
