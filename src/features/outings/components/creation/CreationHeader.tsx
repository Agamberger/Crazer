import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { AppText, IconButton } from '@/shared/components';
import { useReducedMotion } from '@/shared/hooks';
import { makeStyles, radii, readableTint, spacing, typography, useTheme } from '@/shared/theme';
import { Illustration } from '../../utils/illustrationUtils';

const DRAWING_SIZE = 84;
const DRAWING_DURATION_MS = 420;

export interface CreationHeaderProps {
  title: string;
  /** Small line next to the button. */
  context: string;
  /** Large drawing that reacts to the last choice; `color` is `null` while nothing is chosen. */
  drawing?: { icon: Illustration['icon']; color: string | null };
  isFirst: boolean;
  /** Back on the previous step, or close on the first one. */
  onBack: () => void;
  onClose: () => void;
  /** Neither back nor close while something is being saved. */
  disabled?: boolean;
}

const Drawing: React.FC<NonNullable<CreationHeaderProps['drawing']>> = ({ icon, color }) => {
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
        { transform: [{ translateY: between(22, 0) }, { scale: between(0.5, 1) }, { rotate }] },
      ]}
      aria-hidden
      pointerEvents="none"
      testID="creation-drawing"
    >
      <Ionicons
        name={icon}
        size={DRAWING_SIZE}
        color={color ? readableTint(color, colors.background) : colors.border}
      />
    </Animated.View>
  );
};

/** Top of a creation step: way back, small line of context, big title and its drawing. */
export const CreationHeader: React.FC<CreationHeaderProps> = ({
  title,
  context,
  drawing,
  isFirst,
  onBack,
  onClose,
  disabled = false,
}) => {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      {drawing ? <Drawing key={`${drawing.icon}-${drawing.color}`} {...drawing} /> : null}
      <View style={styles.top}>
        <IconButton
          icon={isFirst ? 'close' : 'arrow-back'}
          accessibilityLabel={isFirst ? 'Fermer' : 'Étape précédente'}
          disabled={disabled}
          onPress={isFirst ? onClose : onBack}
          style={styles.button}
          testID="btn-wizard-back"
        />
        <AppText weight="bold" color="secondary" style={styles.context}>
          {context}
        </AppText>
      </View>
      <AppText variant="h1" style={styles.title} testID="creation-title">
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
  drawing: {
    position: 'absolute',
    right: spacing.lg,
    top: spacing.md,
  },
  title: {
    fontSize: typography.fontSizes.display,
    lineHeight: 38,
    marginTop: spacing.sm,
  },
  top: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
  },
}));
