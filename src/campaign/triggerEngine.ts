/**
 * src/campaign/triggerEngine.ts
 *
 * Evaluates which events should fire given the current runtime state
 * and trigger context.
 *
 * Pure (no side effects): returns FiredEvent[] without mutating state.
 * The caller (CampaignRuntime) applies effects and records fired IDs.
 */

import { evaluateAll } from './conditionEvaluator';
import type {
  NormalizedCampaignSchema,
  NormalizedEventDef,
  CampaignRuntimeState,
  EventTriggerKind,
  FiredEvent,
} from './types';

// ---------------------------------------------------------------------------
// Trigger context
// ---------------------------------------------------------------------------

export interface TriggerContext {
  triggerKind: EventTriggerKind;
  locationId?:   string;   // for location_visit / location_interaction
  clueId?:       string;   // for clue_discovered / clue_and_memory_gate
  actorId?:      string;   // for "actor == <id>" conditions
  objectId?:     string;   // for "object == <id>" conditions
  actionIntent?: string;   // resolved intent from orchestration layer
  targetId?:     string;   // for future richer interactions
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Evaluate all events in the schema against current state and context.
 * Returns a list of events whose trigger kind matches and whose conditions pass.
 * Skips events already in firedEventIds (unless repeatable).
 */
export function evaluateTriggers(
  schema: NormalizedCampaignSchema,
  state: CampaignRuntimeState,
  ctx: TriggerContext,
): FiredEvent[] {
  const fired: FiredEvent[] = [];

  for (const event of schema.events) {
    // Skip non-repeatable events that have already fired
    if (!event.repeatable && state.firedEventIds.has(event.id)) continue;

    // Check trigger kind match
    if (!triggerKindMatches(event.triggerKind, ctx.triggerKind)) continue;

    // Build condition context from trigger context
    const conditionCtx = {
      actorId:    ctx.actorId,
      locationId: ctx.locationId,
      objectId:   ctx.objectId,
    };

    // Evaluate all conditions
    if (!evaluateAll(event.conditions, state, schema, conditionCtx)) continue;

    fired.push({
      eventId:        event.id,
      eventName:      event.name,
      effects:        event.effects,
      narrationHooks: event.narrationHooks,
    });
  }

  return fired;
}

// ---------------------------------------------------------------------------
// Trigger kind dispatch
// ---------------------------------------------------------------------------

/**
 * Determine whether an event's trigger kind should fire in the given context.
 *
 * Rules:
 *   state_change           — evaluated on 'state_change' passes
 *   compound               — evaluated on 'state_change' passes (conditions do the compound work)
 *   location_visit         — only on 'location_visit'
 *   location_interaction   — only on 'location_interaction' (distinct from visit)
 *   clue_discovered        — only on 'clue_discovered'
 *   clue_and_memory_gate   — only on 'clue_discovered' (conditions carry the memory gate check)
 *   player_or_npc_action   — only on 'player_or_npc_action'
 *   investigation_progress — only on 'investigation_progress'
 */
function triggerKindMatches(
  eventKind: EventTriggerKind,
  contextKind: EventTriggerKind,
): boolean {
  switch (eventKind) {
    case 'state_change':
      return contextKind === 'state_change';

    case 'compound':
      // Compound triggers are evaluated on state_change passes;
      // each sub-condition is checked via evaluateAll.
      return contextKind === 'state_change';

    case 'location_visit':
      return contextKind === 'location_visit';

    case 'location_interaction':
      // location_interaction is distinct from location_visit.
      // Requires specific object context (e.g. "object == xon_mirror").
      return contextKind === 'location_interaction';

    case 'clue_discovered':
      return contextKind === 'clue_discovered';

    case 'clue_and_memory_gate':
      // Both a clue discovery AND a memory-related flag condition.
      // Conditions carry both checks; we just need the right context kind.
      return contextKind === 'clue_discovered';

    case 'player_or_npc_action':
      return contextKind === 'player_or_npc_action';

    case 'investigation_progress':
      return contextKind === 'investigation_progress';

    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Re-export TriggerContext type for convenience
// ---------------------------------------------------------------------------
export type { TriggerContext as TriggerCtx };
