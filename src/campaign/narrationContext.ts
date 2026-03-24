/**
 * src/campaign/narrationContext.ts
 *
 * Builds a NarrationContext — a curated, compact projection of runtime state
 * for inclusion in AI system prompts via AIContentRequest.campaignContext.
 *
 * Rules:
 * - No raw JSON dump. Only human-readable, AI-useful data.
 * - Present NPCs only for the current location.
 * - Recent events capped at the last 5 records.
 * - Setting is structured and compact (id, name, tone, premise).
 */

import { getActiveQuests, getActiveThreads, getLocationNPCs, getAvailableEncounters, getFactionHeat, getKnownClues } from './contentQuery';
import type { NarrationContext, RuntimeEventRecord } from './types';

// Avoid circular import — CampaignRuntime is imported via interface shape
interface CampaignRuntimeLike {
  getState(): {
    campaignId: string;
    currentLocationId: string | null;
    runtime: { eventHistory: RuntimeEventRecord[]; flags: Record<string, boolean> };
    startingState: Record<string, unknown>;
  };
  getSchema(): {
    id: string;
    name: string;
    setting: { id: string; name: string; tone: string[]; premise: string };
    locations: Record<string, { id: string; [key: string]: unknown }>;
    entities: Record<string, { id: string; [key: string]: unknown }>;
    quests: Record<string, { id: string; name: string; [key: string]: unknown }>;
    threads: Record<string, { id: string; name: string; [key: string]: unknown }>;
    encounters: Record<string, { id: string; locationId: string; [key: string]: unknown }>;
    clues: Record<string, { id: string; type?: string; [key: string]: unknown }>;
    cluesByType: Record<string, unknown[]>;
    narrationRules: unknown;
    runtimeStateTemplate: unknown;
    schemaVersion: string;
    factions: Record<string, unknown>;
    items: Record<string, unknown>;
    services: Record<string, unknown>;
    events: unknown[];
    startingState: Record<string, unknown>;
    campaignStructure: { mode: string; acts: unknown[] };
  };
  getActiveQuests(): ReturnType<typeof getActiveQuests>;
  getActiveThreads(): ReturnType<typeof getActiveThreads>;
  getKnownClues(): string[];
  getFactionHeat(): Record<string, number>;
  getAvailableEncounters(locationId: string): ReturnType<typeof getAvailableEncounters>;
  getLocationNPCs(locationId: string): ReturnType<typeof getLocationNPCs>;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function getNarrationContext(runtime: CampaignRuntimeLike): NarrationContext {
  const state  = runtime.getState();
  const schema = runtime.getSchema();

  const locationId  = state.currentLocationId;
  const locationDef = locationId ? schema.locations[locationId] ?? null : null;

  const activeQuests = runtime.getActiveQuests().map(q => ({
    id:       q.id,
    name:     q.def.name,
    progress: q.progress,
  }));

  const activeThreads = runtime.getActiveThreads().map(t => ({
    id:   t.id,
    name: t.def.name,
  }));

  const presentNPCs = locationId
    ? runtime.getLocationNPCs(locationId).map(e => ({
        id:       e.id,
        name:     e.name,
        alive:    e.alive,
        statuses: e.statuses,
      }))
    : [];

  const availableEncounters = locationId
    ? runtime.getAvailableEncounters(locationId).map(e => ({
        id:   e.id,
        name: e.name,
      }))
    : [];

  const recentEvents = state.runtime.eventHistory.slice(-5);

  return {
    campaignId:   schema.id,
    campaignName: schema.name,
    setting: {
      id:      schema.setting.id,
      name:    schema.setting.name,
      tone:    schema.setting.tone,
      premise: schema.setting.premise,
    },
    currentLocation: locationDef
      ? {
          id:   (locationDef as { id: string; name?: string }).id,
          name: (locationDef as { id: string; name?: string }).name ?? locationId!,
        }
      : null,
    activeQuests,
    activeThreads,
    knownClues:          runtime.getKnownClues(),
    presentNPCs,
    factionHeat:         runtime.getFactionHeat(),
    startingStateSnapshot: { ...state.startingState },
    campaignFlags:         { ...state.runtime.flags },
    availableEncounters,
    recentEvents,
  };
}
