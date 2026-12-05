import { GestureResponderEvent, PanResponderGestureState } from 'react-native';
import { isSwipeUp, isTap, swipeUpResponderConfig } from '../hooks/useSwipeUp';

const gesture = (dy: number, vy: number, dx = 0): PanResponderGestureState => ({
  stateID: 1,
  moveX: 0,
  moveY: 0,
  x0: 0,
  y0: 0,
  dx,
  dy,
  vx: 0,
  vy,
  numberActiveTouches: 1,
});

const event = {} as GestureResponderEvent;

describe('isSwipeUp', () => {
  it('accepts a long or fast upward drag', () => {
    expect(isSwipeUp(-60, 0)).toBe(true);
    expect(isSwipeUp(-15, -0.5)).toBe(true);
  });

  it('refuses short, slow or downward drags', () => {
    expect(isSwipeUp(-20, -0.1)).toBe(false);
    expect(isSwipeUp(80, 0.5)).toBe(false);
    expect(isSwipeUp(0, 0)).toBe(false);
  });
});

describe('isTap', () => {
  it('accepts a press that barely moved and refuses a drag', () => {
    expect(isTap(2, -3)).toBe(true);
    expect(isTap(0, -20)).toBe(false);
    expect(isTap(30, 0)).toBe(false);
  });
});

describe('swipeUpResponderConfig', () => {
  const setup = () => {
    const onOpen = jest.fn();
    const onDrag = jest.fn();
    const onDragEnd = jest.fn();
    const config = swipeUpResponderConfig({ getOnOpen: () => onOpen, onDrag, onDragEnd });
    return { config, onOpen, onDrag, onDragEnd };
  };

  it('claims touches on the view and vertical drags, leaving horizontal drags to the children', () => {
    const { config } = setup();

    expect(config.onStartShouldSetPanResponder(event, gesture(0, 0))).toBe(true);
    expect(config.onMoveShouldSetPanResponder(event, gesture(-12, 0, 2))).toBe(true);
    expect(config.onMoveShouldSetPanResponder(event, gesture(-3, 0))).toBe(false);
    expect(config.onMoveShouldSetPanResponder(event, gesture(-10, 0, 40))).toBe(false);
  });

  it('keeps the swipe when the browser selects text during the drag (web)', () => {
    const { config } = setup();
    expect(config.onPanResponderTerminationRequest(event, gesture(-20, 0))).toBe(false);
  });

  it('grows the view by the upward drag distance, never shrinks it', () => {
    const { config, onDrag } = setup();

    config.onPanResponderMove(event, gesture(-50, 0));
    config.onPanResponderMove(event, gesture(30, 0));
    expect(onDrag).toHaveBeenNthCalledWith(1, 50);
    expect(onDrag).toHaveBeenNthCalledWith(2, 0);
  });

  it('opens on an upward swipe or a tap, and always puts the view back', () => {
    const { config, onOpen, onDragEnd } = setup();

    config.onPanResponderRelease(event, gesture(40, 0.4));
    config.onPanResponderRelease(event, gesture(-20, -0.1));
    expect(onOpen).not.toHaveBeenCalled();

    config.onPanResponderRelease(event, gesture(-70, -0.2));
    config.onPanResponderRelease(event, gesture(1, 1));
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onDragEnd).toHaveBeenCalledTimes(4);
  });

  it('puts the view back when the gesture is taken away', () => {
    const { config, onOpen, onDragEnd } = setup();
    config.onPanResponderTerminate(event, gesture(-80, -1));
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });
});
