/**
 * expo-share-intent hands a shared file to the app through a `<scheme>://dataUrl=...` link. That is
 * not a screen, so send it to the app root instead of the "not found" page; ShareIntentHandler then
 * opens Add Expense with the shared file.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (path && path.includes('dataUrl=')) return '/';
  return path;
}
