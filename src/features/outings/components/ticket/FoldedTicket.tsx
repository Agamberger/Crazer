import React from 'react';
import { ColorValue, StyleProp, TouchableOpacity, View, ViewStyle } from 'react-native';
import { makeStyles, opacity, spacing } from '@/shared/theme';
import { Perforation } from './Perforation';

const CORNER_RADIUS = 20;
const NOTCH_SIZE = 18;

export interface FoldedTicketProps {
  /** Torn off part, on one side of the ticket. */
  stub: React.ReactNode;
  stubSide: 'left' | 'right';
  stubColor: ColorValue;
  stubStyle?: StyleProp<ViewStyle>;
  bodyColor: ColorValue;
  /** Dashes between both parts, for the height of the ticket. */
  dashCount: number;
  onPress: () => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children: React.ReactNode;
}

/** A small ticket to open, in a list. */
export const FoldedTicket: React.FC<FoldedTicketProps> = ({
  stub,
  stubSide,
  stubColor,
  stubStyle,
  bodyColor,
  dashCount,
  onPress,
  accessibilityLabel,
  style,
  testID,
  children,
}) => {
  const styles = useStyles();
  const isStubFirst = stubSide === 'left';
  const stubPart = (
    <View
      style={[
        styles.stub,
        isStubFirst ? styles.leftCorners : styles.rightCorners,
        { backgroundColor: stubColor },
        stubStyle,
      ]}
    >
      {stub}
    </View>
  );
  return (
    <TouchableOpacity
      style={[styles.ticket, style]}
      onPress={onPress}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      {isStubFirst ? stubPart : null}
      {isStubFirst ? (
        <Perforation orientation="vertical" count={dashCount} notchSize={NOTCH_SIZE} />
      ) : null}
      <View
        style={[
          styles.body,
          isStubFirst ? styles.rightCorners : styles.leftCorners,
          { backgroundColor: bodyColor },
        ]}
      >
        {children}
      </View>
      {isStubFirst ? null : (
        <Perforation orientation="vertical" count={dashCount} notchSize={NOTCH_SIZE} />
      )}
      {isStubFirst ? null : stubPart}
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(() => ({
  body: {
    flex: 1,
    gap: spacing.xs,
    justifyContent: 'center',
    minWidth: 0,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
  },
  leftCorners: {
    borderBottomLeftRadius: CORNER_RADIUS,
    borderTopLeftRadius: CORNER_RADIUS,
  },
  rightCorners: {
    borderBottomRightRadius: CORNER_RADIUS,
    borderTopRightRadius: CORNER_RADIUS,
  },
  stub: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm + spacing.xs,
  },
  ticket: {
    flexDirection: 'row',
  },
}));
