import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { useReducedMotion } from '@/shared/hooks';
import { Sending, SendingClocks } from '../types/sending';
import { INTRO_END, READING_TIME } from '../utils/sendingPlan';

const REWIND_DURATION_MS = 320;

export interface SendingAnimation {
  clocks: SendingClocks;
  /** The last ticket has landed. */
  isLanded: boolean;
  isReduced: boolean;
  /** Goes to the end, as soon as the sending is confirmed. */
  skip: () => void;
}

const startClock = (
  clock: Animated.Value,
  toValue: number,
  durationMs: number,
): Animated.CompositeAnimation => {
  const animation = Animated.timing(clock, {
    toValue,
    duration: durationMs,
    easing: Easing.linear,
    useNativeDriver: Platform.OS !== 'web',
  });
  animation.start();
  return animation;
};

/**
 * Advances a clock, then calls `onElapsed`. The wait has its own timer: opening the outing must
 * not depend on the drawing.
 * @returns stops both.
 */
const playUntil = (
  clock: Animated.Value,
  toValue: number,
  durationMs: number,
  onElapsed: () => void,
): (() => void) => {
  const animation = startClock(clock, toValue, durationMs);
  const timer = setTimeout(onElapsed, durationMs);
  return () => {
    clearTimeout(timer);
    animation.stop();
  };
};

/**
 * Plays the sending of the invitation. The tickets wait in the fan until the sending is confirmed;
 * when it fails (`sending` is `null` again), the ticket is put back together.
 * @param landedAt when the last ticket lands, in seconds after the confirmation.
 * @param onFinished called once, at the end or when skipped, never before the confirmation.
 */
export const useSendingAnimation = (
  sending: Sending | null,
  landedAt: number,
  onFinished: () => void,
): SendingAnimation => {
  const isReduced = useReducedMotion();
  const intro = useRef(new Animated.Value(0)).current;
  const flight = useRef(new Animated.Value(0)).current;
  const [step, setStep] = useState<'intro' | 'waiting' | 'landed' | 'finished'>('intro');
  const [isSkipped, setIsSkipped] = useState(false);
  const hasStarted = useRef(false);
  const isSending = sending !== null;
  const isConfirmed = Boolean(sending?.isConfirmed);

  useEffect(() => {
    if (isSending) {
      hasStarted.current = true;
      return playUntil(intro, INTRO_END, isReduced ? 0 : INTRO_END * 1000, () =>
        setStep('waiting'),
      );
    }
    if (!hasStarted.current) return undefined;
    hasStarted.current = false;
    setStep('intro');
    setIsSkipped(false);
    flight.setValue(0);
    const rewind = startClock(intro, 0, isReduced ? 0 : REWIND_DURATION_MS);
    return () => rewind.stop();
  }, [isSending, isReduced, intro, flight]);

  useEffect(() => {
    if (!isConfirmed || isSkipped || step !== 'waiting') return undefined;
    return playUntil(flight, landedAt, isReduced ? 0 : landedAt * 1000, () => setStep('landed'));
  }, [isConfirmed, isSkipped, step, landedAt, isReduced, flight]);

  useEffect(() => {
    if (isSkipped || step !== 'landed') return undefined;
    const end = landedAt + READING_TIME;
    // With reduced motion, the end is shown at once and only stays long enough to be read.
    if (isReduced) flight.setValue(end);
    return playUntil(flight, end, READING_TIME * 1000, () => setStep('finished'));
  }, [isSkipped, step, landedAt, isReduced, flight]);

  const latestOnFinished = useRef(onFinished);
  useEffect(() => {
    latestOnFinished.current = onFinished;
  });
  const isFinished = isConfirmed && (isSkipped || step === 'finished');
  useEffect(() => {
    if (isFinished) latestOnFinished.current();
  }, [isFinished]);

  return {
    clocks: { intro, flight },
    isLanded: step === 'landed' || step === 'finished',
    isReduced,
    skip: () => setIsSkipped(true),
  };
};
