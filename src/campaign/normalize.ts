/**
 * src/campaign/normalize.ts
 *
 * Translates raw authored campaign JSON into the internal NormalizedCampaignSchema.
 * Runs once at load time. The normalized schema is immutable during play.
 *
 * Responsibilities:
 * - Convert all content section arrays → Record<id, def> keyed maps
 * - Flatten event trigger objects (trigger.kind, trigger.conditions) to top-level fields
 * - Index clues by type for evidence_count condition resolution
 * - Preserve all authored values; invent nothing
 */

import type {
  RawCampaignSchema,
  RawEventDef,
  RawThreadDef,
  NormalizedCampaignSchema,
  NormalizedEventDef,
  RuntimeStateTemplate,
  RawClueDef,
} from './types';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function normalizeCampaignSchema(raw: RawCampaignSchema): NormalizedCampaignSchema {
  return {
    id:                raw.id,
    name:              raw.name,
    schemaVersion:     raw.schemaVersion,
    setting:           raw.setting,
    narrationRules:    raw.narrationRules ?? null,
    startingState:     raw.startingState,
    campaignStructure: raw.campaignStructure,
    factions:          arrayToMap(raw.factions   ?? []),
    locations:         arrayToMap(raw.locations  ?? []),
    entities:          arrayToMap(raw.entities   ?? []),
    items:             arrayToMap(raw.items      ?? []),
    services:          arrayToMap(raw.services   ?? []),
    clues:             arrayToMap(raw.clues      ?? []) as Record<string, RawClueDef>,
    threads:           arrayToMap(raw.threads    ?? []) as Record<string, RawThreadDef>,
    quests:            arrayToMap(raw.quests     ?? []),
    encounters:        arrayToMap(raw.encounters ?? []),
    events:            normalizeEvents(raw.events ?? []),
    cluesByType:       groupBy(raw.clues ?? [], c => c.type ?? 'unknown'),
    runtimeStateTemplate: raw.runtimeStateTemplate,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert an array of { id, ... } objects into a Record keyed by id */
export function arrayToMap<T extends { id: string }>(arr: T[]): Record<string, T> {
  return Object.fromEntries(arr.map(item => [item.id, item]));
}

/** Flatten raw event trigger objects into top-level NormalizedEventDef fields */
export function normalizeEvents(rawEvents: RawEventDef[]): NormalizedEventDef[] {
  return rawEvents.map(e => ({
    id:             e.id,
    name:           e.name ?? e.id,
    type:           e.type,
    triggerKind:    e.trigger.kind,
    conditions:     e.trigger.conditions ?? [],
    effects:        e.effects           ?? [],
    repeatable:     e.repeatable        ?? false,
    narrationHooks: e.narrationHooks    ?? [],
  }));
}

/** Group an array into buckets by a key function */
export function groupBy<T>(arr: T[], keyFn: (item: T) => string): Record<string, T[]> {
  return arr.reduce<Record<string, T[]>>((acc, item) => {
    const key = keyFn(item);
    (acc[key] ??= []).push(item);
    return acc;
  }, {});
}

/** Build a default empty RuntimeStateTemplate */
export function defaultRuntimeTemplate(): RuntimeStateTemplate {
  return {
    party: {
      members: [],
      gold: 0,
      reputation: {},
      knownClues: [],
      activeStatuses: [],
      activeInjuries: [],
    },
    entities:     {},
    locations:    {},
    quests:       {},
    threads:      {},
    flags:        {},
    eventHistory: [],
  };
}
