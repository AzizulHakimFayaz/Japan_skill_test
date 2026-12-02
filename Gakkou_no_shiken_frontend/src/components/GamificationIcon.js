'use client';

import React from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Crown,
  FileCheck2,
  Flame,
  Gamepad2,
  Landmark,
  Layers,
  Medal,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  UserCheck,
} from 'lucide-react';

const ICON_MAP = {
  award: Award,
  'book-open': BookOpen,
  'calendar-check': CalendarCheck,
  crown: Crown,
  'file-check-2': FileCheck2,
  flame: Flame,
  'gamepad-2': Gamepad2,
  landmark: Landmark,
  layers: Layers,
  medal: Medal,
  shield: Shield,
  sparkles: Sparkles,
  star: Star,
  swords: Swords,
  target: Target,
  trophy: Trophy,
  'user-check': UserCheck,
};

export default function GamificationIcon({ name = 'award', className = 'w-5 h-5' }) {
  const IconComp = ICON_MAP[name] || Award;
  return <IconComp className={className} />;
}
