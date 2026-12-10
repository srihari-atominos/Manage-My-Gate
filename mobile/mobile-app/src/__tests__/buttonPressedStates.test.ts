import * as fs from 'fs';
import * as path from 'path';

/**
 * Guards the pressed state of every Button variant: each solid or tinted variant must
 * change on press (an `active:` class), so no button looks dead when tapped.
 * `link` and `ghost` are inline text actions and are allowed to rely on label colour.
 */
describe('Button pressed states', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../components/ui/button.tsx'), 'utf8');
  const start = src.indexOf('variant: {');
  const end = src.indexOf('size: {', start);
  const block = src.slice(start, end);

  const entries: { name: string; body: string }[] = [];
  const re = /\n\s{8}(['"]?[\w-]+['"]?):\s/g;
  let m: RegExpExecArray | null;
  const idx: { name: string; at: number }[] = [];
  while ((m = re.exec(block))) idx.push({ name: m[1].replace(/['"]/g, ''), at: m.index });
  idx.forEach((v, i) => entries.push({ name: v.name, body: block.slice(v.at, idx[i + 1]?.at ?? block.length) }));

  it('finds the button variants', () => {
    expect(entries.length).toBeGreaterThan(8);
  });

  it('gives every non-text variant a pressed style', () => {
    const missing = entries
      .filter((e) => !['link', 'ghost'].includes(e.name))
      .filter((e) => !e.body.includes('active:'))
      .map((e) => e.name);
    expect(missing).toEqual([]);
  });
});
