import { INITIAL_GATE_STATE, LOCK_AFTER_MS, gateReducer, type GateState } from '../gateMachine';

const run = (events: Parameters<typeof gateReducer>[1][], start: GateState = INITIAL_GATE_STATE) =>
  events.reduce(gateReducer, start);

describe('gateReducer', () => {
  it('starts checking', () => {
    expect(INITIAL_GATE_STATE.status).toBe('checking');
  });

  it('locks on cold start when a passcode is enabled', () => {
    expect(run([{ type: 'resolved', enabled: true }]).status).toBe('locked');
  });

  it('stays open on cold start without a passcode', () => {
    expect(run([{ type: 'resolved', enabled: false }]).status).toBe('unlocked');
  });

  it('unlocks after a correct code', () => {
    expect(run([{ type: 'resolved', enabled: true }, { type: 'unlocked' }]).status).toBe('unlocked');
  });

  it('locks again after more than 60 s in the background', () => {
    const state = run([
      { type: 'resolved', enabled: true },
      { type: 'unlocked' },
      { type: 'background', at: 1_000 },
      { type: 'foreground', at: 1_000 + LOCK_AFTER_MS + 1 },
    ]);
    expect(state).toEqual({ status: 'locked', enabled: true, backgroundedAt: null });
  });

  it('does not lock after a short trip to the background', () => {
    const state = run([
      { type: 'resolved', enabled: true },
      { type: 'unlocked' },
      { type: 'background', at: 1_000 },
      { type: 'foreground', at: 1_000 + LOCK_AFTER_MS },
    ]);
    expect(state.status).toBe('unlocked');
    expect(state.backgroundedAt).toBeNull();
  });

  it('measures from the first background event', () => {
    const state = run([
      { type: 'resolved', enabled: true },
      { type: 'unlocked' },
      { type: 'background', at: 0 },
      { type: 'background', at: 50_000 },
      { type: 'foreground', at: 61_000 },
    ]);
    expect(state.status).toBe('locked');
  });

  it('never locks when no passcode is set', () => {
    const state = run([
      { type: 'resolved', enabled: false },
      { type: 'background', at: 0 },
      { type: 'foreground', at: 10 * LOCK_AFTER_MS },
    ]);
    expect(state.status).toBe('unlocked');
  });

  it('enabling a passcode while open keeps the app open', () => {
    const state = run([{ type: 'resolved', enabled: false }, { type: 'enabledChanged', enabled: true }]);
    expect(state).toEqual({ status: 'unlocked', enabled: true, backgroundedAt: null });
  });

  it('disabling the passcode opens a locked gate', () => {
    const state = run([{ type: 'resolved', enabled: true }, { type: 'enabledChanged', enabled: false }]);
    expect(state.status).toBe('unlocked');
  });

  it('ignores app-state events until the stored setting is read', () => {
    const state = run([{ type: 'background', at: 0 }, { type: 'foreground', at: 10 * LOCK_AFTER_MS }]);
    expect(state).toEqual(INITIAL_GATE_STATE);
  });
});
