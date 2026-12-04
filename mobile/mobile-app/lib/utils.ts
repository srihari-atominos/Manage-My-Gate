import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge only knows Tailwind's default scales. Our custom tokens must
 * be registered here, otherwise it mistakes them for another utility and drops
 * them: e.g. `text-micro text-muted-foreground` lost its font size because
 * `text-micro` was treated as a text colour. Keep this list in sync with
 * tailwind.config.js when adding font-size, shadow or spacing tokens.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['micro', 'caption', '2xs'] }],
      shadow: [{ shadow: ['2xs', 'xs', 'cta'] }],
    },
    theme: {
      spacing: ['screen', 'section', 'touch', 'control-sm', 'control', 'control-lg'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
