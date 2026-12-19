import { useMemo, useRef } from 'react';
import { Dimensions, PanResponder, type GestureResponderHandlers } from 'react-native';

/** Ignore swipes that start this close to a screen edge (Android back gesture). */
const EDGE = 24;
/** Horizontal travel that counts as a swipe. */
const DISTANCE = 60;

/**
 * Left/right swipe on a region, e.g. to change month. Spread the returned
 * handlers on a View that wraps the list: vertical scrolling is untouched,
 * and only a clearly horizontal drag is taken over.
 */
export function useHorizontalSwipe(onPrev: () => void, onNext: () => void, enabled = true): GestureResponderHandlers {
  const latest = useRef({ onPrev, onNext, enabled });
  latest.current = { onPrev, onNext, enabled };

  return useMemo(() => {
    const isSwipe = (dx: number, dy: number, x0: number): boolean => {
      const width = Dimensions.get('window').width;
      return latest.current.enabled && Math.abs(dx) > 25 && Math.abs(dx) > Math.abs(dy) * 2 && x0 > EDGE && x0 < width - EDGE;
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => isSwipe(g.dx, g.dy, g.x0),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) < DISTANCE) return;
        if (g.dx < 0) latest.current.onNext();
        else latest.current.onPrev();
      },
    }).panHandlers;
  }, []);
}
