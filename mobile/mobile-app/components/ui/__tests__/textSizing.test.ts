import { resolveTextClassName } from '../text';

const base = 'text-foreground text-sm phone-md:text-base font-medium';

describe('resolveTextClassName', () => {
  it.each(['text-xs', 'text-[10px]', 'text-[9.5px]', 'text-micro', 'text-2xl'])(
    'keeps the caller size %s on 390pt+ devices',
    (size) => {
      const result = resolveTextClassName(base, size);
      expect(result.split(' ')).toContain(size);
      expect(result).not.toContain('phone-md:text-');
    }
  );

  it('keeps responsive scaling when the caller only sets colour or alignment', () => {
    expect(resolveTextClassName(base, 'text-center text-white')).toContain('phone-md:text-base');
  });

  it('respects a caller breakpoint size', () => {
    expect(resolveTextClassName(base, 'text-xs phone-md:text-sm')).toContain('phone-md:text-sm');
  });

  it('applies to button label classes passed through context', () => {
    expect(resolveTextClassName(base, 'text-[14px] font-bold', 'text-center shrink')).not.toContain('phone-md:text-base');
  });
});
