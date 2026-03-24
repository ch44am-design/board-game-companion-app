import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useStore } from '../store';
import tokens from '../tokens';

export function HomeScreen() {
  const router = useRouter();
  const { activeCampaign, playerCharacter } = useStore();

  const campaignName = activeCampaign?.name ?? 'The Shattered Realm';
  const characterName = playerCharacter?.name ?? 'Adventurer';
  const characterClass = playerCharacter?.class ?? 'Wanderer';
  const characterLevel = playerCharacter?.level ?? 1;

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text style={styles.appTitle}>Board Game Companion</Text>
        <View style={styles.divider} />
        <Text style={styles.campaignName}>{campaignName}</Text>
        <Text style={styles.flavorText}>
          Dark magic stirs beneath forgotten ruins. Ancient powers awaken.{'\n'}
          Your choices will shape what survives.
        </Text>
      </View>

      <View style={styles.characterBlock}>
        <Text style={styles.characterLabel}>YOUR CHARACTER</Text>
        <Text style={styles.characterName}>{characterName}</Text>
        <Text style={styles.characterSub}>
          {characterClass} · Level {characterLevel}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.ctaButton}
        onPress={() => router.push('/gameplay')}
        activeOpacity={0.8}
      >
        <Text style={styles.ctaText}>Begin Your Journey</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0B07',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.xl,
    gap: tokens.spacing.xl,
  },
  headerBlock: {
    alignItems: 'center',
    gap: tokens.spacing.sm,
  },
  appTitle: {
    color: '#C8902A',
    fontSize: tokens.typography.sizes.h1,
    fontWeight: String(tokens.typography.weights.bold) as '700',
    textAlign: 'center',
    letterSpacing: 1,
  },
  divider: {
    width: 48,
    height: 1,
    backgroundColor: '#C8902A44',
    marginVertical: tokens.spacing.xs,
  },
  campaignName: {
    color: '#F2E4C4',
    fontSize: tokens.typography.sizes.h3,
    fontWeight: String(tokens.typography.weights.semibold) as '600',
    textAlign: 'center',
  },
  flavorText: {
    color: '#8B7355',
    fontSize: tokens.typography.sizes.body,
    textAlign: 'center',
    lineHeight: tokens.typography.sizes.body * 1.6,
    marginTop: tokens.spacing.xs,
  },
  characterBlock: {
    alignItems: 'center',
    gap: tokens.spacing.xs,
    paddingVertical: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.lg,
    borderWidth: 1,
    borderColor: '#C8902A33',
    borderRadius: tokens.borderRadius.md,
    width: '100%',
  },
  characterLabel: {
    color: '#C8902A',
    fontSize: tokens.typography.sizes.caption,
    fontWeight: String(tokens.typography.weights.semibold) as '600',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  characterName: {
    color: '#F2E4C4',
    fontSize: tokens.typography.sizes.h2,
    fontWeight: String(tokens.typography.weights.bold) as '700',
  },
  characterSub: {
    color: '#8B7355',
    fontSize: tokens.typography.sizes.bodySm,
  },
  ctaButton: {
    backgroundColor: '#C8902A',
    paddingVertical: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.xxl,
    borderRadius: tokens.borderRadius.md,
    width: '100%',
    alignItems: 'center',
  },
  ctaText: {
    color: '#0F0B07',
    fontSize: tokens.typography.sizes.bodyLg,
    fontWeight: String(tokens.typography.weights.bold) as '700',
    letterSpacing: 0.5,
  },
});
