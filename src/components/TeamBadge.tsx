import React, { useState } from 'react';

interface TeamBadgeProps {
  name: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'TM';
  const words = cleaned.split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
}

export const TeamBadge: React.FC<TeamBadgeProps> = ({ name, logoUrl, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-6 h-6 text-[10px]'
      : size === 'lg'
        ? 'w-11 h-11 text-sm'
        : 'w-7 h-7 text-[11px]';

  const showImg = Boolean(logoUrl) && !imgFailed;

  return (
    <div
      className={`${dims} shrink-0 rounded-full bg-slate-100 dark:bg-[#1A212C] border border-slate-200 dark:border-white/10 flex items-center justify-center overflow-hidden font-display font-bold tracking-wide text-slate-700 dark:text-slate-200 select-none`}
    >
      {showImg ? (
        <img
          src={logoUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain p-0.5"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
};
