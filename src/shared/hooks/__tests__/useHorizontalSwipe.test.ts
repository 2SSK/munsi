import { isHorizontalSwipe, swipeDirection } from '../useHorizontalSwipe';

describe('horizontal swipe', () => {
  const W = 400;
  it('takes over a clearly horizontal drag that starts inside the screen', () => {
    expect(isHorizontalSwipe(100, 0, 300, W)).toBe(true);   // started at 200, moving right
    expect(isHorizontalSwipe(-100, 10, 100, W)).toBe(true); // started at 200, moving left
  });
  it('leaves vertical scrolls, tiny drags and edge (back-gesture) swipes alone', () => {
    expect(isHorizontalSwipe(30, 40, 300, W)).toBe(false);
    expect(isHorizontalSwipe(10, 0, 300, W)).toBe(false);
    expect(isHorizontalSwipe(100, 0, 110, W)).toBe(false);  // started at x = 10
    expect(isHorizontalSwipe(-100, 0, 290, W)).toBe(false); // started at x = 390
  });
  it('maps left to next and right to previous', () => {
    expect(swipeDirection(-120)).toBe('next');
    expect(swipeDirection(120)).toBe('prev');
    expect(swipeDirection(30)).toBeNull();
  });
});
