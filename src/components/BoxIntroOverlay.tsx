import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Play, SkipForward, Volume2, VolumeX } from 'lucide-react';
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
  const [introStage, setIntroStage] = useState<'video' | 'cover'>('video');
  const [videoMuted, setVideoMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const introVideoSrc = `${import.meta.env.BASE_URL}assets/aistudio/1796937700226_5e046a43.mp4`;

  const toggleVideoMute = () => {
    setVideoMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
      }
      return next;
    });
  };

  const replayVideo = () => {
    setIntroStage('video');
    window.setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        void videoRef.current.play().catch(() => {});
      }
    }, 30);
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

      {/* Floating Sakura Petals across Peking */}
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

      {/* Left & Right Swaying Traditional Crimson Silk Palace Lanterns */}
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
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-4xl flex flex-col items-center my-auto"
      >
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden border-[3px] border-amber-400/80 shadow-[0_28px_80px_rgba(0,0,0,0.78)] bg-[#1B0906]">
          {introStage === 'video' ? (
            <>
              <video
                ref={videoRef}
                src={introVideoSrc}
                autoPlay
                muted={videoMuted}
                playsInline
                onEnded={() => setIntroStage('cover')}
                onError={() => setIntroStage('cover')}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 right-3 flex items-center gap-2 z-10">
                <button
                  type="button"
                  onClick={toggleVideoMute}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1D0C08]/85 hover:bg-[#381A13] border border-amber-400/50 text-amber-200 text-xs font-bold shadow-lg cursor-pointer"
                  title={videoMuted ? 'Activer le son de la vidéo' : 'Couper le son'}
                >
                  {videoMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{videoMuted ? 'Son coupé' : 'Son actif'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIntroStage('cover')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#D93829]/90 hover:bg-[#B91C1C] border border-amber-300/60 text-white text-xs font-bold shadow-lg cursor-pointer"
                >
                  <span>Passer la vidéo</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full relative"
            >
              <img
                src={boxArtRestored}
                alt="Les Mystères de Pékin — Le Jeu du Détective Chinois"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#1D0C08]/75 to-transparent pointer-events-none" />
            </motion.div>
          )}
        </div>

        {/* Action Bar */}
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

            {introStage === 'cover' && (
              <button
                type="button"
                onClick={replayVideo}
                className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-[#381A13] hover:bg-[#4A2218] text-amber-200 font-display font-bold text-sm border-2 border-amber-400/40 shadow-lg transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 text-amber-300" />
                <span>Revoir l’animation</span>
              </button>
            )}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};
