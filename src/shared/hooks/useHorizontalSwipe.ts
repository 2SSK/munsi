import { useMemo, useRef } from 'react';
import { Dimensions, PanResponder, type GestureResponderHandlers } from 'react-native';

/** Ignore swipes that start this close to a screen edge (Android back gesture). */
const EDGE = 24;
/** Horizontal travel that counts as a swipe on release. */
const DISTANCE = 60;

/**
 * Whether a drag should be taken over as a horizontal swipe. Before a
 * responder is granted React Native leaves gestureState.x0 at 0, so the start
 * point is the current position minus the distance moved.
 */
export function isHorizontalSwipe(dx: number, dy: number, moveX: number, width: number): boolean {
  const startX = moveX - dx;
  return Math.abs(dx) > 25 && Math.abs(dx) > Math.abs(dy) * 2 && startX > EDGE && startX < width - EDGE;
}

/** Swipe left → next period, right → previous; short drags do nothing. */
export function swipeDirection(dx: number): 'next' | 'prev' | null {
  if (Math.abs(dx) < DISTANCE) return null;
  return dx < 0 ? 'next' : 'prev';
}

/**
 * Left/right swipe on a region, e.g. to change month. Spread the returned
 * handlers on a View that wraps the list: vertical scrolling is untouched,
 * and only a clearly horizontal drag is taken over.
 */
export function useHorizontalSwipe(onPrev: () => void, onNext: () => void, enabled = true): GestureResponderHandlers {
  const latest = useRef({ onPrev, onNext, enabled });
  latest.current = { onPrev, onNext, enabled };

  return useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          latest.current.enabled && isHorizontalSwipe(g.dx, g.dy, g.moveX, Dimensions.get('window').width),
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, g) => {
          const direction = swipeDirection(g.dx);
          if (direction === 'next') latest.current.onNext();
          else if (direction === 'prev') latest.current.onPrev();
        },
      }).panHandlers,
    []
  );
}
