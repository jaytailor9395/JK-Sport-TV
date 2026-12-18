import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { ThemeMode } from '../types';

export type IdleSceneId =
  | 'kite'
  | 'cricket'
  | 'tennis'
  | 'football'
  | 'basketball'
  | 'hockey'
  | 'skate'
  | 'swim'
  | 'livetv'
  | 'multiview'
  | 'boxing'
  | 'tabletennis';

interface IdleSceneMeta {
  id: IdleSceneId;
  title: string;
  subtitle: string;
}

const IDLE_SCENES: IdleSceneMeta[] = [
  { id: 'kite', title: 'Kite Festival Breeze', subtitle: 'Tap anywhere to jump back into live sports' },
  { id: 'cricket', title: 'Cricket Sixer Time', subtitle: 'Stadium lights are warm and waiting' },
  { id: 'tennis', title: 'Baseline Tennis Rally', subtitle: 'Catch every live set when you return' },
  { id: 'football', title: 'Top-Corner Goal Kick', subtitle: 'Live match action is one tap away' },
  { id: 'basketball', title: 'Downtown Swish', subtitle: 'Move or tap to resume browsing' },
  { id: 'hockey', title: 'Ice Rink Breakaway', subtitle: 'Cool vibes while your feed rests' },
  { id: 'skate', title: 'Kickflip Warmup', subtitle: 'Touch or scroll anytime to wake up' },
  { id: 'swim', title: 'Poolside Lap Break', subtitle: 'Live streams stay paused until you tap' },
  { id: 'livetv', title: 'JK Live TV Lounge', subtitle: 'Global sports channels ready whenever you are' },
  { id: 'multiview', title: 'Multi-View Control Wall', subtitle: 'Pin up to 4 live games side-by-side' },
  { id: 'boxing', title: 'Ring Bell Intermission', subtitle: 'Ready for the next round of matches' },
  { id: 'tabletennis', title: 'Table Tennis Spin Rally', subtitle: 'Tap anywhere to get back in the game' },
];

interface IdleScreensaverOverlayProps {
  theme: ThemeMode;
  paused?: boolean;
  idleDelayMs?: number;
  spreadDurationMs?: number;
}

