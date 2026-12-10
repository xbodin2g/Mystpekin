import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

interface BoxIntroOverlayProps {
  onFinish: () => void;
}

export const BoxIntroOverlay: React.FC<BoxIntroOverlayProps> = ({ onFinish }) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1F2A22] overflow-hidden p-6">
      {/* Subtle embossed cloud lattice inspired by 1993 MB Box */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 24px 24px, rgba(167, 243, 208, 0.35) 2px, transparent 2px), radial-gradient(circle at 48px 48px, rgba(250, 204, 21, 0.25) 2px, transparent 2px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* Animated Emerald Chinese Dragon Arc + Central Medallion */}
      <motion.div
        initial={{ scale: 0.84, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex flex-col items-center max-w-2xl w-full"
      >
        <div className="relative w-72 h-72 sm:w-88 sm:h-88 flex items-center justify-center">
          {/* Outer Animated Jade Dragon Ring */}
          <motion.svg
            viewBox="0 0 320 320"
            className="absolute inset-0 w-full h-full pointer-events-none"
            animate={{ rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          >
            <circle
              cx="160"
              cy="160"
              r="146"
              fill="none"
              stroke="#10B981"
              strokeWidth="12"
              strokeDasharray="24 10"
            />
            <circle
              cx="160"
              cy="160"
              r="134"
              fill="none"
              stroke="#FACC15"
              strokeWidth="3"
            />
          </motion.svg>

          {/* Iconic Blue & Gold Medallion */}
          <div className="relative w-60 h-60 sm:w-72 sm:h-72 rounded-full bg-[#1B3B8B] border-4 border-[#EAB308] shadow-2xl flex flex-col items-center justify-center p-4 overflow-hidden">
            <div className="text-center font-display font-bold text-[#F97316] tracking-wide text-lg sm:text-xl leading-none drop-shadow">
              LES MYSTÈRES DE
            </div>

            {/* Inner Animated Peking Street Window */}
            <div className="my-2.5 w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-[#FDE68A] border-4 border-[#D93829] overflow-hidden relative flex items-end justify-center">
              <svg viewBox="0 0 180 180" className="w-full h-full">
                {/* Yellow Peking avenue */}
                <polygon points="0,180 70,95 110,95 180,180" fill="#FACC15" />
                {/* Shops along street */}
                <polygon points="0,40 70,95 70,130 0,160" fill="#9A3412" stroke="#0F172A" strokeWidth="2" />
                <polygon points="180,40 110,95 110,130 180,160" fill="#1E3A8A" stroke="#0F172A" strokeWidth="2" />
                {/* Fleeing Rickshaw Silhouette */}
                <g transform="translate(86, 102)">
                  <circle cx="8" cy="14" r="6" fill="none" stroke="#0F172A" strokeWidth="2" />
                  <circle cx="22" cy="14" r="6" fill="none" stroke="#0F172A" strokeWidth="2" />
                  <polygon points="10,4 20,0 24,8" fill="#10B981" stroke="#0F172A" strokeWidth="1.5" />
                </g>
                {/* Foreground Detective in Conical Hat */}
                <g transform="translate(22, 86)">
                  <path d="M12 22 L38 22 L42 64 L8 64 Z" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.5" />
                  <circle cx="25" cy="14" r="9" fill="#F3C79D" stroke="#0F172A" strokeWidth="2" />
                  <polygon points="4,12 25,-4 46,12" fill="#D97706" stroke="#0F172A" strokeWidth="2.5" />
                </g>
              </svg>
            </div>

            <div className="text-center font-display font-bold text-[#F97316] tracking-wider text-xl sm:text-2xl leading-none drop-shadow">
              PÉKIN
            </div>
          </div>
        </div>

        {/* Subtitle Banner matching MB Box */}
        <motion.div
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.25, duration: 0.55 }}
          className="mt-5 px-6 py-2 bg-[#1B3B8B] border-2 border-[#EAB308] rounded-md shadow-xl"
        >
          <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#FEF3C7]">
            Le Jeu du Détective Chinois · Édition 3D
          </span>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
          className="mt-4 text-center text-sm text-emerald-100/80 max-w-md"
        >
          Sillonnez Pékin en pousse-pousse, décodez les témoignages secrets et démasquez le coupable avant vos rivaux.
        </motion.p>

        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 10 }}
          onClick={onFinish}
          className="mt-7 inline-flex items-center gap-2.5 px-7 py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white font-semibold text-base shadow-xl border border-amber-300/40 transition-colors cursor-pointer"
        >
          <span>Ouvrir le Livret d’Enquêtes</span>
          <ArrowRight className="w-5 h-5" />
        </motion.button>
      </motion.div>
    </div>
  );
};
