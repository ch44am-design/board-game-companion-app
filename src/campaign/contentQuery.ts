/**
 * src/campaign/contentQuery.ts
 *
 * Pure query functions over NormalizedCampaignSchema + CampaignRuntimeState.
 * No side effects. All take (schema, state) as arguments.
 */

import { evaluateAll } from './conditionEvaluator';
import type {
  NormalizedCampaignSchema,
  CampaignRuntimeState,
  RawQuestDef,
  RawThreadDef,
} from './types';

// ---------------------------------------------------------------------------
// Quest queries
// ---------------------------------------------------------------------------

export interface ActiveQuestEntry {
  id: string;
  def: RawQuestDef;
  progress: number;
  completed: boolean;
}

export function getActiveQuests(
  schema: NormalizedCampaignSchema,
  state: CampaignRuntimeState,
): ActiveQuestEntry[] {
  return Object.entries(state.runtime.quests)
    .filter(([, rq]) => rq.active && !rq.completed)
    .map(([id, rq]) => ({
      id,
      def: (schema.quests[id] ?? { id, name: id }) as RawQuestDef,
      progress:  rq.progress,
      completed: rq.completed,
    }));
}

// ---------------------------------------------------------------------------
// Thread queries
// ---------------------------------------------------------------------------

export interface ActiveThreadEntry {
  id: string;
  def: RawThreadDef;
  completed: boolean;
}

export function getActiveThreads(
  schema: NormalizedCampaignSchema,
  state: CampaignRuntimeState,
): ActiveThreadEntry[] {
  return Object.entries(state.runtime.threads)
    .filter(([, rt]) => rt.unlocked)
    .map(([id, rt]) => ({
      id,
      def: (schema.threads[id] ?? { id, name: id }) as RawThreadDef,
      completed: rt.completed,
    }));
}

// ---------------------------------------------------------------------------
// Clue queries
// ---------------------------------------------------------------------------

export function getKnownClues(state: CampaignRuntimeState): string[] {
  return [...state.runtime.party.knownClues];
}

// ---------------------------------------------------------------------------
// Faction heat
// ---------------------------------------------------------------------------

export function getFactionHeat(state: CampaignRuntimeState): Record<string, number> {
  return { ...state.runtime.party.reputation };
}

// ---------------------------------------------------------------------------
// Encounter queries
// ---------------------------------------------------------------------------

export interface AvailableEncounterEntry {
  id: string;
  name: string;
  locationId: string;
}

export function getAvailableEncounters(
  schema: NormalizedCampaignSchema,
  state: CampaignRuntimeState,
  locationId: string,
): AvailableEncounterEntry[] {
  return Object.values(schema.encounters)
    .filter(enc => enc.locationId === locationId)
    .filter(enc => {
      const conditions = (enc as { availableConditions?: string[] }).availableConditions ?? [];
      if (conditions.length === 0) return true;
      return evaluateAll(conditions, state, schema, { locationId });
    })
    .map(enc => ({
      id:         enc.id,
      name:       (enc as { name?: string }).name ?? enc.id,
      locationId: enc.locationId,
    }));
}

// ---------------------------------------------------------------------------
// NPC / entity queries
// ---------------------------------------------------------------------------

export interface LocationNPCEntry {
  id: string;
  name: string;
  alive: boolean;
  statuses: string[];
  location: string | null;
}

export function getLocationNPCs(
  schema: NormalizedCampaignSchema,
  state: CampaignRuntimeState,
  locationId: string,
): LocationNPCEntry[] {
  const results: LocationNPCEntry[] = [];

  for (const [id, entityDef] of Object.entries(schema.entities)) {
    const runtimeEntity = state.runtime.entities[id];
    const schemaLocation = (entityDef as { location?: string }).location ?? null;

    // Determine current location: runtime override → schema default
    const currentLocation = runtimeEntity?.location ?? schemaLocation;
    if (currentLocation !== locationId) continue;

    // Determine alive state: runtime override → schema default (assume alive unless marked deceased)
    const runtimeAlive = runtimeEntity?.alive;
    const alive = runtimeAlive !== undefined
      ? runtimeAlive
      : (entityDef as { type?: string }).type !== 'deceased';

    if (!alive) continue;

    results.push({
      id,
      name:     (entityDef as { name?: string }).name ?? id,
      alive,
      statuses: runtimeEntity?.statuses ?? [],
      location: currentLocation,
    });
  }

  return results;
}
