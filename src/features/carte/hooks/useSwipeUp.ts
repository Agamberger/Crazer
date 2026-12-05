import { useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  GestureResponderHandlers,
  PanResponder,
  PanResponderGestureState,
} from 'react-native';

const MIN_SWIPE_DISTANCE = 40;
const MIN_SWIPE_VELOCITY = 0.3;
const MIN_DRAG_TO_CLAIM = 6;
const MAX_TAP_MOVE = 5;

/**
 * Tells whether a released drag is an upward swipe: long enough, or fast enough.
 *
 * @param dy - vertical distance of the drag (negative upward)
 * @param vy - vertical velocity at release (negative upward)
 * @returns `true` for an upward swipe
 */
export function isSwipeUp(dy: number, vy: number): boolean {
  return dy <= -MIN_SWIPE_DISTANCE || (dy < 0 && vy <= -MIN_SWIPE_VELOCITY);
}

/**
 * Tells whether a released press barely moved, i.e. is a tap.
 *
 * @param dx - horizontal distance of the press
 * @param dy - vertical distance of the press
 * @returns `true` for a tap
 */
export function isTap(dx: number, dy: number): boolean {
  return Math.abs(dx) <= MAX_TAP_MOVE && Math.abs(dy) <= MAX_TAP_MOVE;
}

type ResponderCallback<Result> = (
  event: GestureResponderEvent,
  gesture: PanResponderGestureState,
) => Result;

export interface SwipeUpResponderConfig {
  onStartShouldSetPanResponder: ResponderCallback<boolean>;
  onMoveShouldSetPanResponder: ResponderCallback<boolean>;
  onPanResponderTerminationRequest: ResponderCallback<boolean>;
  onPanResponderMove: ResponderCallback<void>;
  onPanResponderRelease: ResponderCallback<void>;
  onPanResponderTerminate: ResponderCallback<void>;
}

export interface SwipeUpCallbacks {
  /** Returns the callback opening the full view, read at release so it is always the latest. */
  getOnOpen: () => () => void;
  /** Called while dragging with the upward drag distance to grow the view by (≥ 0). */
  onDrag: (growth: number) => void;
  /** Called when the drag ends, to bring the view back to its size. */
  onDragEnd: () => void;
}

/**
 * Builds the pan responder callbacks of a card that opens on an upward swipe or a tap. The card
 * claims touches that start on it (buttons inside claim their own taps first, being deeper) and
 * vertical drags that start on a child; horizontal drags are left to the children. It keeps the
 * gesture once claimed: on the web, a mouse drag selecting text would otherwise end it.
 *
 * @param callbacks - open, follow and reset callbacks
 * @returns the pan responder callbacks
 */
export function swipeUpResponderConfig({
  getOnOpen,
  onDrag,
  onDragEnd,
}: SwipeUpCallbacks): SwipeUpResponderConfig {
  return {
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, { dx, dy }) =>
      Math.abs(dy) > MIN_DRAG_TO_CLAIM && Math.abs(dy) > Math.abs(dx),
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, { dy }) => onDrag(Math.max(-dy, 0)),
    onPanResponderRelease: (_, { dx, dy, vy }) => {
      onDragEnd();
      if (isSwipeUp(dy, vy) || isTap(dx, dy)) getOnOpen()();
    },
    onPanResponderTerminate: () => onDragEnd(),
  };
}

export interface SwipeUpGesture {
  /** Gesture handlers to spread on the card. */
  panHandlers: GestureResponderHandlers;
  /** Extra height of the card while it is dragged up, so it grows in place. */
  growth: Animated.Value;
}

/**
 * Makes a card grow as it is dragged up and calls `onOpen` on an upward swipe or a tap; the card
 * springs back to its size when released.
 *
 * @param onOpen - called on an upward swipe or a tap
 * @returns the gesture handlers and the card's extra height
 */
export function useSwipeUp(onOpen: () => void): SwipeUpGesture {
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const growth = useRef(new Animated.Value(0)).current;
  const responder = useRef(
    PanResponder.create(
      swipeUpResponderConfig({
        getOnOpen: () => onOpenRef.current,
        onDrag: (value) => growth.setValue(value),
        onDragEnd: () =>
          Animated.spring(growth, { toValue: 0, useNativeDriver: false, bounciness: 4 }).start(),
      }),
    ),
  ).current;
  return { panHandlers: responder.panHandlers, growth };
}
