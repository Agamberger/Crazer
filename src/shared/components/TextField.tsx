import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef, useState } from 'react';
import { StyleProp, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { iconSizes, makeStyles, radii, spacing, typography, useTheme } from '@/shared/theme';
import { TextFieldFooter } from './TextFieldFooter';
import { TextFieldTrailingIcon } from './TextFieldTrailingIcon';
import { IconName } from './types';

/** `default` : champ encadré ; `title` : grand titre éditable, simplement souligné. */
export type TextFieldVariant = 'default' | 'title';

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
      accessibilityLabel,
      testID,
      ...props
    },
    ref,
  ) => {
    const styles = useStyles();
    const { colors } = useTheme();

    const [isFocused, setIsFocused] = useState(false);
    const [isSecureVisible, setIsSecureVisible] = useState(false);

    const isTitle = variant === 'title';
    const borderColor = error ? colors.error : isFocused ? colors.primary : colors.border;

    return (
      <View style={[styles.container, containerStyle]}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <View
          style={[
            styles.inputWrapper,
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
              color={colors.textMuted}
              style={styles.leftIcon}
            />
          ) : null}
          <TextInput
            ref={ref}
            style={[
              styles.input,
              isTitle && styles.inputTitle,
              multiline && [styles.inputMultiline, { minHeight }],
              style,
            ]}
            multiline={multiline}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primaryText}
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

const useStyles = makeStyles(({ colors }) => ({
  container: {
    marginBottom: spacing.md,
  },
  disabled: {
    opacity: 0.5,
  },
  input: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: typography.fontSizes.md + 1,
    ...typography.weight.semibold,
    // On web an <input> has an intrinsic width: without minWidth 0 it overflows its container.
    minWidth: 0,
    minHeight: 52,
    paddingVertical: spacing.sm + 2,
  },
  inputTitle: {
    fontSize: typography.fontSizes.xxl,
    ...typography.heading,
    minHeight: 0,
    paddingVertical: spacing.xs,
  },
  inputMultiline: {
    textAlignVertical: 'top',
  },
  inputWrapper: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
  },
  inputWrapperTitle: {
    backgroundColor: colors.transparent,
    borderBottomWidth: 1.5,
    borderRadius: 0,
    borderWidth: 0,
    paddingHorizontal: spacing.xs,
  },
  inputWrapperMultiline: {
    alignItems: 'flex-start',
  },
  label: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm - 1,
    ...typography.weight.medium,
    marginBottom: spacing.xs + 2,
  },
  leftIcon: {
    marginRight: spacing.sm,
  },
}));
