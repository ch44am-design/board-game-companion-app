// src/components/ui/ListItem.tsx
import React from 'react';
import { View, Text, TouchableOpacity, ViewStyle, StyleSheet } from 'react-native';
import { useTheme } from '../../themes/useTheme';
import { spacing, typography } from '../../tokens';

type ListItemProps = {
  title: string;
  subtitle?: string;
  meta?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
  accent?: boolean;
};

export function ListItem({ title, subtitle, meta, left, right, onPress, style, accent }: ListItemProps) {
  const { colors, fonts } = useTheme();

  const content = (
    <View style={[styles.container, { borderBottomColor: colors.divider }, style]}>
      {left && <View style={styles.left}>{left}</View>}
      <View style={styles.center}>
        <Text
          style={{
            fontFamily: fonts.heading,
            fontSize: typography.size.body,
            fontWeight: typography.weight.medium,
            color: accent ? colors.textAccent : colors.textPrimary,
          }}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle && (
          <Text
            style={{
              fontFamily: fonts.body,
              fontSize: typography.size.bodySm,
              color: colors.textSecondary,
              marginTop: 2,
            }}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        )}
        {meta && (
          <Text
            style={{
              fontFamily: fonts.body,
              fontSize: typography.size.caption,
              color: colors.textMuted,
              marginTop: 4,
            }}
          >
            {meta}
          </Text>
        )}
      </View>
      {right && <View style={styles.right}>{right}</View>}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  left: { marginRight: spacing.md },
  center: { flex: 1 },
  right: { marginLeft: spacing.md },
});
