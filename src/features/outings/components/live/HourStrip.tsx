import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, ScrollViewInstance } from 'react-native';
import { Chip } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { clockTime } from '../../utils/liveUtils';

const CHIP_WIDTH = 78;
const STRIDE = CHIP_WIDTH + spacing.sm;

export interface HourStripProps {
  hours: ReadonlyArray<Date>;
  value: Date;
  disabled: boolean;
  onChange: (hour: Date) => void;
}

/** Hours side by side, opened on the chosen one. */
export const HourStrip: React.FC<HourStripProps> = ({ hours, value, disabled, onChange }) => {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const hasOpened = useRef(false);
  const nearest = Math.max(0, hours.filter((hour) => hour <= value).length - 1);

  useEffect(() => {
    if (width === 0) return;
    const centered = nearest * STRIDE + CHIP_WIDTH / 2 - width / 2;
    scroll.current?.scrollTo({ x: Math.max(0, centered), animated: hasOpened.current });
    hasOpened.current = true;
  }, [nearest, width]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.hours}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      testID="hour-strip"
    >
      {hours.map((hour) => {
        const isSelected = hour.getTime() === value.getTime();
        return (
          <Chip
            key={hour.toISOString()}
            label={clockTime(hour)}
            selected={isSelected}
            disabled={disabled}
            onPress={() => onChange(hour)}
            style={[styles.hour, !isSelected && styles.hourOnSheet]}
            testID={`hour-${clockTime(hour)}`}
          />
        );
      })}
    </ScrollView>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  hour: {
    justifyContent: 'center',
    width: CHIP_WIDTH,
  },
  hourOnSheet: {
    backgroundColor: colors.surfaceLight,
  },
  hours: {
    gap: spacing.sm,
  },
}));
