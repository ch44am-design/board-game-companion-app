/**
 * src/campaign/runtime.ts
 *
 * CampaignRuntime — the central object for the campaign engine.
 *
 * Holds:
 *   - NormalizedCampaignSchema (immutable, from loader)
 *   - CampaignRuntimeState     (mutable, changes during play)
 *
 * Responsibilities:
 *   - Expose all runtime APIs (applyAction, moveToLocation, discoverClue, etc.)
 *   - Delegate trigger evaluation and effect application to engine modules
 *   - Delegate queries to contentQuery.ts
 *   - Delegate narration context to narrationContext.ts
 *   - Delegate serialization to persistence.ts
 *
 * GameOrchestrator holds an optional reference to CampaignRuntime.
 * If no campaign is loaded, the orchestrator behaves identically to today.
 */

import { evaluateTriggers } from './triggerEngine';
import type { TriggerContext } from './triggerEngine';
import { applyEffect } from './effectApplicator';
import {
  getActiveQuests,
  getActiveThreads,
  getKnownClues,
  getFactionHeat,
  getAvailableEncounters,
  getLocationNPCs,
} from './contentQuery';
import type {
  ActiveQuestEntry,
  ActiveThreadEntry,
  AvailableEncounterEntry,
  LocationNPCEntry,
} from './contentQuery';
import { getNarrationContext } from './narrationContext';
import { exportState, importState } from './persistence';
import type {
  NormalizedCampaignSchema,
  CampaignRuntimeState,
  FiredEvent,
  NarrationContext,
  SerializedCampaignState,
  RuntimeEventRecord,
} from './types';

// ---------------------------------------------------------------------------
// CampaignRuntime
// ---------------------------------------------------------------------------

export class CampaignRuntime {
  private readonly schema: NormalizedCampaignSchema;
  private state: CampaignRuntimeState;

  constructor(schema: NormalizedCampaignSchema, state: CampaignRuntimeState) {
    this.schema = schema;
    this.state  = state;
  }

  // ── Accessors ─────────────────────────────────────────────────────────────

  getState(): Readonly<CampaignRuntimeState> {
    return this.state;
  }

  getSchema(): Readonly<NormalizedCampaignSchema> {
    return this.schema;
  }

  // ── Runtime APIs ──────────────────────────────────────────────────────────

