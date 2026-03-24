// src/components/layout/ScreenHeader.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../themes/useTheme';
import { spacing, typography } from '../../tokens';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
};

export function ScreenHeader({ title, subtitle, left, right }: ScreenHeaderProps) {
  const { colors, fonts } = useTheme();

  return (
    <View style={[styles.header, { borderBottomColor: colors.divider }]}>
      <View style={styles.left}>{left}</View>
      <View style={styles.center}>
        <Text
          style={{
            fontFamily: fonts.display,
            fontSize: typography.size.h2,
            fontWeight: typography.weight.bold,
            color: colors.textPrimary,
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
        {subtitle && (
          <Text
            style={{
              fontFamily: fonts.body,
              fontSize: typography.size.caption,
              color: colors.textMuted,
              textAlign: 'center',
              letterSpacing: 1.5,
              textTransform: 'uppercase',
              marginTop: 2,
            }}
          >
            {subtitle}
          </Text>
        )}
      </View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  left: { width: 44, alignItems: 'flex-start' },
  center: { flex: 1, alignItems: 'center' },
  right: { width: 44, alignItems: 'flex-end' },
});
