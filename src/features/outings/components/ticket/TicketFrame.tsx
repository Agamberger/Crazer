import React from 'react';
import { Animated, LayoutChangeEvent, StyleProp, View, ViewStyle } from 'react-native';
import { Button, IconName } from '@/shared/components';
import { makeStyles, spacing, useTheme } from '@/shared/theme';
import { DashedLine } from './DashedLine';

export const TICKET_CORNER_RADIUS = 24;
const NOTCH_SIZE = 22;

/** The main action of the screen, on the part of the ticket that is torn off. */
export interface TicketStub {
  title: string;
  icon?: IconName;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  testID: string;
}

/** Something quieter to do instead of the main action. */
export interface TicketSecondaryAction {
  title: string;
  onPress: () => void;
  testID: string;
}

export interface TicketFrameProps {
  /** Upper part of the ticket, above the perforation. */
  children: React.ReactNode;
  stub: TicketStub;
  secondaryActions?: ReadonlyArray<TicketSecondaryAction>;
  style?: StyleProp<ViewStyle>;
  /** Movement of the stub and of the secondary actions. */
  stubStyle?: Animated.WithAnimatedValue<ViewStyle>;
  secondaryStyle?: Animated.WithAnimatedValue<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  testID?: string;
}

/** Shape of a ticket: its content, the perforation, and the stub that is the one main action. */
export const TicketFrame: React.FC<TicketFrameProps> = ({
  children,
  stub,
  secondaryActions = [],
  style,
  stubStyle,
  secondaryStyle,
  onLayout,
  testID = 'ticket',
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const isBusy = Boolean(stub.loading);
  return (
    <View style={[styles.container, style]} onLayout={onLayout} testID={testID}>
      {children}
      <View style={styles.perforation} pointerEvents="none">
        <DashedLine
          color={colors.background}
          orientation="horizontal"
          count={28}
          style={styles.perforationLine}
        />
        <View style={[styles.notch, styles.notchLeft]} />
        <View style={[styles.notch, styles.notchRight]} />
      </View>
      <Animated.View style={stubStyle}>
        <Button
          title={stub.title}
          rightIcon={stub.icon}
          fullWidth
          loading={isBusy}
          disabled={stub.disabled}
          onPress={stub.onPress}
          style={styles.stub}
          textStyle={stub.disabled ? styles.stubInformation : undefined}
          testID={stub.testID}
        />
      </Animated.View>
      {secondaryActions.length > 0 ? (
        <Animated.View style={[styles.secondary, secondaryStyle]}>
          {secondaryActions.map((action) => (
            <Button
              key={action.testID}
              title={action.title}
              variant="ghost"
              disabled={isBusy}
              onPress={action.onPress}
              style={styles.secondaryAction}
              testID={action.testID}
            />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    marginBottom: spacing.sm,
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  notch: {
    backgroundColor: colors.background,
    borderRadius: NOTCH_SIZE / 2,
    height: NOTCH_SIZE,
    position: 'absolute',
    top: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
  },
  notchLeft: {
    left: -NOTCH_SIZE / 2,
  },
  notchRight: {
    right: -NOTCH_SIZE / 2,
  },
  perforation: {
    height: 0,
    zIndex: 1,
  },
  perforationLine: {
    left: spacing.md,
    position: 'absolute',
    right: spacing.md,
    top: -1,
  },
  secondary: {
    flexDirection: 'row',
  },
  secondaryAction: {
    flex: 1,
  },
  stub: {
    borderRadius: 0,
    borderBottomLeftRadius: TICKET_CORNER_RADIUS,
    borderBottomRightRadius: TICKET_CORNER_RADIUS,
    minHeight: 58,
  },
  /** Without an action, the stub is still something to read. */
  stubInformation: {
    color: colors.textPrimary,
  },
}));
