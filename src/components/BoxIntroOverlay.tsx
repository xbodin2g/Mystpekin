import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Download, Film, Sparkles } from 'lucide-react';
import boxArtRestored from '../assets/images/box_art_restored_1796894144959.jpg';

interface BoxIntroOverlayProps {
  onFinish: () => void;
}

const PETALS = [
  { left: '8%', delay: 0, duration: 9.5, size: 11 },
  { left: '19%', delay: 2.1, duration: 11, size: 9 },
  { left: '32%', delay: 0.9, duration: 8.8, size: 12 },
  { left: '47%', delay: 3.4, duration: 10.2, size: 10 },
  { left: '64%', delay: 1.5, duration: 9.2, size: 12 },
  { left: '78%', delay: 0.4, duration: 11.4, size: 9 },
  { left: '91%', delay: 2.8, duration: 9.8, size: 11 },
];

export const BoxIntroOverlay: React.FC<BoxIntroOverlayProps> = ({ onFinish }) => {
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  const handleDownloadCleanCover = () => {
    const a = document.createElement('a');
    a.href = boxArtRestored;
    a.download = 'les_mysteres_de_pekin_couverture.jpg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setExportNote('Image de couverture complète téléchargée (.jpg).');
  };

  const handleDownloadMedallionPng = () => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const outSize = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cropCx = img.width * 0.5007;
      const cropCy = img.height * 0.4765;
      const cropR = img.height * 0.342;

      ctx.clearRect(0, 0, outSize, outSize);
      ctx.save();
      ctx.beginPath();
      ctx.arc(outSize / 2, outSize / 2, outSize / 2 - 4, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      ctx.drawImage(
        img,
        cropCx - cropR,
        cropCy - cropR,
        cropR * 2,
        cropR * 2,
        0,
        0,
        outSize,
        outSize,
      );
      ctx.restore();

      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'pekin_medaillon_logo.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setExportNote('Médaillon rond détouré sur fond transparent téléchargé (.png).');
      }, 'image/png');
    };
    img.src = boxArtRestored;
  };

  return (
    <div className="min-h-dvh w-full flex flex-col items-center justify-center bg-[#1D0C08] relative overflow-x-hidden overflow-y-auto pekin-scroll px-4 py-6 sm:p-8">
      {/* Warm Imperial Crimson & Golden Sunset Radial Backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.30) 0%, rgba(217, 56, 41, 0.18) 44%, rgba(29, 12, 8, 0.98) 78%)',
        }}
      />

      {/* Slowly rotating subtle celestial dragon halo behind box cover */}
      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ duration: 75, repeat: Infinity, ease: 'linear' }}
        className="absolute w-[680px] h-[680px] rounded-full border border-dashed border-amber-400/20 pointer-events-none"
      />

      {/* Floating Sakura Petals across the Peking Twilight */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {PETALS.map((p, idx) => (
          <motion.span
            key={idx}
            initial={{ y: -30, x: 0, opacity: 0, rotate: 0 }}
            animate={{
              y: ['0vh', '105vh'],
              x: [0, idx % 2 === 0 ? 45 : -45, idx % 2 === 0 ? -15 : 20],
              opacity: [0, 0.78, 0.78, 0],
              rotate: [0, 180, 360],
            }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              repeat: Infinity,
              ease: 'linear',
            }}
            style={{
              left: p.left,
              width: p.size,
              height: p.size * 0.75,
            }}
            className="absolute top-0 rounded-full bg-gradient-to-br from-pink-200 via-rose-300 to-amber-200 shadow-[0_0_8px_rgba(244,114,182,0.45)]"
          />
        ))}
      </div>

      {/* Left & Right Swaying Traditional Crimson Silk Palace Lanterns (hidden on very small widths) */}
      <div className="hidden lg:flex justify-between w-full max-w-6xl absolute top-0 left-1/2 -translate-x-1/2 px-6 pointer-events-none z-10">
        {[-1, 1].map((side) => (
          <motion.div
            key={side}
            animate={{ rotate: [side * 2.5, -side * 2.5, side * 2.5] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            className="origin-top flex flex-col items-center"
          >
            <div className="w-0.5 h-10 bg-amber-400/80" />
            <div className="w-9 h-2 rounded-full bg-[#451A03] border border-amber-300" />
            <div className="w-12 h-16 rounded-full bg-gradient-to-b from-[#EF4444] via-[#DC2626] to-[#991B1B] border-2 border-amber-300 shadow-[0_0_26px_rgba(245,158,11,0.55)] flex items-center justify-center">
              <span className="font-display text-sm font-bold text-amber-200">福</span>
            </div>
            <div className="w-8 h-2 rounded-full bg-[#451A03] border border-amber-300" />
            <div className="w-1 h-7 bg-gradient-to-b from-amber-300 to-red-500 rounded-b-full" />
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-4xl flex flex-col items-center my-auto"
      >
        {/* Clean Unobstructed Box Cover Artwork (zero badges covering the art!) */}
        <motion.div
          initial={{ scale: 1.03 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full aspect-video rounded-2xl overflow-hidden border-[3px] border-amber-400/80 shadow-[0_28px_80px_rgba(0,0,0,0.78)] bg-[#291510]"
        >
          <img
            src={boxArtRestored}
            alt="Les Mystères de Pékin — Le Jeu du Détective Chinois"
            className="w-full h-full object-cover"
          />

          {/* Subtle warm vignette at bottom edge only */}
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#1D0C08]/75 to-transparent pointer-events-none" />

          {/* Optional Traditional Asian Theatrical Credits Overlay (user-togglable) */}
          {creditsOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 bg-[#1B0906]/90 flex flex-col items-center justify-center p-6 text-center overflow-hidden"
            >
              <motion.div
                initial={{ y: 90, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 1.8, ease: 'easeOut' }}
                className="max-w-lg space-y-3"
              >
                <div className="text-xs font-bold tracking-[0.35em] text-amber-300 uppercase">
                  北京之謎 · Générique d’Ouverture
                </div>
                <div className="w-32 h-0.5 mx-auto bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF8E6]">
                  Les Mystères de Pékin
                </h2>
                <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed">
                  Huit témoins sous les lanternes · Quatre Dragons gardiens · Douze suspects
                  hauts en couleur · Un seul coupable tapi dans l’ombre des ruelles pékinoises.
                </p>
                <div className="grid grid-cols-3 gap-2 pt-2 text-[11px] font-bold text-amber-200">
                  <div className="p-2 rounded-lg border border-amber-400/30 bg-[#2C130D]">
                    Palais de Jade
                  </div>
                  <div className="p-2 rounded-lg border border-amber-400/30 bg-[#2C130D]">
                    Temple du Sage
                  </div>
                  <div className="p-2 rounded-lg border border-amber-400/30 bg-[#2C130D]">
                    Marché de l’Espion
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </motion.div>

        {/* Action & Google Flow Extraction Bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.55 }}
          className="mt-5 sm:mt-6 flex flex-col items-center text-center gap-4 max-w-2xl"
        >
          <p className="text-sm sm:text-base text-amber-100/95 leading-relaxed font-medium">
            Sillonnez les rues animées de Pékin en pousse-pousse, décodez les témoignages secrets
            et démasquez le coupable caché sous l’un des quatre Dragons avant vos rivaux.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onFinish}
              className="inline-flex items-center gap-3 px-8 py-3.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] active:scale-[0.99] text-[#FFF8E6] font-display font-bold text-lg shadow-[0_5px_0_#7F1D1D,0_16px_32px_rgba(0,0,0,0.5)] border-2 border-amber-300/70 transition-all cursor-pointer"
            >
              <span>Ouvrir le Livret d’Enquêtes</span>
              <ArrowRight className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setCreditsOpen((o) => !o)}
              className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-[#381A13] hover:bg-[#4A2218] text-amber-200 font-display font-bold text-sm border-2 border-amber-400/40 shadow-lg transition-colors cursor-pointer"
            >
              <Film className="w-4 h-4 text-amber-300" />
              <span>{creditsOpen ? 'Voir l’illustration' : 'Générique animé'}</span>
            </button>
          </div>

          {/* Clean Asset Extraction Tools for Google Flow Animation */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 text-xs">
            <button
              type="button"
              onClick={handleDownloadCleanCover}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C1510] hover:bg-[#3B1C15] border border-amber-400/35 text-amber-200/90 hover:text-white transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-300" />
              <span>Extraire l’image complète (.jpg)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMedallionPng}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C1510] hover:bg-[#3B1C15] border border-amber-400/35 text-amber-200/90 hover:text-white transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Extraire le médaillon rond (.png)</span>
            </button>
          </div>
          {exportNote && (
            <div className="text-xs font-semibold text-emerald-300">{exportNote}</div>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
};
