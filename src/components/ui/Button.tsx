// src/components/ui/Button.tsx
import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { useTheme } from '../../themes/useTheme';
import { spacing, radius, typography } from '../../tokens';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  fullWidth = false,
  icon,
  style,
}: ButtonProps) {
  const { colors, fonts } = useTheme();

  const containerStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    opacity: disabled ? 0.45 : 1,
    alignSelf: fullWidth ? 'stretch' : 'flex-start',
    gap: spacing.sm,
    ...sizeMap[size],
    ...getVariantStyle(variant, colors),
    ...style,
  };

  const labelStyle: TextStyle = {
    fontFamily: fonts.heading,
    fontSize: labelSizeMap[size],
    fontWeight: typography.weight.semibold,
    letterSpacing: 0.5,
    color: getTextColor(variant, colors),
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.7}
      style={containerStyle}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getTextColor(variant, colors)} />
      ) : (
        <>
          {icon}
          <Text style={labelStyle}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const sizeMap: Record<ButtonSize, ViewStyle> = {
  sm: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  md: { paddingHorizontal: spacing.base, paddingVertical: spacing.md },
  lg: { paddingHorizontal: spacing.lg, paddingVertical: spacing.base },
};

const labelSizeMap: Record<ButtonSize, number> = {
  sm: typography.size.caption,
  md: typography.size.body,
  lg: typography.size.bodyLg,
};

type ThemeColors = ReturnType<typeof useTheme>['colors'];

function getVariantStyle(variant: ButtonVariant, colors: ThemeColors): ViewStyle {
  switch (variant) {
    case 'primary':
      return { backgroundColor: colors.accent };
    case 'secondary':
      return {
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        borderColor: colors.accent,
      };
    case 'ghost':
      return { backgroundColor: 'transparent' };
    case 'danger':
      return { backgroundColor: colors.danger };
  }
}

function getTextColor(variant: ButtonVariant, colors: ThemeColors): string {
  switch (variant) {
    case 'primary':
      return colors.textInverse;
    case 'secondary':
      return colors.accentLight;
    case 'ghost':
      return colors.textSecondary;
    case 'danger':
      return '#FFFFFF';
  }
}
