import React from 'react';
import { AccessibilityInfo, Animated, ScrollView, View } from 'react-native';
import { act, render, renderHook } from '@testing-library/react-native';
import { usePlayback } from '../usePlayback';
import { usePop } from '../usePop';
import { useReducedMotion } from '../useReducedMotion';
import { ScrollReveal, useScrollReveal } from '../useScrollReveal';

const setReducedMotion = (value: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(value);

const settle = () => act(async () => undefined);

describe('motion hooks', () => {
  afterEach(() => jest.restoreAllMocks());

  it('usePop plays when it becomes active, not when it already was', async () => {
    setReducedMotion(false);
    const sequence = jest.spyOn(Animated, 'sequence');
    const { rerender } = renderHook(({ on }: { on: boolean }) => usePop(on), {
      initialProps: { on: true },
    });
    await settle();
    expect(sequence).not.toHaveBeenCalled();
    rerender({ on: false });
    rerender({ on: true });
    expect(sequence).toHaveBeenCalledTimes(1);
  });

  it('usePop stays still with reduced motion', async () => {
    setReducedMotion(true);
    const sequence = jest.spyOn(Animated, 'sequence');
    const { result, rerender } = renderHook(
      ({ on }: { on: boolean }) => ({ scale: usePop(on), isReduced: useReducedMotion() }),
      { initialProps: { on: false } },
    );
    await settle();
    expect(result.current.isReduced).toBe(true);
    rerender({ on: true });
    expect(sequence).not.toHaveBeenCalled();
  });

  describe('usePlayback', () => {
    let clock: Animated.Value;
    const Probe: React.FC<{ trigger: number }> = ({ trigger }) => {
      clock = usePlayback(trigger, { durationMs: 100 });
      return <Animated.View style={{ opacity: clock }} />;
    };
    const valueOf = (value: Animated.Value) => (value as unknown as { _value: number })._value;

    it('restarts from the beginning when its trigger changes, not when it appears', async () => {
      setReducedMotion(false);
      const { rerender } = render(<Probe trigger={0} />);
      await settle();
      expect(valueOf(clock)).toBe(1);
      rerender(<Probe trigger={1} />);
      expect(valueOf(clock)).toBe(0);
    });

    it('stays at rest with reduced motion', async () => {
      setReducedMotion(true);
      const { rerender } = render(<Probe trigger={0} />);
      await settle();
      rerender(<Probe trigger={1} />);
      expect(valueOf(clock)).toBe(1);
    });
  });

  it('useScrollReveal scrolls only as far as needed', async () => {
    setReducedMotion(true);
    let scroll: ScrollReveal | undefined;
    const Probe = () => {
      scroll = useScrollReveal();
      return <View />;
    };
    render(<Probe />);
    await settle();
    const reveal = scroll as ScrollReveal;
    const scrollTo = jest.fn();
    type ViewInstance = React.ComponentRef<typeof View>;
    const viewAt = (y: number, height: number) =>
      ({
        measureInWindow: (callback: (x: number, y: number, w: number, h: number) => void) =>
          callback(0, y, 100, height),
      }) as unknown as ViewInstance;
    reveal.scrollRef.current = { scrollTo } as unknown as React.ComponentRef<typeof ScrollView>;
    reveal.contentRef.current = viewAt(100, 1000);
    reveal.scrollEvents.onLayout?.({ nativeEvent: { layout: { height: 400 } } } as never);

    reveal.reveal(viewAt(200, 100));
    expect(scrollTo).not.toHaveBeenCalled();
    reveal.reveal(viewAt(500, 100));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 112, animated: false });
  });
});
