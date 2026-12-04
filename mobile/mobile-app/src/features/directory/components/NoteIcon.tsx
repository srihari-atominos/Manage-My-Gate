import React from 'react';
import {
  Activity,
  Coffee,
  Footprints,
  Hand,
  HelpCircle,
  MessageSquare,
  Wrench,
  BookOpen,
  Car,
  Sparkles,
} from 'lucide-react-native';

const NOTE_ICON_MAP: Record<string, React.ComponentType<any>> = {
  activity: Activity,
  badminton: Activity,
  coffee: Coffee,
  footprints: Footprints,
  walk: Footprints,
  hand: Hand,
  hello: Hand,
  'help-circle': HelpCircle,
  help: HelpCircle,
  'message-square': MessageSquare,
  wrench: Wrench,
  'book-open': BookOpen,
  car: Car,
  sparkles: Sparkles,
};

interface NoteIconProps {
  name?: string;
  size?: number;
  color?: string;
}

export const NoteIcon: React.FC<NoteIconProps> = ({
  name,
  size = 14,
  color = '#0f766e',
}) => {
  const key = String(name || '').toLowerCase().trim();
  const IconComponent = NOTE_ICON_MAP[key] || MessageSquare;
  return <IconComponent size={size} color={color} />;
};

export default NoteIcon;
