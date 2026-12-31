import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, ScrollViewInstance, TouchableOpacity, View } from 'react-native';
import { makeStyles, opacity, useTheme } from '@/shared/theme';
import { DashedLine } from './DashedLine';
import { TicketPart, TicketPartData } from './TicketPart';

/** Narrowest part whose content can be read. */
const MIN_PART_WIDTH = 88;

/** « + » at the end of the parts. */
export interface TicketAddition {
  label: string;
  isCurrent: boolean;
  onPress: () => void;
}

export interface TicketStripProps {
  parts: ReadonlyArray<TicketPartData>;
  addition?: TicketAddition;
  disabled: boolean;
}

/** The parts of the ticket side by side; they scroll when there are too many for the screen. */
export const TicketStrip: React.FC<TicketStripProps> = ({ parts, addition, disabled }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const isScrollable = width > 0 && parts.length * MIN_PART_WIDTH > width;
  const currentIndex = parts.findIndex(({ isCurrent }) => isCurrent);

  useEffect(() => {
    if (!isScrollable || currentIndex < 0) return;
    const centered = (currentIndex + 0.5) * MIN_PART_WIDTH - width / 2;
    scroll.current?.scrollTo({ x: Math.max(0, centered), animated: true });
  }, [isScrollable, currentIndex, width]);

  const items = parts.map((part, index) => (
    <View key={part.id} style={isScrollable ? styles.fixedPart : styles.part}>
      <TicketPart part={part} hasSeparator={index > 0} disabled={disabled} />
    </View>
  ));

  return (
    <View style={styles.strip}>
      {parts.length > 0 ? (
        <View style={styles.part} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {isScrollable ? (
            <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false}>
              {items}
            </ScrollView>
          ) : (
            items
          )}
        </View>
      ) : null}
      {addition ? (
        <TouchableOpacity
          style={parts.length > 0 ? styles.addition : styles.onlyAddition}
          onPress={addition.onPress}
          disabled={disabled}
          activeOpacity={opacity.pressed}
          accessibilityRole="button"
          accessibilityLabel={addition.label}
          accessibilityState={{ selected: addition.isCurrent, disabled }}
          testID="ticket-add"
        >
          {parts.length > 0 ? (
            <DashedLine
              color={colors.background}
              orientation="vertical"
              count={6}
              style={styles.separator}
            />
          ) : null}
          <Ionicons name="add" size={26} color={colors.textPrimary} />
          {addition.isCurrent ? <View style={styles.marker} /> : null}
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  addition: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 52,
  },
  fixedPart: {
    flexDirection: 'row',
    width: MIN_PART_WIDTH,
  },
  marker: {
    backgroundColor: colors.textPrimary,
    borderRadius: 2,
    bottom: 4,
    height: 3,
    position: 'absolute',
    width: 28,
  },
  onlyAddition: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  part: {
    flex: 1,
    flexDirection: 'row',
    minWidth: 0,
  },
  separator: {
    bottom: 3,
    left: 0,
    position: 'absolute',
    top: 3,
  },
  strip: {
    flex: 1,
    flexDirection: 'row',
  },
}));
