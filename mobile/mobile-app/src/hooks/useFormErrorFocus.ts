import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform, type ScrollView, type View } from 'react-native';
import { BottomSheetScrollContext } from '../../components/ui/BottomSheetScrollContext';

export interface FocusableInputLike {
  focus?: () => void;
}

export interface UseFormErrorFocusOptions {
  /** Explicit ScrollView ref. Falls back to BottomSheetScrollContext when rendered inside a BottomSheet. */
  scrollViewRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  /** Breathing room above the target field when scrolling it into view (in dp). */
  scrollOffset?: number;
  /** Delay before focusing a text input so scroll animation completes cleanly before keyboard resize. */
  focusDelayMs?: number;
}

const hasErrorValue = (value: unknown): boolean => {
  if (!value) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'object') {
    const msg = (value as { message?: unknown }).message;
    return typeof msg === 'string' ? msg.trim().length > 0 : Boolean(msg);
  }
  return Boolean(value);
};

/**
 * Returns the first invalid field key, honoring visual top-to-bottom order
 * when `orderedFieldNames` is supplied.
 */
export const getFirstErrorField = (
  errors: Record<string, unknown> | null | undefined,
  orderedFieldNames?: readonly string[]
): string | null => {
  if (!errors || typeof errors !== 'object') return null;

  if (Array.isArray(orderedFieldNames) && orderedFieldNames.length > 0) {
    for (const key of orderedFieldNames) {
      if (hasErrorValue(errors[key])) return key;
    }
  }

  for (const [key, val] of Object.entries(errors)) {
    if (hasErrorValue(val)) return key;
  }

  return null;
};

/**
 * Shared hook to scroll smoothly to and focus the exact missing or invalid
 * compulsory field on Android, iOS, and Web.
 *
 * Uses `measureLayout` against the ScrollView's inner content node on native
 * so nested cards, dynamic sections, and expanding error messages never produce
 * stale y-offset calculations.
 */
export function useFormErrorFocus(options: UseFormErrorFocusOptions = {}) {
  const { scrollOffset = 28, focusDelayMs = 180 } = options;
  const internalScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const sheetScrollRef = useContext(BottomSheetScrollContext);
  const scrollViewRef = options.scrollViewRef ?? sheetScrollRef ?? internalScrollRef;

  const fieldRefs = useRef<Record<string, React.ComponentRef<typeof View> | null>>({});
  const inputRefs = useRef<Record<string, FocusableInputLike | null>>({});
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lastErrorField, setLastErrorField] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const setFieldRef = useCallback(
    (name: string) => (node: React.ComponentRef<typeof View> | null) => {
      fieldRefs.current[name] = node;
    },
    []
  );

  const setInputRef = useCallback(
    (name: string) => (node: FocusableInputLike | null) => {
      inputRefs.current[name] = node;
    },
    []
  );

  const scheduleFocus = useCallback(
    (name: string) => {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      focusTimerRef.current = setTimeout(() => {
        const input = inputRefs.current[name];
        if (input && typeof input.focus === 'function') {
          input.focus();
        }
      }, focusDelayMs);
    },
    [focusDelayMs]
  );

  const scrollToField = useCallback(
    (name: string | null | undefined) => {
      if (!name) return;
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);

      const performScroll = () => {
        const fieldNode = fieldRefs.current[name] as any;
        const scrollNode = scrollViewRef?.current as any;

        if (Platform.OS === 'web') {
          if (fieldNode && typeof fieldNode.scrollIntoView === 'function') {
            fieldNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else {
            const inputNode = inputRefs.current[name] as any;
            if (inputNode && typeof inputNode.scrollIntoView === 'function') {
              inputNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
          scheduleFocus(name);
          return;
        }

        const innerView =
          scrollNode?.getInnerViewRef?.() ?? scrollNode?.getInnerViewNode?.() ?? scrollNode;

        if (
          fieldNode &&
          typeof fieldNode.measureLayout === 'function' &&
          innerView &&
          typeof scrollNode?.scrollTo === 'function'
        ) {
          try {
            fieldNode.measureLayout(
              innerView,
              (_x: number, y: number) => {
                scrollNode.scrollTo({ y: Math.max(0, y - scrollOffset), animated: true });
                scheduleFocus(name);
              },
              () => {
                scheduleFocus(name);
              }
            );
            return;
          } catch {
            // Fall through safely to focus if layout measurement is unavailable.
          }
        }

        scheduleFocus(name);
      };

      // Wait one tick so inline error messages and border highlights commit before measuring.
      scrollTimerRef.current = setTimeout(performScroll, 60);
    },
    [scheduleFocus, scrollOffset, scrollViewRef]
  );

  const focusFirstError = useCallback(
    (
      errors: Record<string, unknown> | null | undefined,
      orderedFieldNames?: readonly string[]
    ): string | null => {
      const targetField = getFirstErrorField(errors, orderedFieldNames);
      setLastErrorField(targetField);
      if (targetField) {
        scrollToField(targetField);
      }
      return targetField;
    },
    [scrollToField]
  );

  const clearLastErrorField = useCallback(() => {
    setLastErrorField(null);
  }, []);

  return {
    scrollViewRef,
    setFieldRef,
    setInputRef,
    scrollToField,
    focusFirstError,
    lastErrorField,
    clearLastErrorField,
  };
}

export default useFormErrorFocus;
