import { i18n } from '../index';

describe('text with a colon', () => {
  afterAll(() => i18n.setLanguage('en'));

  it.each(['hi', 'ta', 'te', 'kn', 'ml', 'ar'])('keeps a time as it is in %s, and still splits a label', async (code) => {
    await i18n.setLanguage(code as any);
    for (const time of ['11:46 AM', 'தேதி 11:46 AM மணிக்கு']) expect(i18n.translateText(time)).toBe(time);
    const labelled = i18n.translateText('Status: 11:46 AM');
    expect(labelled).toMatch(/: 11:46 AM$/);
    expect(labelled).not.toMatch(/^Status/);
  });
});