  /**
   * Called by GameOrchestrator after computeGameLogic on each player action.
   *
   * Two-pass trigger evaluation:
   *   Pass 1 — player_or_npc_action: fires events triggered by the action itself
   *   Pass 2 — state_change: fires events triggered by the state changes from Pass 1
   *
   * This ensures state-change triggers (e.g. "entity.morag.alive == false") see
   * the state AFTER action effects have landed.
   *
   * Returns all fired events for external logging.
   */
  applyAction(actionText: string, resolvedIntent: string): FiredEvent[] {
    const allFired: FiredEvent[] = [];

    // Pass 1: player_or_npc_action
    const actionCtx: TriggerContext = {
      triggerKind:   'player_or_npc_action',
      actionIntent:  resolvedIntent,
    };
    const pass1 = evaluateTriggers(this.schema, this.state, actionCtx);
    for (const event of pass1) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, actionCtx);
    }
    allFired.push(...pass1);

    // Pass 2: state_change (may fire after Pass 1 mutations)
    const stateCtx: TriggerContext = { triggerKind: 'state_change' };
    const pass2 = evaluateTriggers(this.schema, this.state, stateCtx);
    for (const event of pass2) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, stateCtx);
    }
    allFired.push(...pass2);

    return allFired;
  }

  /**
   * Move to a location. Updates currentLocationId and fires location_visit triggers.
   */
  moveToLocation(locationId: string): FiredEvent[] {
    this.state.currentLocationId = locationId;

    // Mark location as visited
    this.state.runtime.locations[locationId] ??= { visited: false, discovered: false };
    this.state.runtime.locations[locationId].visited    = true;
    this.state.runtime.locations[locationId].discovered = true;

    const ctx: TriggerContext = { triggerKind: 'location_visit', locationId };
    const fired = evaluateTriggers(this.schema, this.state, ctx);
    for (const event of fired) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, ctx);
    }

    // Also run state_change pass after location effects
    const stateCtx: TriggerContext = { triggerKind: 'state_change' };
    const statePass = evaluateTriggers(this.schema, this.state, stateCtx);
    for (const event of statePass) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, stateCtx);
    }

    return [...fired, ...statePass];
  }

  /**
   * Directly activate a quest (bypasses trigger conditions).
   * For use by external systems or forced quest starts.
   */
  startQuest(questId: string): void {
    this.state.runtime.quests[questId] ??= { active: false, progress: 0, completed: false };
    this.state.runtime.quests[questId].active = true;
  }

  /**
   * Discover a clue. Adds to knownClues if not already known.
   * Fires clue_discovered triggers (and follow-on state_change pass).
   */
  discoverClue(clueId: string): FiredEvent[] {
    // Idempotent: don't re-discover or re-fire
    if (this.state.runtime.party.knownClues.includes(clueId)) return [];

    this.state.runtime.party.knownClues.push(clueId);

    const ctx: TriggerContext = { triggerKind: 'clue_discovered', clueId };
    const fired = evaluateTriggers(this.schema, this.state, ctx);
    for (const event of fired) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, ctx);
    }

    // State-change pass
    const stateCtx: TriggerContext = { triggerKind: 'state_change' };
    const statePass = evaluateTriggers(this.schema, this.state, stateCtx);
    for (const event of statePass) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, stateCtx);
    }

    return [...fired, ...statePass];
  }

  /**
   * Advance a quest's progress counter.
   * Fires investigation_progress triggers.
   */
  advanceQuestProgress(questId: string, amount = 1): FiredEvent[] {
    this.state.runtime.quests[questId] ??= { active: true, progress: 0, completed: false };
    this.state.runtime.quests[questId].progress += amount;

    const ctx: TriggerContext = { triggerKind: 'investigation_progress' };
    const fired = evaluateTriggers(this.schema, this.state, ctx);
    for (const event of fired) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, ctx);
    }

    // State-change pass
    const stateCtx: TriggerContext = { triggerKind: 'state_change' };
    const statePass = evaluateTriggers(this.schema, this.state, stateCtx);
    for (const event of statePass) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, stateCtx);
    }

    return [...fired, ...statePass];
  }

  /**
   * Fire a location_interaction trigger (e.g. interacting with a specific object
   * at a specific location, like the mirror in Cruella's rooms).
   */
  interactWithObject(locationId: string, objectId: string): FiredEvent[] {
    const ctx: TriggerContext = {
      triggerKind: 'location_interaction',
      locationId,
      objectId,
    };
    const fired = evaluateTriggers(this.schema, this.state, ctx);
    for (const event of fired) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, ctx);
    }

    const stateCtx: TriggerContext = { triggerKind: 'state_change' };
    const statePass = evaluateTriggers(this.schema, this.state, stateCtx);
    for (const event of statePass) {
      event.effects.forEach(eff => applyEffect(eff, this.state));
      this.recordFiredEvent(event, stateCtx);
    }

    return [...fired, ...statePass];
  }

  // ── Content query delegates ────────────────────────────────────────────────

  getActiveQuests(): ActiveQuestEntry[] {
    return getActiveQuests(this.schema, this.state);
  }

  getActiveThreads(): ActiveThreadEntry[] {
    return getActiveThreads(this.schema, this.state);
  }

  getKnownClues(): string[] {
    return getKnownClues(this.state);
  }

  getFactionHeat(): Record<string, number> {
    return getFactionHeat(this.state);
  }

  getAvailableEncounters(locationId: string): AvailableEncounterEntry[] {
    return getAvailableEncounters(this.schema, this.state, locationId);
  }

  getLocationNPCs(locationId: string): LocationNPCEntry[] {
    return getLocationNPCs(this.schema, this.state, locationId);
  }

  // ── Narration context ──────────────────────────────────────────────────────

  getNarrationContext(): NarrationContext {
    return getNarrationContext(this);
  }

  // ── Persistence ────────────────────────────────────────────────────────────

  exportState(): SerializedCampaignState {
    return exportState(this.state);
  }

  importState(saved: SerializedCampaignState): void {
    const restored = importState(saved);
    this.state = restored;
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private recordFiredEvent(event: FiredEvent, ctx: TriggerContext): void {
    // Mark as fired so non-repeatable events don't re-fire
    this.state.firedEventIds.add(event.eventId);

    // Push structured record to eventHistory
    const record: RuntimeEventRecord = {
      eventId:    event.eventId,
      eventName:  event.eventName,
      triggerKind: ctx.triggerKind,
      locationId: ctx.locationId,
      clueId:     ctx.clueId,
      actorId:    ctx.actorId,
      objectId:   ctx.objectId,
      timestamp:  new Date().toISOString(),
    };
    this.state.runtime.eventHistory.push(record);
  }
}
