import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef, useState } from 'react';
import { StyleProp, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { iconSizes, useTheme, withAlpha } from '@/shared/theme';
import { useTextFieldStyles } from './TextField.styles';
import { TextFieldFooter } from './TextFieldFooter';
import { TextFieldTrailingIcon } from './TextFieldTrailingIcon';
import { IconName } from './types';

/** `default` : champ encadré ; `title` : grand titre éditable, simplement souligné. */
export type TextFieldVariant = 'default' | 'title';

/** `onPrimary` : posé sur un fond de la couleur principale (ticket). */
export type TextFieldTone = 'default' | 'onPrimary';

export interface TextFieldProps extends TextInputProps {
  label?: string;
  /** Message d'erreur : bordure rouge + texte sous le champ. */
  error?: string | null;
  /** Texte d'aide affiché sous le champ (masqué si `error`). */
  helperText?: string;
  leftIcon?: IconName;
  rightIcon?: IconName;
  onPressRightIcon?: () => void;
  /** Ajoute un bouton œil pour afficher / masquer le mot de passe. */
  isPassword?: boolean;
  /** Affiche un compteur `n/maxLength` (requiert `maxLength`). */
  showCounter?: boolean;
  /** Hauteur minimale en mode `multiline` (zone de texte). Par défaut : 96. */
  minHeight?: number;
  variant?: TextFieldVariant;
  tone?: TextFieldTone;
  containerStyle?: StyleProp<ViewStyle>;
}

export const TextField = forwardRef<React.ComponentRef<typeof TextInput>, TextFieldProps>(
  (
    {
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      onPressRightIcon,
      isPassword = false,
      showCounter = false,
      containerStyle,
      style,
      editable = true,
      value,
      maxLength,
      onFocus,
      onBlur,
      secureTextEntry,
      multiline = false,
      minHeight = 96,
      variant = 'default',
      tone = 'default',
      accessibilityLabel,
      testID,
      ...props
    },
    ref,
  ) => {
    const styles = useTextFieldStyles();
    const { colors } = useTheme();

    const [isFocused, setIsFocused] = useState(false);
    const [isSecureVisible, setIsSecureVisible] = useState(false);

    const isTitle = variant === 'title';
    const isOnPrimary = tone === 'onPrimary';
    const restColor = isOnPrimary ? withAlpha(colors.onPrimary, 0.35) : colors.border;
    const focusColor = isOnPrimary ? colors.onPrimary : colors.primary;
    const borderColor = error ? colors.error : isFocused ? focusColor : restColor;
    const mutedColor = isOnPrimary ? withAlpha(colors.onPrimary, 0.8) : colors.textMuted;

    return (
      <View style={[styles.container, containerStyle]}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <View
          style={[
            styles.inputWrapper,
            isOnPrimary && styles.inputWrapperOnPrimary,
            isTitle && styles.inputWrapperTitle,
            { borderColor },
            multiline && styles.inputWrapperMultiline,
            !editable && styles.disabled,
          ]}
          testID={testID ? `${testID}-wrapper` : undefined}
        >
          {leftIcon ? (
            <Ionicons
              name={leftIcon}
              size={iconSizes.md}
              color={mutedColor}
              style={styles.leftIcon}
            />
          ) : null}
          <TextInput
            ref={ref}
            style={[
              styles.input,
              isTitle && styles.inputTitle,
              isOnPrimary && styles.inputOnPrimary,
              multiline && [styles.inputMultiline, { minHeight }],
              style,
            ]}
            multiline={multiline}
            placeholderTextColor={mutedColor}
            selectionColor={isOnPrimary ? colors.onPrimary : colors.primaryText}
            editable={editable}
            value={value}
            maxLength={maxLength}
            secureTextEntry={isPassword ? !isSecureVisible : secureTextEntry}
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityState={{ disabled: !editable }}
            testID={testID}
            onFocus={(event) => {
              setIsFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
            {...props}
          />
          <TextFieldTrailingIcon
            icon={rightIcon}
            color={mutedColor}
            onPress={onPressRightIcon}
            isPassword={isPassword}
            isSecureVisible={isSecureVisible}
            onToggleSecure={() => setIsSecureVisible((visible) => !visible)}
            testID={testID}
          />
        </View>
        <TextFieldFooter
          error={error}
          helperText={helperText}
          showCounter={showCounter}
          maxLength={maxLength}
          length={value?.length ?? 0}
        />
      </View>
    );
  },
);

TextField.displayName = 'TextField';
