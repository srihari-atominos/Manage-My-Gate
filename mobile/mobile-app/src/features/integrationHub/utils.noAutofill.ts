/**
 * Props that stop browsers and password managers from autofilling the user's own saved
 * email/password into integration credential forms (these hold third-party keys, never the
 * signed-in user's login). Spread onto each TextInput.
 */
export const noAutofillProps = (secret = false) =>
  ({
    autoComplete: secret ? 'new-password' : 'off',
    autoCorrect: false,
    autoCapitalize: 'none',
    spellCheck: false,
    importantForAutofill: 'no',
    textContentType: secret ? 'newPassword' : 'none',
  }) as const;
