/**
 * tests/campaign/triggerEngine.test.ts
 *
 * Tests for the trigger engine.
 * Builds minimal stub schemas and states.
 */

import { evaluateTriggers } from '../../src/campaign/triggerEngine';
import type {
  NormalizedCampaignSchema,
  NormalizedEventDef,
  CampaignRuntimeState,
} from '../../src/campaign/types';

// ── Stub helpers ──────────────────────────────────────────────────────────────

function makeEvent(overrides: Partial<NormalizedEventDef> = {}): NormalizedEventDef {
  return {
    id: 'event_1',
    name: 'Test Event',
    type: 'state_change',
    triggerKind: 'state_change',
    conditions: [],
    effects: [],
    repeatable: false,
    narrationHooks: [],
    ...overrides,
  };
}

function makeSchema(events: NormalizedEventDef[]): NormalizedCampaignSchema {
  return {
    id: 'test',
    name: 'Test',
    schemaVersion: '1',
    setting: { id: 's', name: 'S', tone: [], premise: '', worldFacts: [] },
    narrationRules: null,
    startingState: {},
    campaignStructure: { mode: 'linear', acts: [] },
    factions: {},
    locations: {},
    entities: {},
    items: {},
    services: {},
    clues: {},
    threads: {},
    quests: {},
    encounters: {},
    events,
    cluesByType: {},
    runtimeStateTemplate: {
      party: { members: [], gold: 0, reputation: {}, knownClues: [], activeStatuses: [], activeInjuries: [] },
      entities: {},
      locations: {},
      quests: {},
      threads: {},
      flags: {},
      eventHistory: [],
    },
  };
}

function makeState(overrides: Partial<CampaignRuntimeState> = {}): CampaignRuntimeState {
  return {
    campaignId: 'test',
    startingState: {},
    currentLocationId: null,
    firedEventIds: new Set(),
    runtime: {
      party: { members: [], gold: 0, reputation: {}, knownClues: [], activeStatuses: [], activeInjuries: [] },
      entities: {},
      locations: {},
      quests: {},
      threads: {},
      flags: {},
      eventHistory: [],
    },
    ...overrides,
  };
}

// ── Basic firing ──────────────────────────────────────────────────────────────

describe('evaluateTriggers', () => {
  it('fires a state_change event with no conditions on state_change context', () => {
    const schema = makeSchema([makeEvent()]);
    const result = evaluateTriggers(schema, makeState(), { triggerKind: 'state_change' });
    expect(result).toHaveLength(1);
    expect(result[0].eventId).toBe('event_1');
  });

  it('does not fire a state_change event on location_visit context', () => {
    const schema = makeSchema([makeEvent()]);
    const result = evaluateTriggers(schema, makeState(), { triggerKind: 'location_visit' });
    expect(result).toHaveLength(0);
  });

  it('fires location_visit event on location_visit context', () => {
    const schema = makeSchema([makeEvent({ id: 'loc_event', triggerKind: 'location_visit', type: 'location_visit' })]);
    const result = evaluateTriggers(schema, makeState(), { triggerKind: 'location_visit' });
    expect(result).toHaveLength(1);
    expect(result[0].eventId).toBe('loc_event');
  });

  it('fires player_or_npc_action event on correct context', () => {
    const schema = makeSchema([
      makeEvent({ id: 'action_event', triggerKind: 'player_or_npc_action' }),
    ]);
    const result = evaluateTriggers(schema, makeState(), { triggerKind: 'player_or_npc_action' });
    expect(result).toHaveLength(1);
  });
});

// ── Non-repeatable deduplication ──────────────────────────────────────────────

describe('non-repeatable events', () => {
  it('does not fire a once-only event that is already in firedEventIds', () => {
    const schema = makeSchema([makeEvent({ repeatable: false })]);
    const state = makeState();
    state.firedEventIds.add('event_1');
    const result = evaluateTriggers(schema, state, { triggerKind: 'state_change' });
    expect(result).toHaveLength(0);
  });

  it('fires a repeatable event even if already in firedEventIds', () => {
    const schema = makeSchema([makeEvent({ repeatable: true })]);
    const state = makeState();
    state.firedEventIds.add('event_1');
    const result = evaluateTriggers(schema, state, { triggerKind: 'state_change' });
    expect(result).toHaveLength(1);
  });
});

// ── Condition filtering ───────────────────────────────────────────────────────

describe('condition-based filtering', () => {
  it('does not fire when a condition fails', () => {
    const schema = makeSchema([
      makeEvent({ conditions: ['startingState.investigationStarted == true'] }),
    ]);
    const state = makeState();
    state.startingState = { investigationStarted: false };
    const result = evaluateTriggers(schema, state, { triggerKind: 'state_change' });
    expect(result).toHaveLength(0);
  });

  it('fires when all conditions pass', () => {
    const schema = makeSchema([
      makeEvent({ conditions: ['startingState.investigationStarted == true'] }),
    ]);
    const state = makeState();
    state.startingState = { investigationStarted: true };
    const result = evaluateTriggers(schema, state, { triggerKind: 'state_change' });
    expect(result).toHaveLength(1);
  });
});

// ── Multiple events ───────────────────────────────────────────────────────────

describe('multiple events', () => {
  it('returns only matching events from a mixed schema', () => {
    const schema = makeSchema([
      makeEvent({ id: 'e1', triggerKind: 'state_change' }),
      makeEvent({ id: 'e2', triggerKind: 'location_visit' }),
      makeEvent({ id: 'e3', triggerKind: 'state_change' }),
    ]);
    const result = evaluateTriggers(schema, makeState(), { triggerKind: 'state_change' });
    expect(result).toHaveLength(2);
    expect(result.map(e => e.eventId)).toEqual(expect.arrayContaining(['e1', 'e3']));
  });
});
