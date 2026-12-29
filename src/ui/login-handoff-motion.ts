import { AppState } from 'react-native';
import { useLoginStoryboard } from '@/ui/login-storyboard';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { cancelAnimation, Easing, interpolate, runOnJS, useAnimatedProps, useAnimatedStyle, useReducedMotion as useSystemReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useReducedMotion as useAppReducedMotion } from '@/ui/use-reduced-motion';
import { claimLoginArrival, finishLoginHandoff, getLoginHandoff, LOGIN_MOTION, readLoginArrival, subscribeLoginHandoff } from '@/ui/login-handoff-state';

export function useLoginHandoff() { return useSyncExternalStore(subscribeLoginHandoff, getLoginHandoff, getLoginHandoff); }
function useMotionDisabled() {
  const system = useSystemReducedMotion();
  const app = useAppReducedMotion();
  return system || app === true;
}
function eased(value: number, start: number, duration: number) {
  'worklet';
  const x = Math.min(1, Math.max(0, (value - start) / duration));
  return 1 - (1 - x) ** 3;
}

export function useLoginExitMotion(heroHeight: number, heroWidth: number) {
  const reduced = useMotionDisabled();
  const reducedRef = useRef(reduced); reducedRef.current = reduced;
  // Navigation happens immediately after successful authentication. The root
  // overlay acknowledges the button while Home is already mounted underneath.
  const playExit = useCallback((onDone: () => void) => { onDone(); return Promise.resolve(); }, []);
  const buttonStyle = useAnimatedStyle(() => ({ opacity: 1 }));
  const heroStyle = useAnimatedStyle(() => ({ opacity: 1 }));
  const formStyle = useAnimatedStyle(() => ({ opacity: 1 }));
  return { playExit, canAnimate: () => !reducedRef.current, buttonStyle, heroStyle, formStyle };
}

export function useLoginArrivalMotion(ratio: number, primary: string, gold: string) {
  const params = useLocalSearchParams<{ fromLogin?: string; loginTransition?: string }>();
  const reduced = useMotionDisabled();
  const requested = useRef(readLoginArrival(params.fromLogin, params.loginTransition)).current;
  const animate = Boolean(requested?.animate && !reduced);
  const storyboard = useLoginStoryboard();
  const elapsed = storyboard.elapsed;
  const placed = useSharedValue(animate ? 0 : 1);
  const completed = useRef(false);
  const finish = useCallback(() => {
    if (!requested || completed.current) return;
    completed.current = true;
    cancelAnimation(placed); placed.value = 1;
    elapsed.value = LOGIN_MOTION.arrival;
    finishLoginHandoff(requested.id);
    router.setParams({ fromLogin: undefined, loginTransition: undefined });
  }, [requested, placed, elapsed]);
  useEffect(() => () => { if(requested) finishLoginHandoff(requested.id); }, [requested]);
  useEffect(() => {
    if (!requested || (animate && !storyboard.ready)) return;
    const claim = claimLoginArrival('true', String(requested.id));
    if (!claim) { elapsed.value = LOGIN_MOTION.arrival; placed.value = 1; finish(); return; }
    if (!animate) { elapsed.value = LOGIN_MOTION.arrival; placed.value = 1; finish(); return; }
    elapsed.value = withTiming(LOGIN_MOTION.arrival, { duration: LOGIN_MOTION.arrival, easing: Easing.linear }, done => { if (done) runOnJS(finish)(); });
    placed.value = withDelay(600, withSpring(1, { damping: 14, stiffness: 140, mass: 0.5, energyThreshold: 0.001 }));
    return () => { cancelAnimation(elapsed); cancelAnimation(placed); finishLoginHandoff(requested.id); };
    // One request ticket owns this entrance; data refreshes never replay it.
  }, [requested, storyboard.ready]);
  useEffect(() => {
    if (reduced && requested && !completed.current) {
      cancelAnimation(elapsed); elapsed.value = LOGIN_MOTION.arrival; finish();
    }
  }, [reduced, requested, elapsed, finish]);
  useEffect(() => {
    if (!requested) return;
    const subscription = AppState.addEventListener('change', state => { if (state !== 'active') { cancelAnimation(elapsed); finish(); } });
    return () => subscription.remove();
  }, [requested, elapsed, finish]);
  const greetingStyle = useAnimatedStyle(() => {
    const p = eased(elapsed.value, 0, 250); return { opacity: 0.65 + 0.35 * p, transform: [{ translateY: -8 * (1 - p) }] };
  });
  const summaryStyle = useAnimatedStyle(() => {
    const p = eased(elapsed.value, 80, 250); return { opacity: 0.65 + 0.35 * p, transform: [{ translateY: -6 * (1 - p) }] };
  });
  const focusStyle = useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * eased(elapsed.value, 600, 250), transform: [{ translateY: 12 * (1 - placed.value) }, { scale: 0.985 + 0.015 * placed.value }] }));
  const footerStyle = useAnimatedStyle(() => ({ opacity: eased(elapsed.value, 760, 250), transform: [{ translateY: 6 * (1 - eased(elapsed.value, 760, 250)) }] }));
  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: 176 * (1 - Math.max(0, Math.min(1, ratio)) * eased(elapsed.value, 80, 300)),
    stroke: primary,
  }), [ratio, primary]);
  // The root overlay is the only animated mascot; the resting Home mascot
  // takes over after its measured landing, preventing a duplicate or jump.
  const mascotStyle = useAnimatedStyle(() => ({ opacity: animate && elapsed.value < LOGIN_MOTION.arrival ? 0 : 1 }));
  const paperStyle = useAnimatedStyle(() => ({ opacity: 0 }));
  const actionsStyle = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * eased(elapsed.value, 680, 250), transform: [{ translateY: 5 * (1 - eased(elapsed.value, 680, 250)) }] }));
  const overdueStyle = useAnimatedStyle(() => ({ opacity: 0.6 + 0.4 * eased(elapsed.value, 900, 200), transform: [{ scale: interpolate(elapsed.value, [900, 1000, 1100], [1, 1.035, 1], 'clamp') }] }));
  return { fromLogin: animate && !completed.current, greetingStyle, summaryStyle, focusStyle, footerStyle, ringProps, mascotStyle, paperStyle, actionsStyle, overdueStyle };

}

export function useLoginNavbarMotion(home: boolean) {
  const handoff = useLoginHandoff();
  const reduced = useMotionDisabled();
  const {elapsed} = useLoginStoryboard();
  const active = home && handoff.phase === 'entering' && handoff.animate && !reduced;
  return useAnimatedStyle(() => {
    const p = active ? eased(elapsed.value, LOGIN_MOTION.navDelay, LOGIN_MOTION.navDuration) : 1;
    return { opacity: p, transform: [{translateY: 12 * (1-p)}] };
  });
}
