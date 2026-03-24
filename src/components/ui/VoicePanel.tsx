/**
 * src/components/ui/VoicePanel.tsx
 *
 * Voice interaction panel — sits fixed at the bottom of the Gameplay screen.
 * Driven entirely by props from GameplayScreen.
 *
 * VoicePhase:
 *   idle         → default, both buttons active
 *   recording    → mic active, red pulse, Stop shown
 *   transcribing → awaiting STT result, all disabled
 *   speaking     → TTS playing, interrupt available
 */

import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from '../../themes/useTheme';
import tokens from '../../tokens';

export type VoicePhase = 'idle' | 'recording' | 'transcribing' | 'speaking';

export interface VoicePanelProps {
  voicePhase: VoicePhase;
  onRecordStart: () => void;
  onRecordStop: () => void;
  onPlayNarration: () => void;
  onStopNarration: () => void;
  disabled?: boolean;
}

const PHASE_LABELS: Record<VoicePhase, string> = {
  idle: '',
  recording: 'Recording…',
  transcribing: 'Transcribing…',
  speaking: 'Narrating…',
};

export function VoicePanel({
  voicePhase,
  onRecordStart,
  onRecordStop,
  onPlayNarration,
  onStopNarration,
  disabled = false,
}: VoicePanelProps) {
  const theme = useTheme();
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (voicePhase === 'recording') {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.35, duration: 550, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
        ]),
      );
      animation.start();
      return () => animation.stop();
    }
    pulse.setValue(1);
  }, [voicePhase, pulse]);

  const isRecording = voicePhase === 'recording';
  const isTranscribing = voicePhase === 'transcribing';
  const isSpeaking = voicePhase === 'speaking';
  const isBusy = isTranscribing || disabled;

  const statusLabel = PHASE_LABELS[voicePhase];
  const showStatus = statusLabel !== '';

  const micIcon = isRecording ? '⏹' : '🎙';
  const micLabel = isRecording ? 'Stop' : 'Speak';
  const micDisabled = isBusy || isSpeaking;
  const micBg = isRecording ? theme.colors.error + '22' : theme.colors.accent + '18';
  const micBorder = isRecording ? theme.colors.error : theme.colors.accent;
  const micLabelColor = isRecording ? theme.colors.error : theme.colors.accent;

  const playIcon = isSpeaking ? '⏹' : '▶';
  const playLabel = isSpeaking ? 'Stop' : 'Listen';
  const playDisabled = isBusy || isRecording;

  const handleMicPress = () => {
    if (micDisabled) return;
    if (isRecording) {
      onRecordStop();
    } else {
      onRecordStart();
    }
  };

  const handlePlayPress = () => {
    if (playDisabled) return;
    if (isSpeaking) {
      onStopNarration();
    } else {
      onPlayNarration();
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
        },
      ]}
    >
      {showStatus && (
        <View style={styles.statusRow}>
          <Animated.View
            style={[
              styles.statusDot,
              {
                backgroundColor: isSpeaking
                  ? theme.colors.accent
                  : isTranscribing
                  ? theme.colors.textSecondary
                  : theme.colors.error,
                transform: isRecording ? [{ scale: pulse }] : [],
              },
            ]}
          />
          <Text
            style={[
              styles.statusLabel,
              {
                color: isSpeaking
                  ? theme.colors.accent
                  : isTranscribing
                  ? theme.colors.textSecondary
                  : theme.colors.error,
              },
            ]}
          >
            {statusLabel}
          </Text>
        </View>
      )}

      <View style={styles.controls}>
        <TouchableOpacity
          style={[
            styles.controlButton,
            {
              backgroundColor: micBg,
              borderColor: micBorder,
              opacity: micDisabled ? 0.38 : 1,
            },
          ]}
          onPress={handleMicPress}
          disabled={micDisabled}
          activeOpacity={0.7}
        >
          <Text style={styles.controlIcon}>{micIcon}</Text>
          <Text style={[styles.controlLabel, { color: micLabelColor }]}>{micLabel}</Text>
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

        <TouchableOpacity
          style={[
            styles.controlButton,
            {
              backgroundColor: isSpeaking ? theme.colors.accent + '22' : theme.colors.surface,
              borderColor: theme.colors.accent,
              opacity: playDisabled ? 0.38 : 1,
            },
          ]}
          onPress={handlePlayPress}
          disabled={playDisabled}
          activeOpacity={0.7}
        >
          <Text style={styles.controlIcon}>{playIcon}</Text>
          <Text style={[styles.controlLabel, { color: theme.colors.accent }]}>
            {playLabel}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: tokens.spacing.base,
    paddingTop: tokens.spacing.sm,
    paddingBottom: tokens.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.xs,
    marginBottom: tokens.spacing.sm,
    minHeight: 18,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusLabel: {
    fontSize: tokens.typography.sizes.caption,
    fontWeight: String(tokens.typography.weights.semibold) as '600',
    letterSpacing: 0.5,
  },
  controls: { flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm },
  controlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.xs,
    paddingVertical: tokens.spacing.sm,
    borderRadius: tokens.borderRadius.md,
    borderWidth: 1,
  },
  controlIcon: { fontSize: 18 },
  controlLabel: {
    fontSize: tokens.typography.sizes.body,
    fontWeight: String(tokens.typography.weights.medium) as '500',
  },
  divider: { width: StyleSheet.hairlineWidth, height: 32 },
});

export default VoicePanel;
