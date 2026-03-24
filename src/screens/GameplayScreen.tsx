/**
 * src/screens/GameplayScreen.tsx
 *
 * Core gameplay screen. Owns the complete voice pipeline:
 *   recording -> STT -> orchestrator -> TTS -> playback
 *
 * Text choices follow the same orchestrator path — voice is additive.
 * VoicePhase drives VoicePanel state independently of GameplayPhase.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { useTheme } from '../themes/useTheme';
import { useStore, StoreCampaign, StoreScene, StorePlayerCharacter, StoreNPC } from '../store';
import { ScreenHeader } from '../components/layout/ScreenHeader';
import { Card } from '../components/ui/Card';
import { VoicePanel, VoicePhase } from '../components/ui/VoicePanel';

import {
  GameOrchestrator,
  AdventureStats,
  Canon,
  SceneContext,
  PlayerCharacterSummary,
  ActiveNPC,
  WorldState,
  OrchestratorResponse,
  SessionOutcome,
  evaluateSessionOutcome,
} from '../ai/orchestration';
import { fetchWorldState, upsertWorldState } from '../lib/worldState';
import { fetchCampaignState, upsertCampaignState } from '../lib/campaignState';
import { startRecording, stopRecording, cancelRecording } from '../lib/voice/recording';
import { transcribeAudio } from '../lib/voice/stt';
import { speak, stopSpeaking } from '../lib/voice/tts';
import tokens from '../tokens';
import { initializeCampaign } from '../campaign';
import type { CampaignRuntime } from '../campaign/runtime';
import { CampaignAdapter } from '../orchestrator/campaignAdapter';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const campaignJson = require('../../assets/campaigns/breakheart-gate/campaign.json');

/** Campaign module ID in the engine JSON — used to detect when to load the module. */
const CAMPAIGN_MODULE_ID = 'breakheart_gate';

type GameplayPhase = 'loading' | 'ready' | 'awaiting_ai' | 'error';

interface NpcDialogueState {
  npcName: string;
  text: string;
}

function buildCanon(campaign: StoreCampaign | null): Canon {
  return {
    campaignId: campaign?.id ?? 'mock-campaign',
    campaignName: campaign?.name ?? 'The Unknown Journey',
    setting: (campaign?.setting as Canon['setting']) ?? 'medieval',
    toneGuidelines:
      campaign?.toneGuidelines ??
      'Dark fantasy. Atmospheric prose. Moral ambiguity encouraged.',
    worldRules: campaign?.worldRules ?? [
      'Magic is rare and feared',
      'The gods are silent but their ruins remain',
    ],
  };
}

function buildSceneContext(scene: StoreScene | null): SceneContext {
  return {
    sceneType: (scene?.sceneType as SceneContext['sceneType']) ?? 'exploration',
    locationDescription: scene?.locationDescription ?? 'A dimly lit corridor of ancient stone',
    atmosphereNote: scene?.atmosphereNote ?? 'Tense, eerie silence',
    tensionLevel: scene?.tensionLevel ?? 5,
  };
}

function buildPlayerCharacter(
  pc: StorePlayerCharacter | null,
): PlayerCharacterSummary {
  return {
    name: pc?.name ?? 'Adventurer',
    class: pc?.class ?? 'Wanderer',
    level: pc?.level ?? 1,
    health: pc?.health ?? 100,
    maxHealth: pc?.maxHealth ?? 100,
    keyTraits: pc?.traits ?? ['brave', 'curious'],
  };
}

function buildActiveNPCs(npcs: StoreNPC[]): ActiveNPC[] {
  return (npcs ?? []).map((n) => ({
    npcId: n.id,
    name: n.name,
    role: n.role,
    disposition: n.disposition ?? 'neutral',
    currentDialogueState: n.dialogueState ?? 'idle',
  }));
}

const SESSION_OUTCOME_TEXT: Record<Exclude<SessionOutcome, 'ongoing'>, string> = {
  failure:   'The darkness takes you. There is nothing left to do but begin again.',
  success:   'You have seen enough. What you carry out of here is yours to keep.',
  concluded: 'The hour has passed. Whatever remains unfinished will wait for another telling.',
};

