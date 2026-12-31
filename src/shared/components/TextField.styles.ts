import {
  ILLUSTRATION_COLORS,
  makeStyles,
  radii,
  spacing,
  typography,
  withAlpha,
} from '@/shared/theme';

export const useTextFieldStyles = makeStyles(({ colors }) => ({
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
  inputOnPrimary: {
    color: colors.onPrimary,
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
  inputWrapperOnPrimary: {
    backgroundColor: withAlpha(ILLUSTRATION_COLORS.paper, 0.4),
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
