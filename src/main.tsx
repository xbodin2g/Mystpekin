import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Erreur inattendue lors du chargement.',
    };
  }

  handleHardReset = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh w-full flex items-center justify-center bg-[#22110E] text-[#FFF3D6] p-6">
          <div className="max-w-md w-full rounded-2xl border-2 border-amber-400/50 bg-[#2D1611] p-6 text-center space-y-4 shadow-2xl">
            <h1 className="font-display text-2xl font-bold text-amber-300">
              Les Mystères de Pékin
            </h1>
            <p className="text-sm text-amber-100/90 leading-relaxed">
              Une erreur est survenue ou un ancien cache navigateur bloque l’affichage.
              Cliquez ci-dessous pour actualiser proprement l’application.
            </p>
            <button
              type="button"
              onClick={this.handleHardReset}
              className="w-full py-3 px-4 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white font-display font-bold text-sm shadow-lg cursor-pointer"
            >
              Réinitialiser le cache et recharger
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
