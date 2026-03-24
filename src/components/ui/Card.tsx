// src/components/ui/Card.tsx
import React from 'react';
import { View, ViewStyle, TouchableOpacity } from 'react-native';
import { useTheme } from '../../themes/useTheme';
import { radius, elevation, spacing } from '../../tokens';

type CardProps = {
  children: React.ReactNode;
  onPress?: () => void;
  elevated?: boolean;
  style?: ViewStyle;
  padded?: boolean;
};

export function Card({ children, onPress, elevated = false, style, padded = true }: CardProps) {
  const { colors } = useTheme();

  const baseStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...(padded ? { padding: spacing.base } : {}),
    ...(elevated ? elevation.mid : elevation.low),
    ...style,
  };

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.82} style={baseStyle}>
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={baseStyle}>{children}</View>;
}
