import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { JkBrandLogo } from './JkBrandLogo';

interface SplashScreenProps {
  onFinish: () => void;
  appVersion?: string;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  appVersion = 'v2.0',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const durationMs = prefersReducedMotion ? 900 : 2550;
    const fadeDurationMs = 280;

    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, durationMs);

    const finishTimer = window.setTimeout(() => {
      onFinish();
    }, durationMs + fadeDurationMs);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinish, prefersReducedMotion]);

  return (
    <motion.div
      role="status"
      aria-label="Loading JK Sport TV"
      initial={{ opacity: 1, scale: 1 }}
      animate={exiting ? { opacity: 0, scale: 1.04 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="fixed inset-0 z-[100] bg-[#060913] text-white overflow-hidden select-none flex flex-col items-center justify-center px-6"
    >
      {/* Flowing 4-corner silk waves */}
      <svg
        viewBox="0 0 430 932"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <radialGradient id="splashCenterGlow" cx="50%" cy="44%" r="60%">
            <stop offset="0%" stopColor="#0E1B36" />
            <stop offset="100%" stopColor="#060913" />
          </radialGradient>
          <linearGradient id="spWaveTL" x1="0" y1="0" x2="210" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00D4FF" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#1655FF" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#050E26" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="spWaveTR" x1="430" y1="0" x2="230" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF2424" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#FF5916" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#280508" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="spWaveRedB" x1="0" y1="720" x2="200" y2="932" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF1A2C" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#750817" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="spWaveBlueB" x1="340" y1="680" x2="180" y2="932" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0088FF" stopOpacity="0.75" />
            <stop offset="60%" stopColor="#1442CC" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#061233" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="spWaveYellowB" x1="0" y1="815" x2="245" y2="932" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFD60A" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#FF7A00" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id="spWaveGreenB" x1="190" y1="932" x2="430" y2="825" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00E065" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#04874B" stopOpacity="0.82" />
          </linearGradient>
        </defs>

        <rect width="430" height="932" fill="url(#splashCenterGlow)" />

        <motion.path
          d="M0,0 L265,0 C190,82 104,112 0,235 Z"
          fill="url(#spWaveTL)"
          animate={prefersReducedMotion ? undefined : { x: [0, 10, -4, 0], y: [0, 6, -3, 0] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M180,0 L430,0 L430,232 C335,140 266,74 180,0 Z"
          fill="url(#spWaveTR)"
          animate={prefersReducedMotion ? undefined : { x: [0, -10, 4, 0], y: [0, 5, -4, 0] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M0,680 C78,746 155,838 250,932 L0,932 Z"
          fill="url(#spWaveRedB)"
          animate={prefersReducedMotion ? undefined : { y: [0, -8, 4, 0] }}
          transition={{ duration: 5.0, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M112,932 C232,782 335,670 430,652 L430,932 Z"
          fill="url(#spWaveBlueB)"
          animate={prefersReducedMotion ? undefined : { y: [0, 7, -6, 0] }}
          transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M0,830 C82,782 180,848 268,932 L0,932 Z"
          fill="url(#spWaveYellowB)"
          animate={prefersReducedMotion ? undefined : { x: [0, 8, -4, 0] }}
          transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M146,932 C240,848 335,792 430,838 L430,932 Z"
          fill="url(#spWaveGreenB)"
          animate={prefersReducedMotion ? undefined : { x: [0, -8, 4, 0] }}
          transition={{ duration: 4.9, repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>

      {/* Center 3D Physics Hero */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div style={{ perspective: '960px' }}>
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0, scale: 0.9 }
                : { opacity: 0, scale: 0.42, rotateY: -42, rotateX: 26, y: 32 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1, scale: 1 }
                : { opacity: 1, scale: 1, rotateY: 0, rotateX: 0, y: 0 }
            }
            transition={{
              type: 'spring',
              stiffness: 175,
              damping: 14,
              mass: 0.9,
            }}
            style={{ transformStyle: 'preserve-3d' }}
          >
            <motion.div
              animate={
                prefersReducedMotion
                  ? undefined
                  : {
                      y: [0, -6, 0, 5, 0],
                      rotateY: [-5, 5, -5],
                      rotateX: [3, -3, 3],
                    }
              }
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformStyle: 'preserve-3d' }}
            >
              <JkBrandLogo className="w-36 h-36 sm:w-44 sm:h-44" glow />
            </motion.div>
          </motion.div>
        </div>

        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 0.2 }}
          className="mt-3 flex flex-col items-center"
        >
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
            JK Sport TV
          </h1>
          <p className="mt-2 text-sm sm:text-base font-medium tracking-wide text-[#D2D8E6]">
            Live | Sports | Movies | Shows
          </p>

          {/* 4-Color Animated Progress Pill */}
          <div className="mt-8 w-52 h-2 rounded-full bg-[#1A2234] overflow-hidden shadow-[0_0_24px_rgba(0,180,255,0.18)]">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                duration: prefersReducedMotion ? 0.75 : 2.3,
                delay: 0.16,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                transformOrigin: 'left center',
                background:
                  'linear-gradient(90deg, #0095FF 0%, #007BFF 28%, #FF2430 33%, #FF2430 54%, #FFD814 60%, #FFD814 78%, #00D65B 84%, #00D65B 100%)',
              }}
              className="w-full h-full rounded-full"
            />
          </div>

          <span className="mt-3 text-xs sm:text-sm font-medium text-[#98A4BC]">
            Loading...
          </span>
        </motion.div>
      </div>

      {/* Bottom App Version Footer */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.35 }}
        className="absolute bottom-6 inset-x-0 z-10 flex flex-col items-center gap-1 pb-safe"
      >
        <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums tracking-wider text-white/80">
          <span>JK Sport TV</span>
          <span aria-hidden="true" className="text-white/35">·</span>
          <span className="text-cyan-300 font-semibold">{appVersion}</span>
        </div>
        <span className="text-[11px] text-white/45 tracking-wide">
          Powered by Hotstar Pro Engine
        </span>
      </motion.div>
    </motion.div>
  );
};
