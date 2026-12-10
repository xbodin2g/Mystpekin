import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Sparkles } from 'lucide-react';
import boxArtRestored from '../assets/images/box_art_restored_1796894144959.jpg';

interface BoxIntroOverlayProps {
  onFinish: () => void;
}

export const BoxIntroOverlay: React.FC<BoxIntroOverlayProps> = ({ onFinish }) => {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#20100D] relative overflow-x-hidden px-4 py-6 sm:p-8">
      {/* Warm Peking lantern & golden sunset radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(245, 158, 11, 0.28) 0%, rgba(217, 56, 41, 0.16) 42%, rgba(32, 16, 13, 0.98) 78%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-4xl flex flex-col items-center"
      >
        {/* Restored MB Dragon & Medallion Box Cover Artwork */}
        <motion.div
          initial={{ scale: 1.03 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full aspect-video rounded-2xl overflow-hidden border-[3px] border-amber-400/75 shadow-[0_28px_80px_rgba(0,0,0,0.75)] bg-[#291510]"
        >
          <img
            src={boxArtRestored}
            alt="Les Mystères de Pékin — Le Jeu du Détective Chinois"
            className="w-full h-full object-cover"
          />

          {/* Subtle golden top-corner badge */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 px-3.5 py-1.5 rounded-lg bg-[#2A1410]/90 border-2 border-amber-400/65 text-xs font-bold text-amber-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Édition BD 3D Cel-Shading</span>
          </div>

          {/* Subtle vignette at bottom edge */}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#20100D]/85 via-[#20100D]/25 to-transparent pointer-events-none" />
        </motion.div>

        {/* Action Footer */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.55 }}
          className="mt-5 sm:mt-6 flex flex-col items-center text-center gap-4 max-w-xl"
        >
          <p className="text-sm sm:text-base text-amber-100/95 leading-relaxed font-medium">
            Sillonnez les rues illuminées de Pékin en pousse-pousse, décodez les témoignages secrets
            et démasquez le coupable caché sous l’un des quatre Dragons avant vos rivaux.
          </p>

          <button
            type="button"
            onClick={onFinish}
            className="inline-flex items-center gap-3 px-8 py-3.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] active:scale-[0.99] text-[#FFF8E6] font-display font-bold text-lg shadow-[0_5px_0_#7F1D1D,0_16px_32px_rgba(0,0,0,0.5)] border-2 border-amber-300/70 transition-all cursor-pointer"
          >
            <span>Ouvrir le Livret d’Enquêtes</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </motion.div>
      </motion.div>
    </div>
  );
};
