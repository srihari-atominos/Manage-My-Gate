import { getTabletLayout } from '../useTabletLayout';

describe('getTabletLayout', () => {
  it('does not constrain phones', () => {
    const l = getTabletLayout(390, 844, 'ios');
    expect(l.isTablet).toBe(false);
    expect(l.contentMaxWidth).toBeUndefined();
    expect(l.formMaxWidth).toBeUndefined();
  });

  it('lets tablets use the full width and lifts per-screen max-w caps', () => {
    const portrait = getTabletLayout(810, 1080, 'ios');
    expect(portrait.isTablet).toBe(true);
    expect(portrait.contentMaxWidth).toBeUndefined();
    expect(portrait.fullWidthStyle).toEqual({ maxWidth: '100%' });
    const land = getTabletLayout(1180, 820, 'ios');
    expect(land.isLandscape).toBe(true);
    expect(land.fullWidthStyle).toEqual({ maxWidth: '100%' });
    expect(land.formMaxWidth).toBe(520);
  });

  it('never constrains web (it has its own responsive layout)', () => {
    expect(getTabletLayout(820, 1180, 'web').isTablet).toBe(false);
  });
});

import { getTileGrid } from '../useTabletLayout';

describe('getTileGrid', () => {
  it.each([
    [360, 3, 'w-[31.6%]'],
    [519, 3, 'w-[31.6%]'],
    [520, 4, 'w-[23.2%]'],
    [688, 4, 'w-[23.2%]'],
    [760, 5, 'w-[18.4%]'],
  ])('width %i -> %i columns', (width, columns, tile) => {
    const g = getTileGrid(width);
    expect(g.columns).toBe(columns);
    expect(g.tileClassName).toBe(tile);
  });

  it('keeps ActionTile 4-column detection working (class contains "23")', () => {
    expect(getTileGrid(600).tileClassName.includes('23')).toBe(true);
  });
});
