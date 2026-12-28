import { createContext, useContext, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { NavigationContext } from '@react-navigation/native';

/** Returns true when it handled the press, false to let the screen go back as usual. */
export type BackInterceptor = () => boolean;

/** Provided by ScreenShell, which owns the hardware back listener of its screen. */
export const BackInterceptorContext = createContext<((interceptor: BackInterceptor) => () => void) | null>(null);

/**
 * Lets content inside a screen handle Android's back button first, e.g. a multi-step form going to
 * its previous step instead of closing and losing what was typed.
 *
 * Inside a ScreenShell the shell asks its interceptors before leaving. Registering a plain
 * BackHandler there does not work: children register before the shell, and Android calls the most
 * recently registered listener first. Outside a shell this registers its own listener.
 */
export function useBackInterceptor(interceptor: BackInterceptor) {
  const register = useContext(BackInterceptorContext);
  const navigation = useContext(NavigationContext);
  const interceptorRef = useRef(interceptor);
  interceptorRef.current = interceptor;

  useEffect(() => {
    const handle = () => {
      // A screen kept mounted underneath another one must not react.
      if (navigation && !navigation.isFocused()) return false;
      return interceptorRef.current();
    };
    if (register) return register(handle);
    const subscription = BackHandler.addEventListener('hardwareBackPress', handle);
    return () => subscription.remove();
  }, [register, navigation]);
}
