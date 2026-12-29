import type { UiPersona } from '@/src/features/persona/persona';
import { useUiPersona } from '@/src/features/persona/useUiPersona';

const DELETE_FOR: Record<string, string> = {
  REVOKED: 'DELETED',
  Revoked: 'Deleted',
  revoked: 'deleted',
  REVOKE: 'DELETE',
  Revoke: 'Delete',
  revoke: 'delete',
};

/** Guards read "delete" where everyone else reads "revoke". Wording only: the pass status stays REVOKED. */
export const passWording = (persona: UiPersona, text: string): string =>
  persona === 'guard' ? text.replace(/\brevoked?\b/gi, (word) => DELETE_FOR[word] ?? word) : text;

/** Takes the English text and returns the English text to show, ready to be translated. */
export function usePassWording() {
  const persona = useUiPersona();
  return (text: string) => passWording(persona, text);
}
