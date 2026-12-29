/** UI-only, in-memory handshake. Never persisted with auth or offline data. */
export const LOGIN_MOTION = {
  exit: 0, arrival: 1200, nod: 200, nativeFade: 0,
  navDelay: 840, navDuration: 260,
} as const;

type Handoff = { id: number; phase: 'idle' | 'submitting' | 'exiting' | 'entering'; animate: boolean; claimed: boolean };
let sequence = 0;
let state: Handoff = { id: 0, phase: 'idle', animate: false, claimed: false };
const listeners = new Set<() => void>();
export const getLoginHandoff = () => state;
export const subscribeLoginHandoff = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
function publish(next: Handoff) { state = next; listeners.forEach(listener => listener()); }
export const holdsAuthRedirect = () => state.phase !== 'idle';
export function beginLoginHandoff() {
  const id = ++sequence;
  publish({ id, phase: 'submitting', animate: false, claimed: false });
  return id;
}
export function succeedLoginHandoff(id: number, animate: boolean) {
  if (state.id === id && state.phase === 'submitting') publish({ ...state, phase: 'exiting', animate });
}
export function prepareLoginArrival(id: number) {
  if (state.id === id && state.phase === 'exiting') publish({ ...state, phase: 'entering' });
}
export function readLoginArrival(fromLogin: unknown, ticket: unknown): Handoff | null {
  return fromLogin === 'true' && String(state.id) === ticket && state.phase === 'entering' && !state.claimed ? state : null;
}
export function claimLoginArrival(fromLogin: unknown, ticket: unknown) {
  const entry = readLoginArrival(fromLogin, ticket);
  if (entry) publish({ ...entry, claimed: true });
  return entry;
}
export function finishLoginHandoff(id: number) {
  if (state.id === id) publish({ id, phase: 'idle', animate: false, claimed: false });
}
export function abandonLoginExit(id: number) {
  if (state.id === id && state.phase !== 'entering') finishLoginHandoff(id);
}

/** The measured root overlay owns the handoff; native transitions stay disabled. */
export function loginRouteAnimation(reduced: boolean): 'fade' | 'none' {
  // The root overlay owns the storyboard; native route fading would double it.
  return 'none';
}
