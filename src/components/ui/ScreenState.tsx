/**
 * src/components/ui/ScreenState.tsx
 *
 * Shared loading / empty / error state blocks.
 * Used by CampaignsScreen, JournalScreen, CharacterScreen.
 *
 * Usage:
 *   <ScreenState.Loading label="Loading campaigns…" />
 *   <ScreenState.Empty icon="📜" title="No entries yet" subtitle="Play a session to fill your journal." />
 *   <ScreenState.Error message={dataError} onRetry={handleRetry} />
 */

import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from '../../themes/useTheme';
import tokens from '../../tokens';

interface LoadingProps {
  label?: string;
}

function Loading({ label }: LoadingProps) {
  const theme = useTheme();
  return (
    <View style={styles.centeredFill}>
      <ActivityIndicator size="large" color={theme.colors.accent} />
      {label ? (
        <Text style={[styles.loadingLabel, { color: theme.colors.textSecondary }]}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

interface EmptyProps {
  icon: string;
  title: string;
  subtitle?: string;
  action?: { label: string; onPress: () => void };
}

function Empty({ icon, title, subtitle, action }: EmptyProps) {
  const theme = useTheme();
  return (
    <View style={styles.centeredFill}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.emptySubtitle, { color: theme.colors.textSecondary }]}>
          {subtitle}
        </Text>
      ) : null}
      {action ? (
        <TouchableOpacity
          style={[styles.emptyAction, { borderColor: theme.colors.accent }]}
          onPress={action.onPress}
          activeOpacity={0.7}
        >
          <Text style={[styles.emptyActionLabel, { color: theme.colors.accent }]}>
            {action.label}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

interface ErrorProps {
  message: string;
  onRetry?: () => void;
}

function ErrorState({ message, onRetry }: ErrorProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.errorBanner,
        { backgroundColor: theme.colors.error + '18', borderColor: theme.colors.error + '44' },
      ]}
    >
      <Text style={[styles.errorMessage, { color: theme.colors.error }]}>{message}</Text>
      {onRetry ? (
        <TouchableOpacity onPress={onRetry} activeOpacity={0.7} style={styles.retryButton}>
          <Text style={[styles.retryLabel, { color: theme.colors.error }]}>Try again</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export const ScreenState = { Loading, Empty, Error: ErrorState };

const styles = StyleSheet.create({
  centeredFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.xl,
    gap: tokens.spacing.sm,
  },
  loadingLabel: {
    fontSize: tokens.typography.sizes.body,
    marginTop: tokens.spacing.sm,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: tokens.spacing.sm,
  },
  emptyTitle: {
    fontSize: tokens.typography.sizes.h3,
    fontWeight: String(tokens.typography.weights.semibold) as '600',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: tokens.typography.sizes.body,
    textAlign: 'center',
    lineHeight: tokens.typography.sizes.body * 1.55,
    marginTop: tokens.spacing.xs,
  },
  emptyAction: {
    marginTop: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.sm,
    borderWidth: 1,
    borderRadius: tokens.borderRadius.md,
  },
  emptyActionLabel: {
    fontSize: tokens.typography.sizes.body,
    fontWeight: String(tokens.typography.weights.medium) as '500',
  },
  errorBanner: {
    marginHorizontal: tokens.spacing.base,
    marginTop: tokens.spacing.sm,
    marginBottom: tokens.spacing.xs,
    padding: tokens.spacing.base,
    borderRadius: tokens.borderRadius.md,
    borderWidth: 1,
    gap: tokens.spacing.sm,
  },
  errorMessage: {
    fontSize: tokens.typography.sizes.bodySm,
    lineHeight: tokens.typography.sizes.bodySm * 1.5,
  },
  retryButton: {
    alignSelf: 'flex-start',
  },
  retryLabel: {
    fontSize: tokens.typography.sizes.bodySm,
    fontWeight: String(tokens.typography.weights.semibold) as '600',
    textDecorationLine: 'underline',
  },
});
