import React from 'react';
import { KeyboardAvoidingView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

export interface KeyboardAvoiderProps {
  children: React.ReactNode;
  /** Layout of the content, its margins included. */
  style?: StyleProp<ViewStyle>;
}

/**
 * Fills its parent and keeps its content above the keyboard. Android needs it as much as iOS: the
 * app is drawn edge to edge, so the window is not resized. The style goes to an inner view, because
 * `KeyboardAvoidingView` replaces the bottom padding of its own.
 */
export const KeyboardAvoider: React.FC<KeyboardAvoiderProps> = ({ children, style }) => (
  <KeyboardAvoidingView style={styles.fill} behavior="padding" testID="keyboard-avoider">
    <View style={[styles.fill, style]} testID="keyboard-avoider-content">
      {children}
    </View>
  </KeyboardAvoidingView>
);

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
