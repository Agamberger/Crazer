import React, { useEffect } from 'react';
import { Animated, BackHandler, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, IconButton } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { useSheetRiseAnimation } from '../hooks/useSheetRiseAnimation';

export interface PlaceSheetFrameProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  testID?: string;
}

/**
 * Full-height panel of a place sheet, drawn over the map inside the map screen (so the tab bar
 * stays visible below it). It rises from the bottom, with a « Fiche du lieu » title bar whose ⌄
 * button — or the Android back button — goes back to the map.
 */
export const PlaceSheetFrame: React.FC<PlaceSheetFrameProps> = ({
  visible,
  onClose,
  children,
  testID,
}) => {
  const styles = useStyles();

  const insets = useSafeAreaInsets();
  const { isMounted, translateY } = useSheetRiseAnimation(visible);

  useEffect(() => {
    if (!visible) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [visible, onClose]);

  if (!isMounted) return null;

  return (
    <Animated.View
      style={[styles.panel, { paddingTop: insets.top, transform: [{ translateY }] }]}
      accessibilityViewIsModal
      testID={testID}
    >
      <View style={styles.header}>
        <IconButton
          icon="chevron-down"
          size="sm"
          variant="ghost"
          onPress={onClose}
          accessibilityLabel="Revenir à la carte"
          testID={testID ? `${testID}-close` : undefined}
        />
        <AppText variant="h3" weight="bold" style={styles.title} accessibilityRole="header">
          Fiche du lieu
        </AppText>
        <View style={styles.headerSpacer} />
      </View>
      <View style={styles.body}>{children}</View>
    </Animated.View>
  );
};

const HEADER_BUTTON_SIZE = 32;

const useStyles = makeStyles(({ colors }) => ({
  body: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  headerSpacer: {
    width: HEADER_BUTTON_SIZE,
  },
  panel: {
    backgroundColor: colors.background,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 30,
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
}));
