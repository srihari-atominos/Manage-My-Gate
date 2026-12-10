/* Resolves Tailwind classes and theme tokens to RGB, for light and dark mode. */
const fs = require('fs');
const path = require('path');

const ROOT = process.env.A11Y_ROOT ? path.resolve(process.env.A11Y_ROOT) : path.resolve(__dirname, '../..');
const twColors = require(path.join(ROOT, 'node_modules/tailwindcss/colors'));

const hexToRgb = (hex) => {
  let h = hex.replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
  const n = (i) => parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
};

const hslToRgb = (h, s, l) => {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const f = (n) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255), a: 1 };
};

function parseColor(str) {
  if (typeof str !== 'string') return null;
  const s = str.trim();
  if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return hexToRgb(s);
  const m = s.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
    return { r, g, b, a };
  }
  if (s === 'white') return hexToRgb('#ffffff');
  if (s === 'black') return hexToRgb('#000000');
  return null;
}

// CSS variables from global.css
const css = fs.readFileSync(path.join(ROOT, 'global.css'), 'utf8');
const readVars = (selector) => {
  const start = css.indexOf(selector);
  const block = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)) {
    out[m[1]] = hslToRgb(+m[2], +m[3], +m[4]);
  }
  return out;
};
const vars = { light: readVars('\n  :root {'), dark: readVars('.dark:root') };

// Tailwind config colours (theme.extend.colors / textColor / backgroundColor)
const config = require(path.join(ROOT, 'tailwind.config.js'));
const extend = config.theme.extend;

function lookup(tree, name) {
  if (!tree) return undefined;
  if (typeof tree[name] === 'string') return tree[name];
  if (tree[name] && tree[name].DEFAULT) return tree[name].DEFAULT;
  const parts = name.split('-');
  for (let i = parts.length - 1; i > 0; i--) {
    const head = parts.slice(0, i).join('-');
    const tail = parts.slice(i).join('-');
    if (tree[head] && typeof tree[head] === 'object') {
      const v = lookup(tree[head], tail);
      if (v) return v;
    }
  }
  return undefined;
}

/** kind: 'text' | 'bg' | 'placeholder'; name: e.g. "primary", "slate-500/80", "[#fff]" */
function classColor(kind, name, mode) {
  let alpha = 1;
  const am = name.match(/^(.*)\/(\d+|\[[\d.]+\])$/);
  if (am) {
    name = am[1];
    alpha = am[2].startsWith('[') ? parseFloat(am[2].slice(1, -1)) : +am[2] / 100;
  }
  let rgb = null;
  const arb = name.match(/^\[(.+)\]$/);
  if (arb) rgb = parseColor(arb[1]);
  else if (name === 'transparent') rgb = { r: 0, g: 0, b: 0, a: 0 };
  else {
    const specific = kind === 'text' ? extend.textColor : kind === 'bg' ? extend.backgroundColor : null;
    const value = lookup(specific, name) || lookup(extend.colors, name);
    if (value) {
      const v = value.match(/var\(--([\w-]+)\)/);
      rgb = v ? vars[mode][v[1]] : parseColor(value);
    } else if (name === 'white' || name === 'black') rgb = parseColor(name);
    else {
      const pm = name.match(/^([a-z]+)-(\d{2,3})$/);
      if (pm && twColors[pm[1]] && twColors[pm[1]][pm[2]]) rgb = parseColor(twColors[pm[1]][pm[2]]);
    }
  }
  if (!rgb) return null;
  return { ...rgb, a: rgb.a * alpha };
}

// JS palette (lib/theme/tokens.ts) for icon `color` props and inline styles.
const tokensSrc = fs.readFileSync(path.join(ROOT, 'lib/theme/tokens.ts'), 'utf8');
const readPalette = (mode) => {
  const start = tokensSrc.indexOf(`  ${mode}: {`, tokensSrc.indexOf('export const palette'));
  const block = tokensSrc.slice(start, tokensSrc.indexOf('\n  },', start));
  const out = {};
  for (const m of block.matchAll(/(\w+):\s*'([^']+)'/g)) out[m[1]] = parseColor(m[2]);
  return out;
};
const palette = { light: readPalette('light'), dark: readPalette('dark') };

const blend = (top, under) => {
  const a = top.a ?? 1;
  return {
    r: top.r * a + under.r * (1 - a),
    g: top.g * a + under.g * (1 - a),
    b: top.b * a + under.b * (1 - a),
    a: 1,
  };
};

const lum = ({ r, g, b }) => {
  const f = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

const ratio = (fg, bg) => {
  const f = blend(fg, bg);
  const [a, b] = [lum(f), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

const toHex = ({ r, g, b }) =>
  '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

module.exports = { ROOT, classColor, parseColor, palette, vars, blend, ratio, toHex };
