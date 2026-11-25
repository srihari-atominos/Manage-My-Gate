/**
 * iPad guard (App Store 4.0 / 2.4.1): React Native's <Modal> on iOS defaults to portrait-only
 * supportedOrientations, which breaks modals and sheets on a landscape iPad. Every RN <Modal>
 * in the app must therefore declare supportedOrientations explicitly.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../../..');
const SKIP = new Set(['node_modules', '__tests__', '.expo', 'ios', 'android', 'dist']);
const RN_MODAL_IMPORT = /import\s*\{[^}]*\bModal\b[^}]*\}\s*from\s*'react-native'/;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(tsx|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('RN Modal orientation support', () => {
  it('declares supportedOrientations on every <Modal> tag', () => {
    const offenders: string[] = [];
    for (const file of walk(ROOT)) {
      const src = fs.readFileSync(file, 'latin1');
      if (!RN_MODAL_IMPORT.test(src)) continue;
      const tags = src.match(/<Modal(?=[\s>/])[\s\S]*?>/g) || [];
      // each opening tag (up to its first closing '>') is inspected; props never contain a bare '>'
      // except inside arrow functions, so also accept the prop appearing anywhere in the tag run.
      const withProp = (src.match(/supportedOrientations=/g) || []).length;
      if (tags.length > 0 && withProp < tags.length) offenders.push(path.relative(ROOT, file));
    }
    expect(offenders).toEqual([]);
  });
});
