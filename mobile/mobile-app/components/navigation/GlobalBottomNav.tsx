import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { BottomNavigationBar } from './BottomNavigationBar';

/**
 * One bottom bar for the whole app.
 *
 * The bar used to be rendered inside every screen, so each tab tap built a new bar along with
 * the new screen: the highlight started sliding in the old bar, then the whole thing was swapped.
 * Now a single bar lives at the root and never rebuilds. Screens say whether they want it
 * (useBottomNavClaim) while they are focused; the most recent claim wins, so closing something
 * on top hands the decision back to the screen underneath.
 */

type Claim = { id: number; want: boolean };
type ClaimActions = { claim: (id: number, want: boolean) => void; release: (id: number) => void };

const ClaimActionsContext = createContext<ClaimActions | null>(null);
const VisibleContext = createContext<{ visible: boolean; everClaimed: boolean }>({ visible: false, everClaimed: false });

export function GlobalBottomNavProvider({ children }: { children: React.ReactNode }) {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [everClaimed, setEverClaimed] = useState(false);

  const actions = useMemo<ClaimActions>(
    () => ({
      claim: (id, want) => {
        if (want) setEverClaimed(true);
        setClaims((prev) => {
          const existing = prev.find((c) => c.id === id);
          if (existing && existing.want === want && prev[prev.length - 1]?.id === id) return prev;
          return [...prev.filter((c) => c.id !== id), { id, want }];
        });
      },
      release: (id) =>
        setClaims((prev) => (prev.some((c) => c.id === id) ? prev.filter((c) => c.id !== id) : prev)),
    }),
    []
  );

  const visible = claims.length > 0 && claims[claims.length - 1].want;
  const visibility = useMemo(() => ({ visible, everClaimed }), [visible, everClaimed]);

  return (
    <ClaimActionsContext.Provider value={actions}>
      <VisibleContext.Provider value={visibility}>{children}</VisibleContext.Provider>
    </ClaimActionsContext.Provider>
  );
}

let nextClaimId = 1;

/**
 * Ask for the shared bottom bar while this screen is focused. `want=false` hides it (for screens
 * that used to render without it). Outside a navigator (tests, previews) it claims while mounted.
 */
export function useBottomNavClaim(want: boolean) {
  const actions = useContext(ClaimActionsContext);
  const navigation = useContext(NavigationContext);
  const [id] = useState(() => nextClaimId++);

  const claim = useCallback(() => actions?.claim(id, want), [actions, id, want]);
  const release = useCallback(() => actions?.release(id), [actions, id]);

  useEffect(() => {
    if (!actions) return;
    if (!navigation) {
      claim();
      return release;
    }
    if (navigation.isFocused()) claim();
    const offFocus = navigation.addListener('focus', claim);
    const offBlur = navigation.addListener('blur', release);
    return () => {
      offFocus();
      offBlur();
      release();
    };
  }, [actions, navigation, claim, release]);
}

/**
 * The shared bar. It is built the first time a screen asks for it and then only shown or hidden,
 * so switching between two screens that both want it never rebuilds it.
 */
export function GlobalBottomNav() {
  const { visible, everClaimed } = useContext(VisibleContext);
  if (!everClaimed) return null;
  return (
    <View
      pointerEvents={visible ? 'box-none' : 'none'}
      style={[StyleSheet.absoluteFill, { display: visible ? 'flex' : 'none' }]}
    >
      <BottomNavigationBar />
    </View>
  );
}

export default GlobalBottomNav;
