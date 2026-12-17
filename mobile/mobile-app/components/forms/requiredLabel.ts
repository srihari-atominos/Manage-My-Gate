/**
 * Mandatory fields are marked one way across the app: a red asterisk after the label.
 * Many forms wrote the asterisk into the label text ("Full Name *"), which showed it in the
 * label colour; others passed `required`. Both now mean the same thing.
 */
export function splitRequiredLabel(label: string | undefined, required?: boolean) {
  const text = String(label ?? '');
  const hasStar = /\s*\*\s*$/.test(text);
  return {
    text: hasStar ? text.replace(/\s*\*\s*$/, '') : text,
    isRequired: Boolean(required) || hasStar,
  };
}
