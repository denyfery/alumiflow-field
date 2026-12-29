import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, TextInput, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keyboardScrollDelta } from '@/ui/keyboard-geometry';
import { useReducedMotion } from '@/ui/use-reduced-motion';

/** One avoidance layer per screen/modal. Keep any fixed save dock inside this viewport. */
export function FieldKeyboardViewport({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return <KeyboardAvoidingView style={[{ flex: 1 }, style]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={insets.top}>
    {children}
  </KeyboardAvoidingView>;
}

/** Scroll only the form owning focus; other mounted screens/modals must stay still. */
export const FieldFormScrollView = forwardRef<ScrollView, ScrollViewProps>(function FieldFormScrollView({ children, onFocus, onScroll, onLayout, onContentSizeChange, style, ...props }, forwardedRef) {
  const scroll = useRef<ScrollView>(null);
  const ownedInput = useRef<ReturnType<typeof TextInput.State.currentlyFocusedInput>>(null);
  const offset = useRef(0);
  const frame = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced); reducedRef.current = reduced;
  useImperativeHandle(forwardedRef, () => scroll.current!, []);
  const revealFocusedInput = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const viewport = scroll.current?.getNativeScrollRef();
    if (!input || input !== ownedInput.current || !viewport) return;
    input.measureInWindow((_x, inputTop, _width, inputHeight) => {
      viewport.measureInWindow((_vx, viewportTop, _vw, viewportHeight) => {
        if (TextInput.State.currentlyFocusedInput() !== input) return;
        const keyboard = Keyboard.metrics();
        const delta = keyboardScrollDelta({ inputTop, inputHeight, viewportTop, viewportHeight,
          keyboardTop: keyboard && keyboard.height > 0 ? keyboard.screenY : undefined });
        if (Math.abs(delta) > 1) scroll.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated: reducedRef.current === false });
      });
    });
  }, []);
  const scheduleReveal = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => { frame.current = null; revealFocusedInput(); });
  }, [revealFocusedInput]);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', scheduleReveal);
    const change = Keyboard.addListener('keyboardWillChangeFrame', scheduleReveal);
    return () => { show.remove(); change.remove(); if (frame.current !== null) cancelAnimationFrame(frame.current); };
  }, [scheduleReveal]);
  return <ScrollView
    keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
    {...props} automaticallyAdjustKeyboardInsets={false} ref={scroll} style={[{ flex: 1 }, style]} scrollEventThrottle={16}
    onFocus={event => { ownedInput.current = TextInput.State.currentlyFocusedInput(); onFocus?.(event); scheduleReveal(); }}
    onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; onScroll?.(event); }}
    onLayout={event => { onLayout?.(event); scheduleReveal(); }}
    onContentSizeChange={(width, height) => { onContentSizeChange?.(width, height); scheduleReveal(); }}
  >{children}</ScrollView>;
});
