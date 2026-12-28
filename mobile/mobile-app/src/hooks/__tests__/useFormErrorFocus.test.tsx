import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import { getFirstErrorField, useFormErrorFocus } from '../useFormErrorFocus';

describe('getFirstErrorField', () => {
  it('picks the first invalid field matching visual order', () => {
    const errors = {
      description: 'Description is required',
      title: 'Title is required',
    };
    expect(getFirstErrorField(errors, ['category', 'priority', 'title', 'description'])).toBe(
      'title'
    );
  });

  it('ignores empty and falsy error entries', () => {
    const errors = {
      name: '',
      phone: undefined,
      email: '   ',
      aadhaarNumber: 'Aadhaar number is required',
    };
    expect(getFirstErrorField(errors, ['name', 'phone', 'email', 'aadhaarNumber'])).toBe('aadhaarNumber');
  });

  it('supports React Hook Form error objects with message properties', () => {
    const errors = {
      category: { type: 'required', message: 'Category is required' },
      title: { type: 'required', message: 'Title is required' },
    };
    expect(getFirstErrorField(errors, ['title', 'category'])).toBe('title');
  });

  it('falls back to Object.keys order when orderedFieldNames is omitted', () => {
    expect(getFirstErrorField({ email: 'Invalid', name: 'Required' })).toBe('email');
    expect(getFirstErrorField({})).toBeNull();
  });
});

describe('useFormErrorFocus', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('measures the invalid field relative to ScrollView, scrolls smoothly, and focuses input', async () => {
    const scrollTo = jest.fn();
    const innerView = { id: 'inner' };
    const scrollViewRef = {
      current: {
        scrollTo,
        getInnerViewRef: () => innerView,
      } as any,
    };
    const focus = jest.fn();
    const measureLayout = jest.fn((_relativeTo, onSuccess) => {
      onSuccess(0, 320);
    });

    const { result } = await renderHook(() =>
      useFormErrorFocus({ scrollViewRef, scrollOffset: 20, focusDelayMs: 150 })
    );

    await act(async () => {
      result.current.setFieldRef('title')({ measureLayout } as any);
      result.current.setInputRef('title')({ focus });
    });

    let target: string | null = null;
    await act(async () => {
      target = result.current.focusFirstError(
        { description: 'Too short', title: 'Required' },
        ['title', 'description']
      );
    });

    expect(target).toBe('title');
    expect(result.current.lastErrorField).toBe('title');

    await act(async () => {
      jest.advanceTimersByTime(60);
    });

    expect(measureLayout).toHaveBeenCalledWith(innerView, expect.any(Function), expect.any(Function));
    expect(scrollTo).toHaveBeenCalledWith({ y: 300, animated: true });
    expect(focus).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(150);
    });

    expect(focus).toHaveBeenCalledTimes(1);
  });

  it('clamps scroll position at 0 and safely skips focus for non-text fields', async () => {
    const scrollTo = jest.fn();
    const scrollViewRef = {
      current: {
        scrollTo,
        getInnerViewRef: () => ({}),
      } as any,
    };
    const measureLayout = jest.fn((_relativeTo, onSuccess) => {
      onSuccess(0, 10);
    });

    const { result } = await renderHook(() =>
      useFormErrorFocus({ scrollViewRef, scrollOffset: 40, focusDelayMs: 100 })
    );

    await act(async () => {
      result.current.setFieldRef('roleId')({ measureLayout } as any);
      result.current.focusFirstError({ roleId: 'Please select a role' }, ['roleId']);
      jest.advanceTimersByTime(200);
    });

    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });

  it('does not throw when scrollViewRef or field node is unmounted', async () => {
    const { result } = await renderHook(() => useFormErrorFocus());

    let caught: unknown;
    try {
      await act(async () => {
        result.current.focusFirstError({ name: 'Required' }, ['name']);
        jest.advanceTimersByTime(300);
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeUndefined();
  });
});
