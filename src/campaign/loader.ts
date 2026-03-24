/**
 * src/campaign/loader.ts
 *
 * Loads and initializes a CampaignRuntime from raw campaign JSON.
 *
 * Flow:
 *   1. Validate required top-level fields
 *   2. Normalize raw schema (arrays → keyed maps, flatten event triggers)
 *   3. Build initial runtime state (seed all entities, quests, threads, locations)
 *   4. Clone startingState into mutable campaign state
 *   5. Return new CampaignRuntime
 */

import { normalizeCampaignSchema, defaultRuntimeTemplate } from './normalize';
import { CampaignRuntime } from './runtime';
import type {
  RawCampaignSchema,
  NormalizedCampaignSchema,
  RuntimeStateTemplate,
  CampaignRuntimeState,
  RawThreadDef,
} from './types';

// ---------------------------------------------------------------------------
// Error type
// ---------------------------------------------------------------------------

export class CampaignLoadError extends Error {
  constructor(message: string, public readonly field?: string) {
    super(message);
    this.name = 'CampaignLoadError';
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Validate, normalize, and initialize a CampaignRuntime from raw JSON.
 * Throws CampaignLoadError on invalid schema.
 */
export function initializeCampaign(json: unknown): CampaignRuntime {
  const raw = validateRawCampaignSchema(json);
  const schema = normalizeCampaignSchema(raw);
  const runtime = buildInitialRuntimeState(schema);

  const runtimeState: CampaignRuntimeState = {
    campaignId:        schema.id,
    startingState:     structuredClone(schema.startingState),
    runtime,
    currentLocationId: null,
    firedEventIds:     new Set<string>(),
  };

  return new CampaignRuntime(schema, runtimeState);
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export function validateRawCampaignSchema(json: unknown): RawCampaignSchema {
  if (!json || typeof json !== 'object') {
    throw new CampaignLoadError('Campaign JSON must be a non-null object');
  }

  const j = json as Record<string, unknown>;

  if (typeof j.schemaVersion !== 'string') {
    throw new CampaignLoadError('Missing or invalid schemaVersion', 'schemaVersion');
  }
  if (typeof j.id !== 'string' || !j.id) {
    throw new CampaignLoadError('Missing or invalid campaign id', 'id');
  }
  if (typeof j.name !== 'string' || !j.name) {
    throw new CampaignLoadError('Missing or invalid campaign name', 'name');
  }
  if (!j.startingState || typeof j.startingState !== 'object') {
    throw new CampaignLoadError('Missing startingState', 'startingState');
  }
  if (!j.runtimeStateTemplate || typeof j.runtimeStateTemplate !== 'object') {
    throw new CampaignLoadError('Missing runtimeStateTemplate', 'runtimeStateTemplate');
  }
  if (!Array.isArray(j.events)) {
    throw new CampaignLoadError('events must be an array', 'events');
  }

  return j as unknown as RawCampaignSchema;
}

// ---------------------------------------------------------------------------
// Runtime state initialization
// ---------------------------------------------------------------------------

/**
 * Deep-clone runtimeStateTemplate and seed all entities, quests, threads,
 * and locations from the normalized schema — even if the template maps are empty.
 */
export function buildInitialRuntimeState(
  schema: NormalizedCampaignSchema,
): RuntimeStateTemplate {
  // Deep clone the authored template (base values like party.gold, party.reputation, etc.)
  const template = structuredClone(
    schema.runtimeStateTemplate ?? defaultRuntimeTemplate(),
  ) as RuntimeStateTemplate;

  // Ensure arrays/objects exist even if template was authored as empty
  template.entities     ??= {};
  template.locations    ??= {};
  template.quests       ??= {};
  template.threads      ??= {};
  template.flags        ??= {};
  template.eventHistory ??= [];

  // Ensure party shape
  template.party ??= defaultRuntimeTemplate().party;
  template.party.members       ??= [];
  template.party.reputation    ??= {};
  template.party.knownClues    ??= [];
  template.party.activeStatuses ??= [];
  template.party.activeInjuries ??= [];

  // Seed faction heat from schema factions if not already in reputation
  for (const factionId of Object.keys(schema.factions)) {
    template.party.reputation[factionId] ??= 0;
  }

  // Seed every entity (default: alive, no statuses, no flags)
  for (const [id, entityDef] of Object.entries(schema.entities)) {
    template.entities[id] ??= {
      alive:    (entityDef as { type?: string }).type !== 'deceased',
      location: (entityDef as { startingLocation?: string }).startingLocation ?? null,
      flags:    {},
      statuses: [],
    };
  }

  // Seed every quest as inactive
  for (const id of Object.keys(schema.quests)) {
    template.quests[id] ??= { active: false, progress: 0, completed: false };
  }

  // Seed every thread — unlocked if authored state is 'active'
  for (const [id, threadDef] of Object.entries(schema.threads)) {
    const authored = threadDef as RawThreadDef;
    template.threads[id] ??= {
      unlocked:  authored.state === 'active',
      completed: false,
    };
  }

  // Seed every location as unvisited/undiscovered
  for (const id of Object.keys(schema.locations)) {
    template.locations[id] ??= { visited: false, discovered: false };
  }

  return template;
}
