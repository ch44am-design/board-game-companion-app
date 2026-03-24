/**
 * src/campaign/types.ts
 *
 * Three type families:
 *   1. Raw authored JSON  — mirrors the campaign JSON file exactly
 *   2. Normalized schema  — internal engine-facing keyed maps
 *   3. Runtime state      — mutable state that changes during play
 *
 * Plus: narration context, serialization, and trigger/effect primitives.
 *
 * JSON is canonical. These types are lenses over it.
 */

// ---------------------------------------------------------------------------
// Trigger / effect primitives
// ---------------------------------------------------------------------------

export type ConditionString = string;
// Grammar: "<namespace>.<path> <operator> <value>"
// Operators: == | != | >= | <= | > | <
// Examples:
//   "entity.morag.alive == false"
//   "quest.morag_murder_case.progress >= 2"
//   "clue.cavern_city_memory == true"
//   "startingState.investigationStarted == true"
//   "faction.ogres.heat >= 3"
//   "actor == elona"
//   "object == xon_mirror"
//   "evidence_count >= 2"

export type EffectKind =
  | 'set_state'       // mutate startingState.* or runtime.*
  | 'unlock_thread'   // runtime.threads[id].unlocked = true
  | 'unlock_quest'    // runtime.quests[id].active = true
  | 'add_status'      // runtime.entities[id].statuses.push(value)
  | 'set_flag'        // runtime.entities[id].flags[name] = value
  | 'unlock_campaign'; // runtime.flags['campaign_unlocked_<id>'] = true

export interface CampaignEffect {
  kind: EffectKind;
  /** Dot-path target. Required for set_state, set_flag, add_status. */
  target?: string;
  value: unknown;
}

export type EventTriggerKind =
  | 'state_change'
  | 'location_visit'
  | 'location_interaction'
  | 'investigation_progress'
  | 'compound'
  | 'player_or_npc_action'
  | 'clue_discovered'
  | 'clue_and_memory_gate';

// ---------------------------------------------------------------------------
// Raw authored JSON types (match the JSON file structure exactly)
// ---------------------------------------------------------------------------

export interface RawCampaignSchema {
  schemaVersion: string;
  moduleType: string;
  id: string;
  name: string;
  setting: RawSetting;
  rulesets: unknown;
  startingState: Record<string, unknown>;
  campaignStructure: { mode: string; acts: ActDef[] };
  narrationRules?: { style: string[]; principles: string[] };
  /** Content sections are all arrays in authored JSON */
  factions:   Array<{ id: string; [key: string]: unknown }>;
  locations:  Array<{ id: string; [key: string]: unknown }>;
  entities:   Array<{ id: string; [key: string]: unknown }>;
  items:      Array<{ id: string; [key: string]: unknown }>;
  services:   Array<{ id: string; [key: string]: unknown }>;
  clues:      RawClueDef[];
  threads:    RawThreadDef[];
  quests:     RawQuestDef[];
  encounters: Array<{ id: string; locationId: string; [key: string]: unknown }>;
  events:     RawEventDef[];
  runtimeStateTemplate: RuntimeStateTemplate;
  implementationNotes?: unknown;
  sourceSummary?: unknown;
}

export interface RawSetting {
  id: string;
  name: string;
  tone: string[];
  premise: string;
  worldFacts: Array<{ id: string; text: string }>;
  sourceRefs?: string[];
}

export interface RawEventDef {
  id: string;
  name?: string;
  type: string;
  /** Nested trigger object as authored */
  trigger: {
    kind: EventTriggerKind;
    conditions: ConditionString[];
  };
  effects: CampaignEffect[];
  repeatable?: boolean;
  narrationHooks?: string[];
}

export interface RawClueDef {
  id: string;
  type?: string;
  text: string;
  unlocks?: string[];
  [key: string]: unknown;
}

export interface RawThreadDef {
  id: string;
  name: string;
  type?: string;
  /** Authored initial state: 'active' | 'dormant_at_start' | 'latent' | 'hidden' */
  state?: string;
  stages?: string[];
  [key: string]: unknown;
}

