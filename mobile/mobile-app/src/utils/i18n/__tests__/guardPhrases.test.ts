import storage from '../../storage';
import { i18n } from '../index';
import { GUARD_PHRASES } from '../guardPhrases';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) || []).sort();

describe('guard phrases', () => {
  afterAll(() => i18n.setLanguage('en'));

  it.each(['hi', 'ta', 'te', 'kn', 'ml', 'ar'])('translates every phrase into %s and keeps its values', async (code) => {
    await i18n.setLanguage(code as any);
    for (const phrase of Object.keys(GUARD_PHRASES)) {
      const shown = i18n.t('gate_phrase_without_a_key', phrase);
      expect(shown).not.toBe(phrase);
      expect({ phrase, values: placeholders(shown) }).toEqual({ phrase, values: placeholders(phrase) });
    }
  });

  it('fills in the values', async () => {
    await i18n.setLanguage('hi' as any);
    expect(i18n.t('gate_unit_line', 'Unit: {unit}', { unit: 'A-102' })).toBe('यूनिट: A-102');
  });
});

it('tells mounted screens when the saved language loads, so it can be changed again', async () => {
  await i18n.setLanguage('en');
  const read = jest.spyOn(storage, 'getItem').mockResolvedValue('te');
  const seen: string[] = [];
  const stop = i18n.subscribe((code) => seen.push(code));

  await i18n.initLanguage();
  await i18n.setLanguage('en');
  expect(seen).toEqual(['te', 'en']);

  stop();
  read.mockRestore();
});
