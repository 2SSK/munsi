/**
 * Security feature: app passcode (salted hash, wrong-attempt cooldown) and
 * the PasscodeGate lock screen.
 */
export {
  passcodeService,
  setPasscode,
  verifyPasscode,
  clearPasscode,
  isPasscodeEnabled,
  isValidPasscode,
  PASSCODE_MIN_LENGTH,
  PASSCODE_MAX_LENGTH,
} from './passcodeService';
export type { VerifyResult, PasscodeService } from './passcodeService';
export { COOLDOWN_MS, MAX_ATTEMPTS } from './cooldown';
export { LOCK_AFTER_MS } from './gateMachine';
export { PasscodeGate } from './PasscodeGate';
export { VerifyPasscode } from './components/VerifyPasscode';
export { CreatePasscode } from './components/CreatePasscode';
