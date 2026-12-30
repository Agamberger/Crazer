import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { AppText, IconButton, IconName } from '@/shared/components';
import { useReducedMotion } from '@/shared/hooks';
import {
  makeStyles,
  MIN_TOUCH_TARGET,
  radii,
  readableTint,
  spacing,
  typography,
  useTheme,
} from '@/shared/theme';
import { Illustration } from '../../utils/illustrationUtils';

const DRAWING_SIZE = 84;
/** Fits between the first line and the content. */
const LOWERED_DRAWING_SIZE = 58;
const DRAWING_DURATION_MS = 420;

export interface TicketHeaderProps {
  title: string;
  /** Small line next to the button. */
  context: string;
  /** Large drawing next to the title; `color` is `null` while there is nothing to celebrate. */
  drawing?: { icon: Illustration['icon']; color: string | null };
  back: { icon: IconName; label: string; onPress: () => void; testID: string };
  disabled?: boolean;
  titleTestID?: string;
  contextTestID?: string;
  /** Button at the end of the first line. */
  action?: React.ReactNode;
}

type DrawingProps = NonNullable<TicketHeaderProps['drawing']> & { isLowered: boolean };

const Drawing: React.FC<DrawingProps> = ({ icon, color, isLowered }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const isReduced = useReducedMotion();
  const progress = useRef(new Animated.Value(isReduced ? 1 : 0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: isReduced ? 0 : DRAWING_DURATION_MS,
      easing: Easing.out(Easing.back(1.8)),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [progress, isReduced]);

  const between = (from: number, to: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['12deg', '-8deg'] });

  return (
    <Animated.View
      style={[
        styles.drawing,
        isLowered && styles.drawingLowered,
        { transform: [{ translateY: between(22, 0) }, { scale: between(0.5, 1) }, { rotate }] },
      ]}
      aria-hidden
      pointerEvents="none"
      testID="ticket-drawing"
    >
      <Ionicons
        name={icon}
        size={isLowered ? LOWERED_DRAWING_SIZE : DRAWING_SIZE}
        color={color ? readableTint(color, colors.background) : colors.border}
      />
    </Animated.View>
  );
};

/** Top of a screen that holds a ticket: way back, small line of context, title and its drawing. */
export const TicketHeader: React.FC<TicketHeaderProps> = ({
  title,
  context,
  drawing,
  back,
  disabled = false,
  titleTestID,
  contextTestID,
  action,
}) => {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      {drawing ? (
        <Drawing
          key={`${drawing.icon}-${drawing.color}`}
          {...drawing}
          isLowered={action !== undefined}
        />
      ) : null}
      <View style={styles.top}>
        <IconButton
          icon={back.icon}
          accessibilityLabel={back.label}
          disabled={disabled}
          onPress={back.onPress}
          style={styles.button}
          testID={back.testID}
        />
        <AppText
          weight="bold"
          color="secondary"
          numberOfLines={action ? 1 : undefined}
          style={[styles.context, action !== undefined && styles.contextGrown]}
          testID={contextTestID}
        >
          {context}
        </AppText>
        {action}
      </View>
      <AppText
        variant="h1"
        style={[styles.title, drawing && action !== undefined && styles.titleBesideDrawing]}
        testID={titleTestID}
      >
        {title}
      </AppText>
    </View>
  );
};

const useStyles = makeStyles(() => ({
  button: {
    borderRadius: radii.full,
  },
  container: {
    paddingBottom: spacing.sm + spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  context: {
    flexShrink: 1,
  },
  contextGrown: {
    flexGrow: 1,
  },
  drawing: {
    position: 'absolute',
    right: spacing.lg,
    top: spacing.md,
  },
  /** Under the button of the first line. */
  drawingLowered: {
    top: spacing.md + MIN_TOUCH_TARGET,
  },
  title: {
    fontSize: typography.fontSizes.display,
    lineHeight: 38,
    marginTop: spacing.sm,
  },
  titleBesideDrawing: {
    marginRight: LOWERED_DRAWING_SIZE + spacing.md,
  },
  top: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
  },
}));