export function GameplayScreen() {
  const theme = useTheme();
  const { activeCampaign, activeScene, playerCharacter, activeNPCs, isDataLoading, dataError } = useStore();

  const orchestratorRef = useRef<GameOrchestrator | null>(null);
  const campaignRuntimeRef = useRef<CampaignRuntime | null>(null);
  const campaignAdapterRef = useRef<CampaignAdapter>(new CampaignAdapter());
  // Debounce timer ref for campaign state persistence
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [phase, setPhase] = useState<GameplayPhase>('loading');
  const [narration, setNarration] = useState<string>('');
  const [npcDialogue, setNpcDialogue] = useState<NpcDialogueState | null>(null);
  const [playerChoices, setPlayerChoices] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const narrationRef = useRef<string>('');
  const turnCountRef = useRef(0);
  const [voicePhase, setVoicePhase] = useState<VoicePhase>('idle');
  const narrationOpacity = useRef(new Animated.Value(0)).current;

  const [history, setHistory] = useState<Array<{ turn: number; text: string }>>([]);
  const [turnCount, setTurnCount] = useState(0);
  const [freeformText, setFreeformText] = useState('');
  const [lastIntent, setLastIntent] = useState<string | null>(null);
  const [sessionOutcome, setSessionOutcome] = useState<SessionOutcome>('ongoing');

  const STATS_INITIAL: AdventureStats = { danger: 3, momentum: 5, clues: 0, resolve: 8 };
  const [stats, setStats] = useState<AdventureStats>(STATS_INITIAL);
  const clamp = (v: number) => Math.max(0, Math.min(10, v));

  useEffect(() => {
    return () => {
      cancelRecording().catch(() => null);
      stopSpeaking().catch(() => null);
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    };
  }, []);

  useEffect(() => {
    initSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function initSession() {
    setPhase('loading');
    setErrorMessage(null);

    if (isDataLoading) {
      setTimeout(initSession, 400);
      return;
    }

    try {
      const campaignId = activeCampaign?.id ?? 'mock-campaign';
      const savedWorldState: WorldState = await fetchWorldState(campaignId);

      // ── Campaign engine initialization ──────────────────────────────────
      // Load in mock mode (no Supabase) OR when the active campaign matches the module ID.
      // Critical: fully initialize and hydrate BEFORE setting on the adapter,
      // so the adapter never sees a partially initialized runtime.
      const shouldLoadCampaign =
        activeCampaign?.id === CAMPAIGN_MODULE_ID ||
        !process.env.EXPO_PUBLIC_SUPABASE_URL;

      let freshRuntime: CampaignRuntime | null = null;
      if (shouldLoadCampaign) {
        try {
          freshRuntime = initializeCampaign(campaignJson);
          const savedCampaignState = await fetchCampaignState(CAMPAIGN_MODULE_ID);
          if (savedCampaignState) {
            freshRuntime.importState(savedCampaignState);
          }
        } catch (err) {
          console.warn('[GameplayScreen] Campaign engine init failed, continuing without it:', err);
          freshRuntime = null;
        }
      }
      campaignRuntimeRef.current = freshRuntime;
      campaignAdapterRef.current.setRuntime(freshRuntime);
      // ── End campaign engine initialization ─────────────────────────────

      const canon = buildCanon(activeCampaign);
      const sceneContext = buildSceneContext(activeScene);
      const pc = buildPlayerCharacter(playerCharacter);
      const npcs = buildActiveNPCs(activeNPCs);
      const useMock = !process.env.EXPO_PUBLIC_SUPABASE_URL;

      orchestratorRef.current = new GameOrchestrator({
        canon,
        initialWorldState: savedWorldState,
        sceneContext,
        activeNPCs: npcs,
        playerCharacter: pc,
        useMock,
      });

      const openingNarration =
        activeScene?.openingNarration ??
        'You stand at the threshold of the unknown. The world holds its breath.';

      setNarration(openingNarration);
      narrationRef.current = openingNarration;

      setPlayerChoices(
        activeScene?.initialChoices ?? [
          'Look around carefully',
          'Move forward',
          'Call out into the darkness',
        ],
      );

      // Prime orchestrator with initial campaign context BEFORE first AI call
      if (campaignAdapterRef.current.isLoaded()) {
        orchestratorRef.current.setCampaignContext(
          campaignAdapterRef.current.getNarrationContext(),
        );
      }

      fadeInNarration();
      setPhase('ready');
    } catch (err) {
      console.error('[GameplayScreen] initSession failed:', err);
      setErrorMessage('Failed to load session. Please try again.');
      setPhase('error');
    }
  }

  function fadeInNarration() {
    narrationOpacity.setValue(0);
    Animated.timing(narrationOpacity, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }

  function handleRestart() {
    setHistory([]);
    setTurnCount(0);
    turnCountRef.current = 0;
    setStats(STATS_INITIAL);
    setSessionOutcome('ongoing');
    // Clear pending persist timer and campaign runtime before re-initializing
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    campaignAdapterRef.current.setRuntime(null);
    campaignRuntimeRef.current = null;
    initSession();
  }

  const handlePlayerAction = useCallback(
    async (actionText: string) => {
      if (!orchestratorRef.current || phase !== 'ready') return;
      if (sessionOutcome !== 'ongoing') return;

      // Snapshot current narration before it gets replaced — this becomes a history entry
      const prevNarration = narrationRef.current;

      setPhase('awaiting_ai');
      setNpcDialogue(null);
      setErrorMessage(null);

      try {
        const response: OrchestratorResponse =
          await orchestratorRef.current.processPlayerAction(actionText);

        const newTurnCount = orchestratorRef.current.getWorldState().turnCount;
        setHistory((prev) =>
          [...prev, { turn: newTurnCount, text: prevNarration }].slice(-5),
        );
        setTurnCount(newTurnCount);
        turnCountRef.current = newTurnCount;

        const d = response.statDeltas;
        const newStats: AdventureStats = {
          danger:   clamp(stats.danger   + (d.danger   ?? 0)),
          momentum: clamp(stats.momentum + (d.momentum ?? 0)),
          clues:    clamp(stats.clues    + (d.clues    ?? 0)),
          resolve:  clamp(stats.resolve  + (d.resolve  ?? 0)),
        };
        setStats(newStats);
        const newWorldState = orchestratorRef.current!.getWorldState();
        setSessionOutcome(evaluateSessionOutcome(newStats, newWorldState));

        const newNarration = response.narration;
        setNarration(newNarration);
        narrationRef.current = newNarration;
        fadeInNarration();

        if (response.npcDialogue) {
          setNpcDialogue({
            npcName: response.npcDialogue.npcName,
            text: response.npcDialogue.text,
          });
        }

        if (response.playerChoices?.length > 0) {
          setPlayerChoices(response.playerChoices);
        }

        if (response.lastIntent) setLastIntent(response.lastIntent);

        const campaignId = activeCampaign?.id ?? 'mock-campaign';
        upsertWorldState(campaignId, orchestratorRef.current.getWorldState()).catch((e) =>
          console.warn('[GameplayScreen] Failed to persist world state:', e),
        );

        // Campaign engine: apply action → refresh context → debounced persist
        if (campaignAdapterRef.current.isLoaded()) {
          const firedEvents = campaignAdapterRef.current.onPlayerAction(
            actionText,
            response.lastIntent ?? 'unknown',
          );
          if (firedEvents.length > 0) {
            console.log(
              '[GameplayScreen] Campaign events fired:',
              firedEvents.map((e) => e.eventId),
            );
          }

          // Refresh narration context for the NEXT AI call
          orchestratorRef.current!.setCampaignContext(
            campaignAdapterRef.current.getNarrationContext(),
          );

          // Debounced campaign state persist (≈500ms)
          if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
          persistTimerRef.current = setTimeout(() => {
            const serialized = campaignAdapterRef.current.exportState();
            if (serialized) {
              upsertCampaignState(serialized.campaignId, serialized).catch((e) =>
                console.warn('[GameplayScreen] Failed to persist campaign state:', e),
              );
            }
          }, 500);
        }

        setPhase('ready');

        speakNarration(newNarration);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'An unexpected error occurred.';
        console.error('[GameplayScreen] processPlayerAction failed:', err);
        setErrorMessage(`AI error: ${message}. Your previous choices are still available.`);
        setPhase('ready');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phase, activeCampaign?.id, stats, sessionOutcome],
  );

  const speakNarration = useCallback((text: string) => {
    stopSpeaking().then(() => {
      speak(text, {
        onStart: () => setVoicePhase('speaking'),
        onDone: () => setVoicePhase('idle'),
        onError: (err) => {
          console.warn('[GameplayScreen] TTS error:', err.message);
          setVoicePhase('idle');
        },
      }).catch((err) => {
        console.warn('[GameplayScreen] speak() threw:', err);
        setVoicePhase('idle');
      });
    });
  }, []);

  const handlePlayNarration = useCallback(() => {
    speakNarration(narrationRef.current);
  }, [speakNarration]);

  const handleStopNarration = useCallback(() => {
    stopSpeaking()
      .catch(() => null)
      .finally(() => setVoicePhase('idle'));
  }, []);

  const handleRecordStart = useCallback(async () => {
    if (phase === 'awaiting_ai' || voicePhase !== 'idle') return;

    try {
      await startRecording();
      setVoicePhase('recording');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not start recording.';
      console.error('[GameplayScreen] startRecording failed:', err);
      setErrorMessage(message);
      setVoicePhase('idle');
    }
  }, [phase, voicePhase]);

  const handleRecordStop = useCallback(async () => {
    if (voicePhase !== 'recording') return;

    setVoicePhase('transcribing');

    try {
      const result = await stopRecording();
      if (!result) {
        setVoicePhase('idle');
        return;
      }

      const sttResult = await transcribeAudio(result.uri);

      if (!sttResult.transcript.trim()) {
        setErrorMessage('No speech detected. Please try again.');
        setVoicePhase('idle');
        return;
      }

      setVoicePhase('idle');
      await handlePlayerAction(sttResult.transcript.trim());
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Transcription failed.';
      console.error('[GameplayScreen] handleRecordStop failed:', err);
      setErrorMessage(message);
      setVoicePhase('idle');
    }
  }, [voicePhase, handlePlayerAction]);

  function renderLoadingState() {
    return (
      <View style={[styles.centeredFill, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
        <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>
          Loading session…
        </Text>
      </View>
    );
  }

  function renderErrorBanner() {
    const message = errorMessage ?? dataError;
    if (!message) return null;
    return (
      <View style={[styles.errorBanner, { backgroundColor: theme.colors.error + '22' }]}>
        <Text style={[styles.errorText, { color: theme.colors.error }]}>{message}</Text>
      </View>
    );
  }

  function renderNarration() {
    return (
      <Card style={styles.narrationCard}>
        <Animated.Text
          style={[
            styles.narrationText,
            { color: theme.colors.text, opacity: narrationOpacity },
          ]}
        >
          {narration}
        </Animated.Text>
      </Card>
    );
  }

  function renderNpcDialogue() {
    if (!npcDialogue) return null;
    return (
      <Card style={{ ...styles.npcCard, borderColor: theme.colors.accent + '55' }}>
        <Text style={[styles.npcName, { color: theme.colors.accent }]}>
          {npcDialogue.npcName}
        </Text>
        <Text style={[styles.npcText, { color: theme.colors.textSecondary }]}>
          {npcDialogue.text}
        </Text>
      </Card>
    );
  }

  function renderSessionOutcome() {
    if (sessionOutcome === 'ongoing') return null;
    return (
      <View style={[styles.outcomeCard, { borderColor: theme.colors.accent + '44' }]}>
        <Text style={[styles.outcomeText, { color: theme.colors.text }]}>
          {SESSION_OUTCOME_TEXT[sessionOutcome]}
        </Text>
      </View>
    );
  }

  function renderStats() {
    const items: Array<{ key: keyof AdventureStats; label: string; icon: string }> = [
      { key: 'danger',   label: 'Danger',   icon: '⚠' },
      { key: 'momentum', label: 'Momentum', icon: '↑' },
      { key: 'clues',    label: 'Clues',    icon: '◆' },
      { key: 'resolve',  label: 'Resolve',  icon: '♥' },
    ];
    return (
      <View style={[styles.statsRow, { borderBottomColor: theme.colors.border }]}>
        {items.map(({ key, label, icon }) => (
          <View key={key} style={styles.statItem}>
            <Text style={[styles.statIcon, { color: theme.colors.accent }]}>{icon}</Text>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{stats[key]}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>{label}</Text>
          </View>
        ))}
      </View>
    );
  }

  function renderHistory() {
    if (history.length === 0) return null;
    const recent = history.slice(-3);
    return (
      <View style={styles.historyContainer}>
        <Text style={[styles.historyLabel, { color: theme.colors.textSecondary }]}>
          Earlier
        </Text>
        {recent.map((entry, i) => (
          <View key={`h-${entry.turn}-${i}`} style={styles.historyEntry}>
            <Text style={[styles.historyTurn, { color: theme.colors.accent + '99' }]}>
              T{entry.turn}
            </Text>
            <Text
              style={[styles.historyText, { color: theme.colors.textSecondary }]}
              numberOfLines={2}
            >
              {entry.text}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  function renderFreeformInput() {
    const isDisabled =
      phase === 'awaiting_ai' ||
      voicePhase === 'recording' ||
      voicePhase === 'transcribing' ||
      sessionOutcome !== 'ongoing';

    function handleSubmit() {
      const trimmed = freeformText.trim();
      if (!trimmed) return;
      setFreeformText('');
      handlePlayerAction(trimmed);
    }

    return (
      <View style={[styles.freeformRow, { borderColor: theme.colors.border }]}>
        <TextInput
          style={[styles.freeformInput, { color: theme.colors.text, borderColor: theme.colors.border }]}
          placeholder="Or type your own action…"
          placeholderTextColor={theme.colors.textSecondary}
          value={freeformText}
          onChangeText={setFreeformText}
          onSubmitEditing={handleSubmit}
          editable={!isDisabled}
          returnKeyType="send"
          blurOnSubmit
        />
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isDisabled || !freeformText.trim()}
          activeOpacity={0.7}
          style={[styles.freeformButton, { opacity: isDisabled || !freeformText.trim() ? 0.4 : 1 }]}
        >
          <Text style={{ color: theme.colors.accent, fontWeight: '600' }}>Go</Text>
        </TouchableOpacity>
      </View>
    );
  }

  function renderChoices() {
    const isDisabled =
      phase === 'awaiting_ai' ||
      voicePhase === 'recording' ||
      voicePhase === 'transcribing' ||
      sessionOutcome !== 'ongoing';

    const statusText =
      phase === 'awaiting_ai'
        ? 'The world is responding…'
        : voicePhase === 'transcribing'
        ? 'Transcribing your words…'
        : null;

    return (
      <View style={styles.choicesContainer}>
        {turnCount > 0 && (
          <Text style={[styles.turnBadge, { color: theme.colors.textSecondary }]}>
            Turn {turnCount}
          </Text>
        )}
        {lastIntent && (
          <Text style={[styles.intentDebug, { color: theme.colors.textSecondary }]}>
            Interpreted as: {lastIntent}
          </Text>
        )}
        {statusText && (
          <View style={[styles.aiLoadingRow, { borderTopColor: theme.colors.border }]}>
            <ActivityIndicator size="small" color={theme.colors.accent} />
            <Text style={[styles.aiLoadingText, { color: theme.colors.textSecondary }]}>
              {statusText}
            </Text>
          </View>
        )}

        {playerChoices.map((choice, index) => (
          <TouchableOpacity
            key={`${choice}-${index}`}
            style={[
              styles.choiceButton,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                opacity: isDisabled ? 0.45 : 1,
              },
            ]}
            onPress={() => handlePlayerAction(choice)}
            disabled={isDisabled}
            activeOpacity={0.7}
          >
            <Text style={[styles.choiceIndex, { color: theme.colors.accent }]}>
              {index + 1}.
            </Text>
            <Text style={[styles.choiceText, { color: theme.colors.text }]}>{choice}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  if (phase === 'loading') {
    return renderLoadingState();
  }

  if (phase === 'error' && !orchestratorRef.current) {
    return (
      <View style={[styles.centeredFill, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.errorText, { color: theme.colors.error }]}>
          {errorMessage ?? 'Failed to load session.'}
        </Text>
        <TouchableOpacity
          style={[styles.retryButton, { borderColor: theme.colors.accent }]}
          onPress={initSession}
        >
          <Text style={{ color: theme.colors.accent }}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isBusy = phase === 'loading' || phase === 'awaiting_ai';

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={styles.headerRow}>
        <ScreenHeader title="Gameplay" />
        <TouchableOpacity
          style={styles.restartButton}
          onPress={handleRestart}
          disabled={isBusy}
          activeOpacity={0.7}
        >
          <Text style={[styles.restartText, { color: theme.colors.accent, opacity: isBusy ? 0.35 : 1 }]}>
            ↺ Restart
          </Text>
        </TouchableOpacity>
      </View>

      {renderStats()}
      {renderErrorBanner()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderNarration()}
        {renderSessionOutcome()}
        {renderNpcDialogue()}
        {renderHistory()}
        {renderFreeformInput()}
        {renderChoices()}
        <View style={{ height: tokens.spacing.xxl * 2 }} />
      </ScrollView>

      <VoicePanel
        voicePhase={voicePhase}
        onRecordStart={handleRecordStart}
        onRecordStop={handleRecordStop}
        onPlayNarration={handlePlayNarration}
        onStopNarration={handleStopNarration}
        disabled={phase === 'awaiting_ai'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centeredFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.md,
  },
  scrollView: { flex: 1 },
  scrollContent: {
    paddingHorizontal: tokens.spacing.base,
    paddingTop: tokens.spacing.md,
  },
  loadingText: {
    fontSize: tokens.typography.sizes.body,
    marginTop: tokens.spacing.sm,
  },
  narrationCard: {
    marginBottom: tokens.spacing.md,
    padding: tokens.spacing.base,
  },
  narrationText: {
    fontSize: tokens.typography.sizes.bodyLg,
    lineHeight: tokens.typography.sizes.bodyLg * 1.65,
    fontWeight: String(tokens.typography.weights.regular) as '400',
  },
  npcCard: {
    marginBottom: tokens.spacing.md,
    padding: tokens.spacing.base,
    borderWidth: 1,
    borderRadius: tokens.borderRadius.md,
  },
  npcName: {
    fontSize: tokens.typography.sizes.bodySm,
    fontWeight: String(tokens.typography.weights.semibold) as '600',
    marginBottom: tokens.spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  npcText: {
    fontSize: tokens.typography.sizes.body,
    lineHeight: tokens.typography.sizes.body * 1.55,
    fontStyle: 'italic',
  },
  intentDebug: {
    fontSize: tokens.typography.sizes.bodySm,
    fontStyle: 'italic',
    marginBottom: tokens.spacing.xs,
  },
  outcomeCard: {
    borderWidth: 1,
    borderRadius: tokens.borderRadius.md,
    padding: tokens.spacing.base,
    marginBottom: tokens.spacing.md,
  },
  outcomeText: {
    fontSize: tokens.typography.sizes.body,
    lineHeight: tokens.typography.sizes.body * 1.6,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  freeformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.md,
  },
  freeformInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: tokens.borderRadius.md,
    paddingHorizontal: tokens.spacing.base,
    paddingVertical: tokens.spacing.sm,
    fontSize: tokens.typography.sizes.body,
  },
  freeformButton: {
    paddingHorizontal: tokens.spacing.base,
    paddingVertical: tokens.spacing.sm,
  },
  choicesContainer: { gap: tokens.spacing.sm },
  aiLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    paddingVertical: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginBottom: tokens.spacing.xs,
  },
  aiLoadingText: {
    fontSize: tokens.typography.sizes.bodySm,
    fontStyle: 'italic',
  },
  choiceButton: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: tokens.spacing.base,
    borderRadius: tokens.borderRadius.md,
    borderWidth: 1,
    gap: tokens.spacing.sm,
  },
  choiceIndex: {
    fontSize: tokens.typography.sizes.body,
    fontWeight: String(tokens.typography.weights.bold) as '700',
    minWidth: 20,
  },
  choiceText: {
    fontSize: tokens.typography.sizes.body,
    flex: 1,
    lineHeight: tokens.typography.sizes.body * 1.5,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statItem: {
    alignItems: 'center',
    gap: 2,
  },
  statIcon: {
    fontSize: tokens.typography.sizes.bodySm,
  },
  statValue: {
    fontSize: tokens.typography.sizes.body,
    fontWeight: String(tokens.typography.weights.bold) as '700',
  },
  statLabel: {
    fontSize: tokens.typography.sizes.bodySm - 1,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  restartButton: {
    paddingHorizontal: tokens.spacing.base,
    paddingVertical: tokens.spacing.sm,
  },
  restartText: {
    fontSize: tokens.typography.sizes.bodySm,
    fontWeight: String(tokens.typography.weights.semibold) as '600',
  },
  historyContainer: {
    marginBottom: tokens.spacing.md,
    gap: tokens.spacing.xs,
  },
  historyLabel: {
    fontSize: tokens.typography.sizes.bodySm - 1,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: tokens.spacing.xs,
  },
  historyEntry: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.spacing.sm,
  },
  historyTurn: {
    fontSize: tokens.typography.sizes.bodySm,
    fontWeight: String(tokens.typography.weights.semibold) as '600',
    minWidth: 28,
    marginTop: 1,
  },
  historyText: {
    fontSize: tokens.typography.sizes.bodySm,
    flex: 1,
    lineHeight: tokens.typography.sizes.bodySm * 1.5,
    opacity: 0.7,
  },
  turnBadge: {
    fontSize: tokens.typography.sizes.bodySm,
    marginBottom: tokens.spacing.xs,
  },
  errorBanner: {
    marginHorizontal: tokens.spacing.base,
    marginTop: tokens.spacing.sm,
    padding: tokens.spacing.sm,
    borderRadius: tokens.borderRadius.sm,
  },
  errorText: {
    fontSize: tokens.typography.sizes.bodySm,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.sm,
    borderWidth: 1,
    borderRadius: tokens.borderRadius.md,
  },
});

export default GameplayScreen;
