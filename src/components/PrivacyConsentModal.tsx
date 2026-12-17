import React, { useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { Check, ChevronRight, Globe2, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react';
import { JkBrandLogo } from './JkBrandLogo';

interface PrivacyConsentModalProps {
  open: boolean;
  appVersion?: string;
  readOnly?: boolean;
  onAccept: () => void;
  onClose?: () => void;
}

export const PrivacyConsentModal: React.FC<PrivacyConsentModalProps> = ({
  open,
  appVersion = 'v2.0',
  readOnly = false,
  onAccept,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [acknowledged, setAcknowledged] = useState(true);
  const [exiting, setExiting] = useState(false);

  // Smooth 3D pointer tilt physics on desktop/pointer devices
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-4.5, 4.5]), {
    stiffness: 180,
    damping: 22,
  });
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [4.5, -4.5]), {
    stiffness: 180,
    damping: 22,
  });

  if (!open) return null;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const handleConfirm = () => {
    if (!acknowledged && !readOnly) return;
    setExiting(true);
    window.setTimeout(() => {
      setExiting(false);
      if (readOnly && onClose) {
        onClose();
      } else {
        onAccept();
      }
    }, 220);
  };

  const disclosures = [
    {
      id: 'source',
      icon: Globe2,
      accent: 'from-cyan-400/25 to-blue-500/10 text-cyan-300 border-cyan-400/30',
      title: 'Third-Party Sources & Custom Design',
      body: 'Live sports scores, match schedules, and Live TV feeds inside JK Sport TV are aggregated from external public third-party websites. Only the player experience, layout, and custom UI design are crafted by JK Sport TV.',
    },
    {
      id: 'disclaimer',
      icon: ShieldAlert,
      accent: 'from-rose-500/25 to-orange-500/10 text-rose-300 border-rose-400/30',
      title: 'Entertainment Purpose & Zero Liability',
      body: 'We do not host, upload, own, or control any external live video streams or channels. All content is provided strictly for personal sports entertainment—we hold no legal or operational responsibility for external stream availability or accuracy.',
    },
    {
      id: 'privacy',
      icon: Smartphone,
      accent: 'from-emerald-400/25 to-teal-500/10 text-emerald-300 border-emerald-400/30',
      title: 'Privacy Policy · On-Device Storage Only',
      body: 'No mandatory sign-up or personal tracking. Your saved matches, favorite channels, reminders, and player preferences stay stored securely on your own device storage.',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy and Terms Disclaimer"
      className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-[#040711]/92 backdrop-blur-2xl"
      style={{ perspective: '1200px' }}
    >
      {/* Liquid Morphing 4-Color Physics Blobs Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  x: [0, 36, -24, 0],
                  y: [0, -28, 22, 0],
                  scale: [1, 1.14, 0.92, 1],
                  borderRadius: [
                    '42% 58% 63% 37% / 44% 40% 60% 56%',
                    '60% 40% 44% 56% / 55% 63% 37% 45%',
                    '46% 54% 58% 42% / 38% 58% 42% 62%',
                    '42% 58% 63% 37% / 44% 40% 60% 56%',
                  ],
                }
          }
          transition={{ duration: 9.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-24 -left-20 w-80 h-80 bg-cyan-500/25 blur-3xl"
        />
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  x: [0, -34, 24, 0],
                  y: [0, 30, -20, 0],
                  scale: [1, 0.9, 1.16, 1],
                  borderRadius: [
                    '58% 42% 38% 62% / 54% 46% 54% 46%',
                    '39% 61% 62% 38% / 48% 36% 64% 52%',
                    '52% 48% 42% 58% / 62% 54% 46% 38%',
                    '58% 42% 38% 62% / 54% 46% 54% 46%',
                  ],
                }
          }
          transition={{ duration: 10.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-20 -right-20 w-80 h-80 bg-rose-500/22 blur-3xl"
        />
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  x: [0, 28, -22, 0],
                  y: [0, -24, 18, 0],
                  scale: [1, 1.12, 0.94, 1],
                }
          }
          transition={{ duration: 8.6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-24 left-6 w-72 h-72 rounded-full bg-amber-400/18 blur-3xl"
        />
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  x: [0, -26, 20, 0],
                  y: [0, 22, -26, 0],
                  scale: [1, 1.15, 0.92, 1],
                }
          }
          transition={{ duration: 9.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-24 right-4 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl"
        />
      </div>

      {/* 3D Spring Physics Liquid-Glass Card */}
      <motion.div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        initial={
          prefersReducedMotion
            ? { opacity: 0, scale: 0.96 }
            : { opacity: 0, scale: 0.84, y: 42, rotateX: 16, rotateY: -6 }
        }
        animate={
          exiting
            ? { opacity: 0, scale: 0.92, y: 20 }
            : { opacity: 1, scale: 1, y: 0, rotateX: 0, rotateY: 0 }
        }
        transition={{ type: 'spring', stiffness: 200, damping: 18, mass: 0.9 }}
        style={{
          transformStyle: 'preserve-3d',
          rotateX: prefersReducedMotion ? 0 : rotateX,
          rotateY: prefersReducedMotion ? 0 : rotateY,
        }}
        className="relative w-full max-w-xl my-auto rounded-[28px] overflow-hidden border border-white/15 bg-gradient-to-b from-[#111C36]/92 via-[#0A1124]/95 to-[#060913]/98 shadow-[0_32px_90px_-12px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.2)]"
      >
        {/* 4-Color Liquid Top Spectrum Rim */}
        <div className="jk-spectrum-line h-1.5 w-full" />

        {/* Subtle Liquid Shimmer Highlight Sweep */}
        {!prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            animate={{ x: ['-120%', '220%'] }}
            transition={{ duration: 4.8, repeat: Infinity, repeatDelay: 2.2, ease: 'easeInOut' }}
            className="pointer-events-none absolute top-0 left-0 h-40 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent"
          />
        )}

        <div className="relative z-10 p-5 sm:p-7 flex flex-col gap-5 max-h-[88dvh] overflow-y-auto">
          {/* Header Lockup */}
          <div className="flex items-center gap-4">
            <motion.div
              animate={
                prefersReducedMotion
                  ? undefined
                  : { y: [0, -4, 0], rotateY: [-6, 6, -6] }
              }
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-14 h-14 rounded-2xl bg-[#070B17]/90 border border-white/15 flex items-center justify-center shrink-0 shadow-[0_12px_28px_-6px_rgba(0,212,255,0.35)]"
            >
              <JkBrandLogo className="w-11 h-11" />
            </motion.div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 tracking-wide">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Privacy Policy &amp; Terms of Use</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-0.5 leading-tight">
                Welcome to JK Sport TV
              </h2>
              <p className="text-xs text-slate-300/80 mt-0.5">
                Please review how external streams &amp; app design work before entering.
              </p>
            </div>
          </div>

          {/* Staggered Liquid-Glass Disclosure Clauses */}
          <div className="flex flex-col gap-3">
            {disclosures.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.id}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 240,
                    damping: 20,
                    delay: 0.08 + idx * 0.08,
                  }}
                  className="rounded-2xl p-3.5 sm:p-4 bg-white/[0.04] border border-white/10 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br border flex items-center justify-center shrink-0 ${item.accent}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-300/90 leading-relaxed mt-1">
                        {item.body}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Interactive Consent Switch */}
          {!readOnly && (
            <button
              type="button"
              onClick={() => setAcknowledged((v) => !v)}
              className="min-h-[48px] w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/12 flex items-center gap-3 text-left transition-colors cursor-pointer"
            >
              <span
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                  acknowledged
                    ? 'bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-[0_0_14px_rgba(0,212,255,0.5)]'
                    : 'bg-white/10 border border-white/25 text-transparent'
                }`}
              >
                <Check className="w-4 h-4 stroke-[3]" />
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-100 leading-snug">
                I understand JK Sport TV uses external public sources purely for entertainment and holds zero liability for third-party streams.
              </span>
            </button>
          )}

          {/* Liquid 3D CTA Button + Bottom Version */}
          <div className="flex flex-col gap-3 pt-1">
            <motion.button
              type="button"
              disabled={!acknowledged && !readOnly}
              whileHover={prefersReducedMotion ? undefined : { scale: 1.015 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}
              onClick={handleConfirm}
              className="relative overflow-hidden min-h-[50px] w-full rounded-2xl font-bold text-sm sm:text-base text-slate-950 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-[0_12px_30px_-6px_rgba(0,212,255,0.55)]"
              style={{
                background:
                  'linear-gradient(135deg, #4FE8FF 0%, #00D4FF 45%, #38BDF8 100%)',
              }}
            >
              {!prefersReducedMotion && (
                <motion.span
                  aria-hidden="true"
                  animate={{ x: ['-100%', '220%'] }}
                  transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                />
              )}
              <span className="relative z-10">
                {readOnly ? 'Close Policy & Return' : 'Agree & Enter JK Sport TV'}
              </span>
              <ChevronRight className="w-5 h-5 relative z-10" />
            </motion.button>

            <div className="flex items-center justify-center gap-2 text-[11px] font-mono tabular-nums text-slate-400">
              <span>JK Sport TV</span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-300 font-semibold">{appVersion}</span>
              <span aria-hidden="true">·</span>
              <span>Entertainment Only</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