function renderMiniSceneSvg(sceneId: IdleSceneId) {
  switch (sceneId) {
    case 'kite':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Drifting clouds */}
          <g className="jk-anim-wave opacity-75">
            <rect x="14" y="18" width="28" height="10" rx="5" fill="#93C5FD" fillOpacity="0.45" />
            <rect x="128" y="24" width="32" height="10" rx="5" fill="#93C5FD" fillOpacity="0.35" />
          </g>
          {/* Red-Gold Diamond Kite */}
          <g className="jk-anim-float" style={{ transformOrigin: '64px 44px' }}>
            <polygon points="64,14 90,42 64,70 38,42" fill="#FF2438" stroke="#FFD60A" strokeWidth="2.5" />
            <polygon points="64,14 90,42 64,42" fill="#FFD60A" fillOpacity="0.85" />
            <line x1="64" y1="14" x2="64" y2="70" stroke="#FFFBEB" strokeWidth="1.5" />
            <line x1="38" y1="42" x2="90" y2="42" stroke="#FFFBEB" strokeWidth="1.5" />
            {/* Cute eyes */}
            <circle cx="57" cy="39" r="2" fill="#060913" />
            <circle cx="71" cy="39" r="2" fill="#060913" />
            <path d="M58 47 Q64 52 70 47" stroke="#060913" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            {/* Tail */}
            <path d="M64 70 Q54 84 62 96 Q70 105 58 112" stroke="#00D4FF" strokeWidth="2.2" fill="none" strokeDasharray="4 3" />
          </g>
          {/* Secondary Cyan-Green Kite */}
          <g className="jk-anim-bob" style={{ transformOrigin: '130px 56px' }}>
            <polygon points="130,34 148,52 130,70 112,52" fill="#00D4FF" stroke="#00D860" strokeWidth="2" />
            <polygon points="130,34 148,52 130,52" fill="#00D860" fillOpacity="0.85" />
            <path d="M130 70 Q138 84 128 96" stroke="#FFD60A" strokeWidth="2" fill="none" />
          </g>
          {/* Spinning Firki Spool */}
          <g className="jk-anim-spin" style={{ transformOrigin: '154px 96px' }}>
            <circle cx="154" cy="96" r="10" fill="#00D4FF" fillOpacity="0.25" stroke="#00D4FF" strokeWidth="2" />
            <line x1="146" y1="96" x2="162" y2="96" stroke="#FFD60A" strokeWidth="2" />
            <line x1="154" y1="88" x2="154" y2="104" stroke="#FFD60A" strokeWidth="2" />
          </g>
        </svg>
      );

    case 'cricket':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Pitch */}
          <rect x="20" y="92" width="140" height="10" rx="5" fill="#00D860" fillOpacity="0.35" />
          {/* Stumps */}
          <g stroke="#FFD60A" strokeWidth="3.5" strokeLinecap="round">
            <line x1="36" y1="54" x2="36" y2="94" />
            <line x1="44" y1="54" x2="44" y2="94" />
            <line x1="52" y1="54" x2="52" y2="94" />
            <line x1="34" y1="54" x2="54" y2="54" stroke="#00D4FF" strokeWidth="2.5" />
          </g>
          {/* Swinging Bat */}
          <g className="jk-anim-float" style={{ transformOrigin: '68px 72px' }}>
            <rect x="64" y="42" width="10" height="34" rx="3" fill="#FDE68A" stroke="#D97706" strokeWidth="2" transform="rotate(-24 69 58)" />
            <rect x="60" y="28" width="5" height="16" rx="2" fill="#00D4FF" transform="rotate(-24 69 58)" />
          </g>
          {/* Sixer Crimson Ball */}
          <g className="jk-anim-arc" style={{ transformOrigin: '96px 52px' }}>
            <circle cx="96" cy="52" r="9" fill="#FF2438" stroke="#FFF" strokeWidth="1.5" />
            <path d="M90 48 Q96 52 102 56" stroke="#FFF" strokeWidth="1.4" strokeDasharray="2 2" fill="none" />
          </g>
          {/* Cheer spark */}
          <circle cx="148" cy="24" r="3" fill="#FFD60A" className="jk-anim-bob" />
          <circle cx="122" cy="18" r="2.5" fill="#00D4FF" className="jk-anim-float" />
        </svg>
      );

    case 'tennis':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          <rect x="18" y="88" width="144" height="12" rx="4" fill="#0EA5E9" fillOpacity="0.28" stroke="#00D4FF" strokeOpacity="0.5" />
          {/* Center Net */}
          <rect x="87" y="54" width="6" height="38" rx="2" fill="#E2E8F0" />
          <line x1="76" y1="64" x2="104" y2="64" stroke="#94A3B8" strokeWidth="1.2" strokeDasharray="2 2" />
          {/* Left & Right Rackets */}
          <g className="jk-anim-glove-l" style={{ transformOrigin: '34px 72px' }}>
            <ellipse cx="34" cy="60" rx="11" ry="14" fill="#00D4FF" fillOpacity="0.3" stroke="#00D4FF" strokeWidth="2.5" />
            <line x1="34" y1="74" x2="34" y2="90" stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" />
          </g>
          <g className="jk-anim-glove-r" style={{ transformOrigin: '146px 72px' }}>
            <ellipse cx="146" cy="60" rx="11" ry="14" fill="#FF2438" fillOpacity="0.3" stroke="#FF2438" strokeWidth="2.5" />
            <line x1="146" y1="74" x2="146" y2="90" stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" />
          </g>
          {/* Neon Tennis Ball */}
          <g className="jk-anim-rally" style={{ transformOrigin: '90px 52px' }}>
            <circle cx="90" cy="52" r="8" fill="#D9F99D" stroke="#65A30D" strokeWidth="1.8" />
            <path d="M84 48 Q90 52 84 56 M96 48 Q90 52 96 56" stroke="#FFFFFF" strokeWidth="1.3" fill="none" />
          </g>
        </svg>
      );

    case 'football':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Pitch grass */}
          <rect x="16" y="92" width="148" height="10" rx="5" fill="#00D860" fillOpacity="0.45" />
          {/* Goalpost */}
          <path d="M108 92 V38 H154 V92" fill="none" stroke="#F8FAFC" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M114 44 H148 M114 58 H148 M114 72 H148 M125 40 V90 M139 40 V90" stroke="#94A3B8" strokeWidth="1.2" strokeOpacity="0.6" />
          {/* Soccer Ball */}
          <g className="jk-anim-arc" style={{ transformOrigin: '68px 72px' }}>
            <circle cx="68" cy="72" r="12" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
            <polygon points="68,66 73,70 71,76 65,76 63,70" fill="#0F172A" />
          </g>
          <circle cx="132" cy="28" r="3" fill="#FFD60A" className="jk-anim-bob" />
        </svg>
      );

    case 'basketball':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Backboard & Rim */}
          <rect x="118" y="24" width="38" height="28" rx="4" fill="#FFFFFF" fillOpacity="0.16" stroke="#00D4FF" strokeWidth="2.2" />
          <rect x="128" y="34" width="18" height="12" rx="2" fill="none" stroke="#FF2438" strokeWidth="1.8" />
          <line x1="112" y1="48" x2="132" y2="48" stroke="#F97316" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M114 49 L118 68 L126 68 L130 49" fill="none" stroke="#E2E8F0" strokeWidth="1.6" strokeDasharray="3 2" />
          {/* Swishing Basketball */}
          <g className="jk-anim-arc" style={{ transformOrigin: '78px 60px' }}>
            <circle cx="78" cy="60" r="12" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
            <path d="M66 60 H90 M78 48 V72" stroke="#431407" strokeWidth="1.4" />
          </g>
          <rect x="24" y="94" width="132" height="8" rx="4" fill="#F59E0B" fillOpacity="0.28" />
        </svg>
      );

    case 'hockey':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          <rect x="18" y="84" width="144" height="14" rx="7" fill="#BAE6FD" fillOpacity="0.35" stroke="#38BDF8" strokeOpacity="0.5" />
          {/* Crossed Hockey Sticks */}
          <g className="jk-anim-glove-l" style={{ transformOrigin: '48px 74px' }}>
            <path d="M32 34 L54 84 L70 84" fill="none" stroke="#00D4FF" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g className="jk-anim-glove-r" style={{ transformOrigin: '132px 74px' }}>
            <path d="M148 34 L126 84 L110 84" fill="none" stroke="#FF2438" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {/* Gliding Puck */}
          <g className="jk-anim-rally" style={{ transformOrigin: '90px 82px' }}>
            <ellipse cx="90" cy="82" rx="10" ry="4.5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.8" />
          </g>
          {/* Ice sparkles */}
          <circle cx="52" cy="34" r="2.5" fill="#E0F2FE" className="jk-anim-bob" />
          <circle cx="128" cy="30" r="2.5" fill="#7DD3FC" className="jk-anim-float" />
        </svg>
      );

    case 'skate':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Ramp */}
          <path d="M18 96 Q68 96 92 74 V96 Z" fill="#00D4FF" fillOpacity="0.24" stroke="#00D4FF" strokeWidth="2" />
          <rect x="92" y="90" width="70" height="6" rx="3" fill="#334155" />
          {/* Kickflipping Skateboard */}
          <g className="jk-anim-skate" style={{ transformOrigin: '90px 68px' }}>
            <rect x="66" y="64" width="48" height="7" rx="3.5" fill="#FFD60A" stroke="#FF2438" strokeWidth="2" />
            <circle cx="76" cy="74" r="4" fill="#00D4FF" stroke="#0F172A" strokeWidth="1.5" />
            <circle cx="104" cy="74" r="4" fill="#00D860" stroke="#0F172A" strokeWidth="1.5" />
          </g>
        </svg>
      );

    case 'swim':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Water waves */}
          <path
            d="M16 74 Q36 64 56 74 T96 74 T136 74 T164 74 V98 H16 Z"
            fill="#00D4FF"
            fillOpacity="0.32"
            className="jk-anim-wave"
          />
          <path
            d="M16 82 Q36 74 56 82 T96 82 T136 82 T164 82"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            className="jk-anim-wave"
          />
          {/* Cute swimmer cap & goggles */}
          <g className="jk-anim-bob" style={{ transformOrigin: '90px 58px' }}>
            <circle cx="90" cy="60" r="14" fill="#FFD60A" stroke="#0F172A" strokeWidth="2" />
            <rect x="78" y="55" width="10" height="7" rx="3" fill="#00D4FF" stroke="#0F172A" strokeWidth="1.5" />
            <rect x="92" y="55" width="10" height="7" rx="3" fill="#00D4FF" stroke="#0F172A" strokeWidth="1.5" />
            <line x1="88" y1="58" x2="92" y2="58" stroke="#0F172A" strokeWidth="2" />
          </g>
          {/* Splash bubbles */}
          <circle cx="56" cy="48" r="3" fill="#7DD3FC" className="jk-anim-float" />
          <circle cx="126" cy="44" r="3.5" fill="#7DD3FC" className="jk-anim-float" />
        </svg>
      );

    case 'livetv':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Signal waves */}
          <path d="M72 24 Q90 12 108 24" fill="none" stroke="#00D4FF" strokeWidth="2.5" strokeLinecap="round" className="jk-anim-bob" />
          <path d="M62 18 Q90 2 118 18" fill="none" stroke="#00D860" strokeWidth="2" strokeLinecap="round" className="jk-anim-float" />
          {/* TV Antennae */}
          <line x1="76" y1="36" x2="64" y2="20" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="104" y1="36" x2="116" y2="20" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          {/* Retro-Modern JK TV */}
          <g className="jk-anim-bob">
            <rect x="44" y="36" width="92" height="62" rx="14" fill="#0F1B35" stroke="#00D4FF" strokeWidth="2.5" />
            <rect x="52" y="44" width="60" height="46" rx="8" fill="#060913" stroke="#1E293B" />
            {/* 4-Color Play Triangle inside TV */}
            <polygon points="75,57 95,67 75,77" fill="#00D4FF" />
            <polygon points="75,57 95,67 82,67" fill="#FF2438" />
            <polygon points="75,77 95,67 82,67" fill="#00D860" />
            {/* Knobs */}
            <circle cx="124" cy="54" r="4.5" fill="#FFD60A" />
            <circle cx="124" cy="68" r="4.5" fill="#FF2438" />
            <rect x="119" y="79" width="10" height="3" rx="1.5" fill="#00D860" />
          </g>
        </svg>
      );

    case 'multiview':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          <g className="jk-anim-bob">
            {/* 4 Live Multi-View Tiles */}
            <rect x="34" y="22" width="52" height="34" rx="7" fill="#0F1B35" stroke="#00D4FF" strokeWidth="2" />
            <circle cx="44" cy="31" r="2.5" fill="#FF2438" />
            <rect x="50" y="29" width="24" height="4" rx="2" fill="#00D4FF" fillOpacity="0.6" />
            <rect x="44" y="40" width="32" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.2" />

            <rect x="94" y="22" width="52" height="34" rx="7" fill="#0F1B35" stroke="#FF2438" strokeWidth="2" />
            <circle cx="104" cy="31" r="2.5" fill="#FF2438" />
            <rect x="110" y="29" width="24" height="4" rx="2" fill="#FF2438" fillOpacity="0.6" />
            <rect x="104" y="40" width="32" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.2" />

            <rect x="34" y="64" width="52" height="34" rx="7" fill="#0F1B35" stroke="#FFD60A" strokeWidth="2" />
            <circle cx="44" cy="73" r="2.5" fill="#FFD60A" />
            <rect x="50" y="71" width="24" height="4" rx="2" fill="#FFD60A" fillOpacity="0.6" />
            <rect x="44" y="82" width="32" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.2" />

            <rect x="94" y="64" width="52" height="34" rx="7" fill="#0F1B35" stroke="#00D860" strokeWidth="2" />
            <circle cx="104" cy="73" r="2.5" fill="#00D860" />
            <rect x="110" y="71" width="24" height="4" rx="2" fill="#00D860" fillOpacity="0.6" />
            <rect x="104" y="82" width="32" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.2" />
          </g>
        </svg>
      );

    case 'boxing':
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Ring ropes */}
          <line x1="18" y1="86" x2="162" y2="86" stroke="#FF2438" strokeWidth="2.5" strokeOpacity="0.6" />
          <line x1="18" y1="98" x2="162" y2="98" stroke="#00D4FF" strokeWidth="2.5" strokeOpacity="0.6" />
          {/* Left Red Glove */}
          <g className="jk-anim-glove-l" style={{ transformOrigin: '54px 62px' }}>
            <rect x="34" y="42" width="34" height="28" rx="12" fill="#FF2438" stroke="#FFF" strokeWidth="2" />
            <rect x="38" y="68" width="22" height="10" rx="4" fill="#F8FAFC" />
          </g>
          {/* Right Cyan Glove */}
          <g className="jk-anim-glove-r" style={{ transformOrigin: '126px 62px' }}>
            <rect x="112" y="42" width="34" height="28" rx="12" fill="#00D4FF" stroke="#FFF" strokeWidth="2" />
            <rect x="120" y="68" width="22" height="10" rx="4" fill="#F8FAFC" />
          </g>
          {/* Impact Star */}
          <polygon
            points="90,26 93,34 102,34 95,39 97,48 90,43 83,48 85,39 78,34 87,34"
            fill="#FFD60A"
            className="jk-anim-bob"
          />
        </svg>
      );

    case 'tabletennis':
    default:
      return (
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible" aria-hidden="true">
          {/* Ping-pong table */}
          <rect x="26" y="80" width="128" height="10" rx="3" fill="#0284C7" stroke="#E0F2FE" strokeWidth="1.5" />
          <line x1="90" y1="64" x2="90" y2="82" stroke="#F8FAFC" strokeWidth="3" />
          {/* Left & Right Paddles */}
          <g className="jk-anim-glove-l" style={{ transformOrigin: '42px 62px' }}>
            <circle cx="42" cy="52" r="12" fill="#FF2438" stroke="#FFF" strokeWidth="1.8" />
            <rect x="39" y="63" width="6" height="12" rx="2" fill="#FDE68A" />
          </g>
          <g className="jk-anim-glove-r" style={{ transformOrigin: '138px 62px' }}>
            <circle cx="138" cy="52" r="12" fill="#0F172A" stroke="#00D4FF" strokeWidth="1.8" />
            <rect x="135" y="63" width="6" height="12" rx="2" fill="#FDE68A" />
          </g>
          {/* Bouncing Orange Ball */}
          <g className="jk-anim-rally" style={{ transformOrigin: '90px 56px' }}>
            <circle cx="90" cy="56" r="5.5" fill="#FDBA74" stroke="#FFF" strokeWidth="1.2" />
          </g>
        </svg>
      );
  }
}

