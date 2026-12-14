import React from 'react';
import {
  Activity,
  Award,
  CircleDot,
  Disc,
  Flame,
  Shield,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';

interface SportIconProps {
  sportId: string;
  className?: string;
}

export const SportIcon: React.FC<SportIconProps> = ({ sportId, className = 'w-5 h-5' }) => {
  switch (sportId) {
    case 'football':
      return <CircleDot className={className} />;
    case 'cricket':
      return <Trophy className={className} />;
    case 'tennis':
    case 'table_tennis':
      return <Zap className={className} />;
    case 'basketball':
    case 'volleyball':
    case 'handball':
      return <Disc className={className} />;
    case 'ufc':
    case 'boxing':
      return <Swords className={className} />;
    case 'hockey':
    case 'baseball':
      return <Shield className={className} />;
    case 'rugby':
    case 'american_football':
    case 'australian_rules':
      return <Flame className={className} />;
    case 'snooker':
    case 'billiards':
      return <Award className={className} />;
    case 'darts':
      return <Target className={className} />;
    default:
      return <Activity className={className} />;
  }
};
