/**
 * PasscodeGate state machine (pure). The component feeds it the stored
 * setting and AppState transitions; it decides when the lock screen shows.
 *
 * - Cold start: `checking` until the setting is read, then `locked` (passcode
 *   on) or `unlocked`.
 * - Back from the background after more than LOCK_AFTER_MS: `locked`.
 *
 * @module features/security/gateMachine
 */

/** Matches the "Lock app after: 1 min" row in Settings → Passcode. */
export const LOCK_AFTER_MS = 60_000;

export type GateStatus = 'checking' | 'locked' | 'unlocked';

export interface GateState {
  status: GateStatus;
  /** Whether a passcode is set. */
  enabled: boolean;
  /** Epoch ms the app went to the background, or null while in front. */
  backgroundedAt: number | null;
}

export type GateEvent =
  | { type: 'resolved'; enabled: boolean }
  | { type: 'enabledChanged'; enabled: boolean }
  | { type: 'background'; at: number }
  | { type: 'foreground'; at: number }
  | { type: 'unlocked' };

export const INITIAL_GATE_STATE: GateState = {
  status: 'checking',
  enabled: false,
  backgroundedAt: null,
};

export function gateReducer(state: GateState, event: GateEvent): GateState {
  switch (event.type) {
    case 'resolved':
      return { status: event.enabled ? 'locked' : 'unlocked', enabled: event.enabled, backgroundedAt: null };
    case 'enabledChanged':
      // Turning it on from Settings must not lock the user out mid-flow;
      // turning it off opens the gate.
      if (state.status === 'checking') return { ...state, enabled: event.enabled };
      return { ...state, enabled: event.enabled, status: event.enabled ? state.status : 'unlocked' };
    case 'background':
      if (state.status === 'checking') return state;
      return { ...state, backgroundedAt: state.backgroundedAt ?? event.at };
    case 'foreground': {
      if (state.status === 'checking') return state;
      const away = state.backgroundedAt === null ? 0 : event.at - state.backgroundedAt;
      const lock = state.enabled && state.status === 'unlocked' && away > LOCK_AFTER_MS;
      return { ...state, status: lock ? 'locked' : state.status, backgroundedAt: null };
    }
    case 'unlocked':
      return { ...state, status: 'unlocked', backgroundedAt: null };
    default:
      return state;
  }
}