export const IdleScreensaverOverlay: React.FC<IdleScreensaverOverlayProps> = ({
  theme,
  paused = false,
  idleDelayMs = 12000,
  spreadDurationMs = 4000,
}) => {
  const [stage, setStage] = useState<'active' | 'spread' | 'scene'>('active');
  const [scene, setScene] = useState<IdleSceneMeta>(IDLE_SCENES[0]);
  const lastSceneIdRef = useRef<IdleSceneId | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const stageTimerRef = useRef<number | null>(null);
  const lastPointerPosRef = useRef<{ x: number; y: number } | null>(null);

  const pickNextScene = useCallback(() => {
    const candidates = IDLE_SCENES.filter((item) => item.id !== lastSceneIdRef.current);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || IDLE_SCENES[0];
    lastSceneIdRef.current = chosen.id;
    setScene(chosen);
  }, []);

  const clearTimers = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  }, []);

  const resetIdle = useCallback(() => {
    clearTimers();
    setStage('active');
    if (paused) return;

    idleTimerRef.current = window.setTimeout(() => {
      pickNextScene();
      setStage('spread');
      stageTimerRef.current = window.setTimeout(() => {
        setStage('scene');
      }, spreadDurationMs);
    }, idleDelayMs);
  }, [clearTimers, idleDelayMs, paused, pickNextScene, spreadDurationMs]);

  useEffect(() => {
    resetIdle();
    if (paused) {
      return () => clearTimers();
    }

    const onActivity = () => resetIdle();
    const onPointerMove = (e: PointerEvent) => {
      const prev = lastPointerPosRef.current;
      if (prev && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 10) {
        return;
      }
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY };
      resetIdle();
    };

    window.addEventListener('pointerdown', onActivity, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchstart', onActivity, { passive: true });
    window.addEventListener('keydown', onActivity);
    window.addEventListener('wheel', onActivity, { passive: true });
    window.addEventListener('scroll', onActivity, { passive: true });

    return () => {
      clearTimers();
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('wheel', onActivity);
      window.removeEventListener('scroll', onActivity);
    };
  }, [clearTimers, paused, resetIdle]);

  if (stage === 'active' || paused) return null;

  const isDark = theme === 'dark';

  return (
    <div
      aria-live="off"
      aria-label="Ambient idle screensaver"
      className="pointer-events-none fixed inset-x-0 top-14 lg:top-16 bottom-16 lg:bottom-0 z-30 overflow-hidden flex items-center justify-center p-4 transition-opacity duration-300"
    >
      {/* Stage 1: Frosted Backdrop Gradually Spreading Inward */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 jk-idle-frost ${
          isDark
            ? 'bg-[#060913]/58 backdrop-blur-[6px]'
            : 'bg-slate-100/68 backdrop-blur-[6px]'
        }`}
      />

      {/* Four-Corner Progressive Ambient Mist */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-[65vw] max-w-[460px] h-[65vw] max-h-[460px] rounded-full blur-3xl jk-idle-tl"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(0,212,255,0.22) 0%, rgba(6,9,19,0.7) 68%, transparent 100%)'
            : 'radial-gradient(circle, rgba(14,165,233,0.20) 0%, rgba(226,232,240,0.65) 70%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-[65vw] max-w-[460px] h-[65vw] max-h-[460px] rounded-full blur-3xl jk-idle-tr"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(255,36,56,0.20) 0%, rgba(6,9,19,0.7) 68%, transparent 100%)'
            : 'radial-gradient(circle, rgba(244,63,94,0.16) 0%, rgba(226,232,240,0.65) 70%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-[65vw] max-w-[460px] h-[65vw] max-h-[460px] rounded-full blur-3xl jk-idle-bl"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(255,214,10,0.16) 0%, rgba(6,9,19,0.7) 68%, transparent 100%)'
            : 'radial-gradient(circle, rgba(245,158,11,0.16) 0%, rgba(226,232,240,0.65) 70%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-[65vw] max-w-[460px] h-[65vw] max-h-[460px] rounded-full blur-3xl jk-idle-br"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(0,216,96,0.18) 0%, rgba(6,9,19,0.7) 68%, transparent 100%)'
            : 'radial-gradient(circle, rgba(16,185,129,0.16) 0%, rgba(226,232,240,0.65) 70%, transparent 100%)',
        }}
      />

      {/* Tiny, subtle top-right close button (interactive while rest passes through) */}
      <button
        type="button"
        onClick={resetIdle}
        aria-label="Dismiss idle overlay"
        className={`pointer-events-auto absolute top-3 right-3 sm:top-5 sm:right-6 z-20 min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
          isDark
            ? 'bg-[#0D1528]/80 hover:bg-[#162340] border-white/15 text-slate-300 hover:text-white'
            : 'bg-white/85 hover:bg-white border-slate-300 text-slate-600 hover:text-slate-950'
        }`}
      >
        <X className="w-4 h-4" />
      </button>

      {/* Stage 2: Cute Cartoon Looping Mini-Scene */}
      <div
        className={`pointer-events-none relative z-10 flex flex-col items-center text-center max-w-xs px-5 py-4 rounded-3xl border transition-all duration-500 ${
          stage === 'scene'
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-2'
        } ${
          isDark
            ? 'bg-[#0D1528]/82 border-cyan-400/20 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]'
            : 'bg-white/88 border-slate-200/90 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.2)]'
        }`}
      >
        {renderMiniSceneSvg(scene.id)}
        <div
          className={`mt-2 font-display text-xl font-bold tracking-tight ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          {scene.title}
        </div>
        <p
          className={`mt-0.5 text-xs ${
            isDark ? 'text-slate-300/80' : 'text-slate-600'
          }`}
        >
          {scene.subtitle}
        </p>
      </div>
    </div>
  );
};
