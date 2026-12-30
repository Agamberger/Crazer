import { useCallback, useMemo, useRef } from 'react';
import { ScrollView, ScrollViewProps, View } from 'react-native';
import { useReducedMotion } from './useReducedMotion';

type ViewInstance = React.ComponentRef<typeof View>;

const MARGIN = 12;

export interface ScrollReveal {
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  /** View wrapping the whole content of the scroll view: positions are measured from it. */
  contentRef: React.RefObject<ViewInstance | null>;
  scrollEvents: Pick<ScrollViewProps, 'onLayout' | 'onScroll'>;
  /** Scrolls down just enough to show the whole element. */
  reveal: (target: ViewInstance | null) => void;
  /** Brings the element to the top of the visible area. */
  scrollToTopOf: (target: ViewInstance | null) => void;
  scrollToStart: () => void;
}

/** Scrolls a `Screen` to one of its elements. Pass `scrollRef` and `scrollEvents` to the screen. */
export const useScrollReveal = (): ScrollReveal => {
  const isReduced = useReducedMotion();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const contentRef = useRef<ViewInstance>(null);
  const offset = useRef(0);
  const viewportHeight = useRef(0);

  const scrollEvents = useMemo<ScrollReveal['scrollEvents']>(
    () => ({
      onLayout: ({ nativeEvent }) => {
        viewportHeight.current = nativeEvent.layout.height;
      },
      onScroll: ({ nativeEvent }) => {
        offset.current = nativeEvent.contentOffset.y;
      },
    }),
    [],
  );

  const measure = useCallback(
    (target: ViewInstance | null, onMeasured: (top: number, bottom: number) => void) => {
      contentRef.current?.measureInWindow((_contentX, contentY) => {
        target?.measureInWindow((_x, y, _width, height) =>
          onMeasured(y - contentY, y - contentY + height),
        );
      });
    },
    [],
  );

  const reveal = useCallback(
    (target: ViewInstance | null) =>
      measure(target, (_top, bottom) => {
        const y = bottom + MARGIN - viewportHeight.current;
        if (y > offset.current) scrollRef.current?.scrollTo({ y, animated: !isReduced });
      }),
    [measure, isReduced],
  );

  const scrollToTopOf = useCallback(
    (target: ViewInstance | null) =>
      measure(target, (top) =>
        scrollRef.current?.scrollTo({ y: Math.max(0, top - MARGIN), animated: !isReduced }),
      ),
    [measure, isReduced],
  );

  const scrollToStart = useCallback(
    () => scrollRef.current?.scrollTo({ y: 0, animated: false }),
    [],
  );

  return { scrollRef, contentRef, scrollEvents, reveal, scrollToTopOf, scrollToStart };
};
