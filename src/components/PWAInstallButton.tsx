import React, { useState } from 'react';
import { CheckCircle2, Download, RefreshCw, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    needRefresh,
    promptInstall,
    updateServiceWorker,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (needRefresh) {
    return (
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
        title="Mettre à jour le jeu"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Mettre à jour</span>
      </button>
    );
  }

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await promptInstall();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
        title="Installer Les Mystères de Pékin sur cet appareil"
      >
        <Download className="w-3.5 h-3.5 text-amber-300" />
        <span>{compact ? 'Installer' : 'Installer l’application'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-w-md w-full rounded-2xl border border-amber-400/40 bg-[#171C2E] p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#F5ECD7] flex items-center gap-2">
                <Download className="w-5 h-5 text-amber-400" />
                <span>Installer Les Mystères de Pékin</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-sm text-slate-200">
                <p>Sur iPhone ou iPad (Safari) :</p>
                <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-slate-300">
                  <li className="flex items-center gap-1.5">
                    <span>Appuyez sur le bouton</span>
                    <Share className="w-4 h-4 text-amber-300 inline shrink-0" />
                    <strong>Partager</strong>
                    <span>en bas de Safari.</span>
                  </li>
                  <li>
                    Choisissez <strong>« Sur l’écran d’accueil »</strong> puis validez.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs sm:text-sm text-slate-300">
                <p>
                  L’application est prête pour une installation autonome (jouable hors-ligne en{' '}
                  <strong>Solo vs IA</strong> et <strong>Passe-manette local</strong>).
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    Sur <strong>Chrome / Edge / Android</strong> : ouvrez le jeu dans un onglet
                    navigateur dédié (hors aperçu intégré), puis cliquez sur l’icône{' '}
                    <strong>Installer</strong> dans la barre d’adresse ou le menu du navigateur.
                  </li>
                  <li>
                    Sur <strong>GitHub Pages</strong> : une fois votre dépôt ouvert dans Chrome,
                    Edge ou Safari mobile, l’installation s’effectue en un clic.
                  </li>
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>Cache hors-ligne activé</span>
              </span>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 rounded-lg bg-[#D93829] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
