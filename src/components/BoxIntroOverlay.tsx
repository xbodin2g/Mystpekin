import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Sparkles } from 'lucide-react';
import boxArtRestored from '../assets/images/box_art_restored_1796894144959.jpg';

interface BoxIntroOverlayProps {
  onFinish: () => void;
}

export const BoxIntroOverlay: React.FC<BoxIntroOverlayProps> = ({ onFinish }) => {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0D1418] relative overflow-x-hidden px-4 py-6 sm:p-8">
      {/* Warm twilight radial aura behind the box artwork */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(27, 138, 107, 0.24) 0%, rgba(234, 179, 8, 0.08) 38%, rgba(13, 20, 24, 0.98) 76%)',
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
          className="relative w-full aspect-video rounded-2xl overflow-hidden border-2 border-amber-400/55 shadow-[0_28px_80px_rgba(0,0,0,0.75)] bg-[#14201C]"
        >
          <img
            src={boxArtRestored}
            alt="Les Mystères de Pékin — Le Jeu du Détective Chinois"
            className="w-full h-full object-cover"
          />

          {/* Subtle golden top-corner badge */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 px-3 py-1 rounded-lg bg-[#0D1418]/85 border border-amber-400/45 text-[11px] sm:text-xs font-semibold text-amber-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Édition 3D Cel-Shading</span>
          </div>

          {/* Subtle vignette at bottom edge */}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0D1418]/85 via-[#0D1418]/25 to-transparent pointer-events-none" />
        </motion.div>

        {/* Action Footer */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.55 }}
          className="mt-5 sm:mt-6 flex flex-col items-center text-center gap-4 max-w-xl"
        >
          <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed">
            Sillonnez les rues de Pékin en pousse-pousse, décodez les témoignages secrets
            et démasquez le coupable caché sous l’un des quatre Dragons avant vos rivaux.
          </p>

          <button
            type="button"
            onClick={onFinish}
            className="inline-flex items-center gap-3 px-8 py-3.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] active:scale-[0.99] text-white font-semibold text-base shadow-2xl border border-amber-300/45 transition-all cursor-pointer"
          >
            <span>Ouvrir le Livret d’Enquêtes</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </motion.div>
      </motion.div>
    </div>
  );
};
