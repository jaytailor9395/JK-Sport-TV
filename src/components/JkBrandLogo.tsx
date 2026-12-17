import React, { useId } from 'react';

interface JkBrandLogoProps {
  className?: string;
  withFrame?: boolean;
  glow?: boolean;
}

export const JkBrandLogo: React.FC<JkBrandLogoProps> = ({
  className = 'w-10 h-10',
  withFrame = false,
  glow = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const leftGrad = `jkLeft_${uid}`;
  const bottomGrad = `jkBottom_${uid}`;
  const topGrad = `jkTop_${uid}`;
  const bgGrad = `jkBg_${uid}`;

  return (
    <svg
      viewBox="0 0 108 108"
      fill="none"
      aria-hidden="true"
      className={`${className} ${glow ? 'drop-shadow-[0_14px_34px_rgba(0,180,255,0.28)]' : ''}`}
    >
      <defs>
        <linearGradient id={bgGrad} x1="0" y1="0" x2="108" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0C1426" />
          <stop offset="100%" stopColor="#050811" />
        </linearGradient>
        <linearGradient id={leftGrad} x1="28" y1="22" x2="38" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00DCFF" />
          <stop offset="48%" stopColor="#1572FF" />
          <stop offset="100%" stopColor="#0B46E6" />
        </linearGradient>
        <linearGradient id={bottomGrad} x1="34" y1="84" x2="84" y2="53" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00BA58" />
          <stop offset="38%" stopColor="#29E051" />
          <stop offset="72%" stopColor="#BEEF1A" />
          <stop offset="100%" stopColor="#FFDC14" />
        </linearGradient>
        <linearGradient id={topGrad} x1="30" y1="25" x2="85" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E1A" />
          <stop offset="45%" stopColor="#FF1F2C" />
          <stop offset="80%" stopColor="#FF571A" />
          <stop offset="100%" stopColor="#FFA812" />
        </linearGradient>
      </defs>

      {withFrame && (
        <>
          <rect width="108" height="108" rx="26" fill={`url(#${bgGrad})`} />
          <rect
            x="1.5"
            y="1.5"
            width="105"
            height="105"
            rx="24.5"
            stroke="#FFFFFF"
            strokeOpacity="0.14"
            strokeWidth="2"
          />
        </>
      )}

      {/* Ambient colored depth halo */}
      <path
        d="M26,33 C26,22 35,19 44,24 L82,47 C89,51 89,59 82,63 L44,86 C35,91 26,88 26,77 Z"
        fill="#00B4FF"
        fillOpacity={withFrame ? '0.16' : '0.12'}
      />

      {/* Left 3D Blue/Cyan Ribbon */}
      <path
        d="M27,31 C27,21 34,19 42,23 L49,39 C45.5,39 44,40.5 44,43.5 L44,64.5 C44,67.5 45.5,69 49,69 L42,85 C34,89 27,87 27,77 Z"
        fill={`url(#${leftGrad})`}
      />
      <path
        d="M29,32 C29,26 32,24 35,24 L35,84 C31,84 29,81 29,76 Z"
        fill="#FFFFFF"
        fillOpacity="0.18"
      />

      {/* Bottom 3D Green/Yellow Ribbon */}
      <path
        d="M34,85 C31,82 32,74 37,71 L44,65 C44.5,68 46.5,69 49.5,67.5 L65.5,58 C67.5,56.8 68,55 67.5,53 L82,47 C89,51 89,57 82,61 L43,84 C39,86.5 36,86.5 34,85 Z"
        fill={`url(#${bottomGrad})`}
      />

      {/* Fold shadows for sculptural 3D depth */}
      <path
        d="M65.5,53.5 L83.5,47 C85,49 85.5,53 84,56.5 L67,55.5 Z"
        fill="#000000"
        fillOpacity="0.28"
      />
      <path
        d="M29,31 C30,36.5 34.5,39.8 40,39.2 L44.5,38.5 L42.5,24 C35.5,20.5 30,24 29,31 Z"
        fill="#000000"
        fillOpacity="0.24"
      />

      {/* Top 3D Red/Orange Ribbon */}
      <path
        d="M29,29 C31,20 38,18 45,22 L82,45 C88,48.5 89,54.5 83,57.5 C79,59.5 74,58 70,55.5 L65.5,52.5 C66.5,51 66,49.5 64,48.5 L48.5,39.5 C45.5,38 42.5,38 39,38.5 C32,39.5 27.5,35 29,29 Z"
        fill={`url(#${topGrad})`}
      />
      <path
        d="M34,23.5 C37.5,21 41.5,21.5 45.5,23.8 L80,45 C82,46.2 83.5,48 83.5,49.5 C80,47.5 47,27.5 43,25.5 C39,23.5 36,24 34,25.5 Z"
        fill="#FFFFFF"
        fillOpacity="0.22"
      />
    </svg>
  );
};
