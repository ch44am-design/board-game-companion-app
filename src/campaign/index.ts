/**
 * src/campaign/index.ts
 *
 * Barrel export for the campaign engine.
 *
 * External consumers (GameOrchestrator, GameplayScreen, tests) import from
 * '../campaign' — never from individual submodules directly.
 */

// ── Runtime entry point ──────────────────────────────────────────────────────
export { CampaignRuntime } from './runtime';

// ── Loader ───────────────────────────────────────────────────────────────────
export { initializeCampaign, CampaignLoadError, validateRawCampaignSchema, buildInitialRuntimeState } from './loader';

// ── Normalization ─────────────────────────────────────────────────────────────
export { normalizeCampaignSchema, arrayToMap, normalizeEvents, groupBy, defaultRuntimeTemplate } from './normalize';

// ── Condition evaluator ───────────────────────────────────────────────────────
export { evaluateCondition, evaluateAll } from './conditionEvaluator';

// ── Effect applicator ─────────────────────────────────────────────────────────
export { applyEffect } from './effectApplicator';

// ── Trigger engine ────────────────────────────────────────────────────────────
export { evaluateTriggers } from './triggerEngine';
export type { TriggerContext } from './triggerEngine';

// ── Content queries ───────────────────────────────────────────────────────────
export {
  getActiveQuests,
  getActiveThreads,
  getKnownClues,
  getFactionHeat,
  getAvailableEncounters,
  getLocationNPCs,
} from './contentQuery';
export type {
  ActiveQuestEntry,
  ActiveThreadEntry,
  AvailableEncounterEntry,
  LocationNPCEntry,
} from './contentQuery';

// ── Narration context ─────────────────────────────────────────────────────────
export { getNarrationContext } from './narrationContext';

// ── Persistence ───────────────────────────────────────────────────────────────
export { exportState, importState } from './persistence';

// ── Types ─────────────────────────────────────────────────────────────────────
export type {
  // Raw authored JSON
  RawCampaignSchema,
  RawEventDef,
  RawClueDef,
  RawThreadDef,
  RawQuestDef,
  RawSetting,
  // Normalized internal schema
  NormalizedCampaignSchema,
  NormalizedEventDef,
  // Primitives
  ConditionString,
  CampaignEffect,
  EffectKind,
  EventTriggerKind,
  // Runtime state
  CampaignRuntimeState,
  RuntimeStateTemplate,
  RuntimeParty,
  RuntimeEntityState,
  RuntimeQuestState,
  RuntimeThreadState,
  RuntimeLocationState,
  RuntimeEventRecord,
  // Narration
  NarrationContext,
  // Persistence
  SerializedCampaignState,
  // Events
  FiredEvent,
} from './types';