export interface RawQuestDef {
  id: string;
  name: string;
  type?: string;
  objectives?: string[];
  failureStillProgresses?: boolean;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Shared content definitions (used in both raw and normalized)
// ---------------------------------------------------------------------------

export interface ActDef {
  id: string;
  name: string;
  summary: string;
}

// ---------------------------------------------------------------------------
// Normalized internal schema (engine-facing; arrays become keyed maps)
// ---------------------------------------------------------------------------

export interface NormalizedCampaignSchema {
  id: string;
  name: string;
  schemaVersion: string;
  setting: RawSetting;
  narrationRules: { style: string[]; principles: string[] } | null;
  startingState: Record<string, unknown>;
  campaignStructure: { mode: string; acts: ActDef[] };
  /** All content sections normalized to Record<id, def> */
  factions:   Record<string, { id: string; [key: string]: unknown }>;
  locations:  Record<string, { id: string; [key: string]: unknown }>;
  entities:   Record<string, { id: string; [key: string]: unknown }>;
  items:      Record<string, { id: string; [key: string]: unknown }>;
  services:   Record<string, { id: string; [key: string]: unknown }>;
  clues:      Record<string, RawClueDef>;
  threads:    Record<string, RawThreadDef>;
  quests:     Record<string, RawQuestDef>;
  encounters: Record<string, { id: string; locationId: string; [key: string]: unknown }>;
  /** Events with flattened trigger (triggerKind + conditions lifted to top level) */
  events: NormalizedEventDef[];
  /** Clue index by type — used for evidence_count condition resolution */
  cluesByType: Record<string, RawClueDef[]>;
  runtimeStateTemplate: RuntimeStateTemplate;
}

/** Event with flattened trigger — what the engine evaluates */
export interface NormalizedEventDef {
  id: string;
  name: string;
  type: string;
  /** Lifted from trigger.kind */
  triggerKind: EventTriggerKind;
  /** Lifted from trigger.conditions */
  conditions: ConditionString[];
  effects: CampaignEffect[];
  repeatable: boolean;
  narrationHooks: string[];
}

// ---------------------------------------------------------------------------
// Runtime state types (mutable, persisted between sessions)
// ---------------------------------------------------------------------------

export interface RuntimeStateTemplate {
  party: RuntimeParty;
  entities: Record<string, RuntimeEntityState>;
  locations: Record<string, RuntimeLocationState>;
  quests: Record<string, RuntimeQuestState>;
  threads: Record<string, RuntimeThreadState>;
  flags: Record<string, boolean>;
  /** Structured record of every event that has fired this session */
  eventHistory: RuntimeEventRecord[];
}

export interface RuntimeParty {
  members: string[];
  gold: number;
  /** Faction heat / reputation. Keyed by faction id. */
  reputation: Record<string, number>;
  knownClues: string[];
  activeStatuses: string[];
  activeInjuries: string[];
}

export interface RuntimeEntityState {
  alive?: boolean;
  location?: string | null;
  flags?: Record<string, boolean>;
  statuses?: string[];
}

export interface RuntimeQuestState {
  active: boolean;
  progress: number;
  completed: boolean;
}

export interface RuntimeThreadState {
  unlocked: boolean;
  completed: boolean;
}

export interface RuntimeLocationState {
  visited?: boolean;
  discovered?: boolean;
}

/** Structured event record — replaces plain string eventHistory */
export interface RuntimeEventRecord {
  eventId: string;
  eventName: string;
  triggerKind: EventTriggerKind;
  locationId?: string;
  clueId?: string;
  actorId?: string;
  objectId?: string;
  timestamp?: string;
}

// ---------------------------------------------------------------------------
// Live mutable campaign state (this is what gets persisted)
// ---------------------------------------------------------------------------

export interface CampaignRuntimeState {
  campaignId: string;
  /** Mutable clone of JSON startingState — updated by set_state effects */
  startingState: Record<string, unknown>;
  /** Deep clone of runtimeStateTemplate, then mutated during play */
  runtime: RuntimeStateTemplate;
  currentLocationId: string | null;
  /** Prevents non-repeatable events from firing more than once */
  firedEventIds: Set<string>;
}

// ---------------------------------------------------------------------------
// Narration context (curated projection for AI system prompt)
// ---------------------------------------------------------------------------

export interface NarrationContext {
  campaignId: string;
  campaignName: string;
  /** Compact structured setting — not the full raw object */
  setting: { id: string; name: string; tone: string[]; premise: string };
  currentLocation: { id: string; name: string } | null;
  activeQuests: Array<{ id: string; name: string; progress: number }>;
  activeThreads: Array<{ id: string; name: string }>;
  knownClues: string[];
  presentNPCs: Array<{ id: string; name: string; alive: boolean; statuses: string[] }>;
  factionHeat: Record<string, number>;
  startingStateSnapshot: Record<string, unknown>;
  campaignFlags: Record<string, boolean>;
  availableEncounters: Array<{ id: string; name: string }>;
  recentEvents: RuntimeEventRecord[];
}

// ---------------------------------------------------------------------------
// Serialized state for Supabase persistence
// ---------------------------------------------------------------------------

export interface SerializedCampaignState {
  campaignId: string;
  startingState: Record<string, unknown>;
  runtime: RuntimeStateTemplate;
  currentLocationId: string | null;
  /** Set<string> serialized as string[] for JSON safety */
  firedEventIds: string[];
}

// ---------------------------------------------------------------------------
// Fired event result
// ---------------------------------------------------------------------------

export interface FiredEvent {
  eventId: string;
  eventName: string;
  effects: CampaignEffect[];
  narrationHooks: string[];
}
