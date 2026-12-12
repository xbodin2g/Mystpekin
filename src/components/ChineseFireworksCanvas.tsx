import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';

interface ChineseFireworksCanvasProps {
  primaryColor: string;
  accentColor: string;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  accent: string;
  trail: Array<{ x: number; y: number }>;
}

interface Spark {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  twinkle: boolean;
}

export const ChineseFireworksCanvas: React.FC<ChineseFireworksCanvasProps> = ({
  primaryColor,
  accentColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    let lastSoundAt = 0;

    const pickBurstPalette = (): { main: string; sub: string } => {
      // 76% dominance of the winning human detective's rickshaw color
      const roll = Math.random();
      if (roll < 0.56) {
        return { main: primaryColor, sub: accentColor };
      }
      if (roll < 0.78) {
        return { main: accentColor, sub: '#FEF08A' };
      }
      return { main: '#FACC15', sub: primaryColor };
    };

    const spawnRocket = (preferSides = true) => {
      const palette = pickBurstPalette();
      const sideBias = preferSides && Math.random() < 0.72;
      const x = sideBias
        ? Math.random() < 0.5
          ? width * (0.08 + Math.random() * 0.24)
          : width * (0.68 + Math.random() * 0.24)
        : width * (0.2 + Math.random() * 0.6);

      rockets.push({
        x,
        y: height + 10,
        vx: (Math.random() - 0.5) * 2.2,
        vy: -(height * (0.0155 + Math.random() * 0.0055)),
        targetY: height * (0.12 + Math.random() * 0.34),
        color: palette.main,
        accent: palette.sub,
        trail: [],
      });
    };

    const burstRocket = (r: Rocket) => {
      const now = performance.now();
      if (now - lastSoundAt > 260) {
        lastSoundAt = now;
        soundEngine.playFireworkBurst();
      }

      const styleRoll = Math.random();
      const count = styleRoll < 0.35 ? 74 : 62;

      if (styleRoll < 0.36) {
        // Double Imperial Peony Ring (primary color outer ring + golden inner core)
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
          const speed = 3.6 + Math.random() * 1.4;
          sparks.push({
            x: r.x,
            y: r.y,
            px: r.x,
            py: r.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: i % 4 === 0 ? '#FFFFFF' : r.color,
            size: 2.3 + Math.random() * 1.2,
            alpha: 1,
            decay: 0.012 + Math.random() * 0.006,
            gravity: 0.048,
            drag: 0.968,
            twinkle: i % 3 === 0,
          });
        }
        for (let j = 0; j < 26; j++) {
          const angle = (j / 26) * Math.PI * 2;
          const speed = 1.6 + Math.random() * 0.7;
          sparks.push({
            x: r.x,
            y: r.y,
            px: r.x,
            py: r.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: r.accent,
            size: 2.0,
            alpha: 1,
            decay: 0.015 + Math.random() * 0.006,
            gravity: 0.04,
            drag: 0.965,
            twinkle: true,
          });
        }
      } else if (styleRoll < 0.72) {
        // Classic Chinese Chrysanthemum Burst
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.4 + Math.pow(Math.random(), 0.55) * 4.4;
          const col =
            Math.random() < 0.72
              ? r.color
              : Math.random() < 0.6
                ? r.accent
                : '#FEF08A';
          sparks.push({
            x: r.x,
            y: r.y,
            px: r.x,
            py: r.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: col,
            size: 1.9 + Math.random() * 1.5,
            alpha: 1,
            decay: 0.011 + Math.random() * 0.008,
            gravity: 0.052,
            drag: 0.965,
            twinkle: Math.random() < 0.45,
          });
        }
      } else {
        // Shimmering Willow Fountain
        for (let i = 0; i < 54; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.8 + Math.random() * 3.1;
          sparks.push({
            x: r.x,
            y: r.y,
            px: r.x,
            py: r.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.6,
            color: i % 5 === 0 ? '#FEF08A' : r.color,
            size: 2.1 + Math.random() * 1.0,
            alpha: 1,
            decay: 0.0085 + Math.random() * 0.005,
            gravity: 0.072,
            drag: 0.972,
            twinkle: true,
          });
        }
      }
    };

    // Immediate opening grand salvo
    spawnRocket(true);
    window.setTimeout(() => spawnRocket(true), 180);
    window.setTimeout(() => spawnRocket(false), 380);

    let nextLaunchAt = performance.now() + 550;
    let rafId = 0;

    const tick = (now: number) => {
      // Soft trail persistence without muddying the underlying backdrop
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      if (now >= nextLaunchAt) {
        spawnRocket(true);
        if (Math.random() < 0.35) {
          spawnRocket(true);
        }
        nextLaunchAt = now + 420 + Math.random() * 480;
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.14;

        ctx.beginPath();
        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          if (t === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.lineTo(r.x, r.y);
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = r.color;
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= -0.8) {
          burstRocket(r);
          rockets.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.px = s.x;
        s.py = s.y;
        s.vx *= s.drag;
        s.vy = s.vy * s.drag + s.gravity;
        s.x += s.vx;
        s.y += s.vy;
        s.alpha -= s.decay;

        if (s.alpha <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = s.twinkle ? 0.55 + Math.random() * 0.45 : 1;
        ctx.globalAlpha = Math.max(0, s.alpha * flicker);
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(s.x, s.y);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.65, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [primaryColor, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[48] pointer-events-none"
    />
  );
};
