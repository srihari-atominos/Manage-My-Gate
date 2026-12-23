import React from 'react';
import { Text } from '@/components/ui/text';

/** Turns the few markdown marks a reply may carry into clean text, instead of showing the symbols. */
export function cleanReply(text: string): string {
  return String(text || '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^(\s*)(?:[*-]\s+|•\s*)/gm, '$1• ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|[^*])\*(?!\s|\*)([^*\n]+?)\*(?!\*)/g, '$1$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function FormattedReply({ text }: { text: string }) {
  // Splitting on **bold** puts the bold words at the odd positions.
  const parts = cleanReply(text).split(/\*\*([^\n]+?)\*\*/g);
  return (
    <Text className="text-base font-normal text-foreground leading-6">
      {parts.length === 1
        ? parts[0]
        : parts.map((part, i) => (i % 2 ? <Text key={i} className="text-base font-bold text-foreground">{part}</Text> : part))}
    </Text>
  );
}
