/**
 * tests/campaign/conditionEvaluator.test.ts
 *
 * Pure unit tests for the condition evaluator.
 * Builds minimal stub state and schema — no JSON loading needed.
 */

import { evaluateCondition, evaluateAll } from '../../src/campaign/conditionEvaluator';
import type {
  CampaignRuntimeState,
  NormalizedCampaignSchema,
} from '../../src/campaign/types';

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeState(overrides: Partial<CampaignRuntimeState> = {}): CampaignRuntimeState {
  return {
    campaignId: 'test',
    startingState: {
      investigationStarted: false,
      day: 1,
      factionHeat: { ogres: 2 },
    },
    currentLocationId: null,
    firedEventIds: new Set(),
    runtime: {
      party: {
        members: [],
        gold: 0,
        reputation: { ogres: 2, merchants: 0 },
        knownClues: [],
        activeStatuses: [],
        activeInjuries: [],
      },
      entities: {
        morag: { alive: true, location: null, flags: {}, statuses: [] },
      },
      locations: {},
      quests: {
        murder_case: { active: false, progress: 0, completed: false },
        bank_robbery: { active: true, progress: 3, completed: false },
      },
      threads: {
        thread_a: { unlocked: false, completed: false },
        thread_b: { unlocked: true, completed: false },
      },
      flags: { specialFlag: true },
      eventHistory: [],
    },
    ...overrides,
  };
}

function makeSchema(overrides: Partial<NormalizedCampaignSchema> = {}): NormalizedCampaignSchema {
  return {
    id: 'test',
    name: 'Test',
    schemaVersion: '1.0',
    setting: { id: 's', name: 'Setting', tone: [], premise: '', worldFacts: [] },
    narrationRules: null,
    startingState: {},
    campaignStructure: { mode: 'linear', acts: [] },
    factions: {},
    locations: {},
    entities: {
      morag: { id: 'morag', type: 'npc', startingLocation: null },
    },
    items: {},
    services: {},
    clues: {
      clue_a: { id: 'clue_a', type: 'evidence', text: 'Clue A' },
      clue_b: { id: 'clue_b', type: 'evidence', text: 'Clue B' },
      clue_c: { id: 'clue_c', type: 'testimony', text: 'Clue C' },
    },
    threads: {
      thread_a: { id: 'thread_a', name: 'Thread A' },
      thread_b: { id: 'thread_b', name: 'Thread B' },
    },
    quests: {
      murder_case: { id: 'murder_case', name: 'Murder Case' },
      bank_robbery: { id: 'bank_robbery', name: 'Bank Robbery' },
    },
    encounters: {},
    events: [],
    cluesByType: {
      evidence: [
        { id: 'clue_a', type: 'evidence', text: 'Clue A' },
        { id: 'clue_b', type: 'evidence', text: 'Clue B' },
      ],
      testimony: [
        { id: 'clue_c', type: 'testimony', text: 'Clue C' },
      ],
    },
    runtimeStateTemplate: {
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

// ── entity conditions ─────────────────────────────────────────────────────────

describe('entity conditions', () => {
  it('entity.morag.alive == true when alive', () => {
    expect(evaluateCondition('entity.morag.alive == true', makeState(), makeSchema())).toBe(true);
  });

  it('entity.morag.alive == false when alive is true → false', () => {
    expect(evaluateCondition('entity.morag.alive == false', makeState(), makeSchema())).toBe(false);
  });

  it('entity.morag.alive == false when entity is dead → true', () => {
    const state = makeState();
    state.runtime.entities.morag.alive = false;
    expect(evaluateCondition('entity.morag.alive == false', state, makeSchema())).toBe(true);
  });
});

// ── quest conditions ──────────────────────────────────────────────────────────

describe('quest conditions', () => {
  it('quest.murder_case.active == false when inactive → true', () => {
    expect(evaluateCondition('quest.murder_case.active == false', makeState(), makeSchema())).toBe(true);
  });

  it('quest.murder_case.active == true when inactive → false', () => {
    expect(evaluateCondition('quest.murder_case.active == true', makeState(), makeSchema())).toBe(false);
  });

  it('quest.bank_robbery.progress >= 3 → true', () => {
    expect(evaluateCondition('quest.bank_robbery.progress >= 3', makeState(), makeSchema())).toBe(true);
  });

  it('quest.bank_robbery.progress >= 5 → false', () => {
    expect(evaluateCondition('quest.bank_robbery.progress >= 5', makeState(), makeSchema())).toBe(false);
  });

  it('quest.bank_robbery.started == true (alias for active) → true', () => {
    expect(evaluateCondition('quest.bank_robbery.started == true', makeState(), makeSchema())).toBe(true);
  });
});

// ── clue conditions ───────────────────────────────────────────────────────────

describe('clue conditions', () => {
  it('clue.clue_a == true when not known → false', () => {
    expect(evaluateCondition('clue.clue_a == true', makeState(), makeSchema())).toBe(false);
  });

  it('clue.clue_a == true when known → true', () => {
    const state = makeState();
    state.runtime.party.knownClues.push('clue_a');
    expect(evaluateCondition('clue.clue_a == true', state, makeSchema())).toBe(true);
  });
});

// ── faction conditions ────────────────────────────────────────────────────────

describe('faction conditions', () => {
  it('faction.ogres.heat >= 2 → true', () => {
    expect(evaluateCondition('faction.ogres.heat >= 2', makeState(), makeSchema())).toBe(true);
  });

  it('faction.ogres.heat >= 3 → false', () => {
    expect(evaluateCondition('faction.ogres.heat >= 3', makeState(), makeSchema())).toBe(false);
  });

  it('faction.merchants.heat == 0 → true', () => {
    expect(evaluateCondition('faction.merchants.heat == 0', makeState(), makeSchema())).toBe(true);
  });
});

// ── startingState conditions ──────────────────────────────────────────────────

describe('startingState conditions', () => {
  it('startingState.investigationStarted == false → true', () => {
    expect(evaluateCondition('startingState.investigationStarted == false', makeState(), makeSchema())).toBe(true);
  });

  it('startingState.day == 1 → true', () => {
    expect(evaluateCondition('startingState.day == 1', makeState(), makeSchema())).toBe(true);
  });
});

// ── evidence_count conditions ─────────────────────────────────────────────────

describe('evidence_count', () => {
  it('evidence_count >= 1 when 0 known → false', () => {
    expect(evaluateCondition('evidence_count >= 1', makeState(), makeSchema())).toBe(false);
  });

  it('evidence_count >= 1 when 1 evidence clue known → true', () => {
    const state = makeState();
    state.runtime.party.knownClues.push('clue_a');
    expect(evaluateCondition('evidence_count >= 1', state, makeSchema())).toBe(true);
  });

  it('evidence_count >= 2 when both evidence clues known → true', () => {
    const state = makeState();
    state.runtime.party.knownClues.push('clue_a', 'clue_b');
    expect(evaluateCondition('evidence_count >= 2', state, makeSchema())).toBe(true);
  });

  it('testimony clues do not count toward evidence_count', () => {
    const state = makeState();
    state.runtime.party.knownClues.push('clue_c');
    expect(evaluateCondition('evidence_count >= 1', state, makeSchema())).toBe(false);
  });
});

// ── context (actor/object/location) conditions ────────────────────────────────

describe('context conditions', () => {
  const state = makeState();
  const schema = makeSchema();

  it('actor == elona when actor matches → true', () => {
    expect(evaluateCondition('actor == elona', state, schema, { actorId: 'elona' })).toBe(true);
  });

  it('actor == elona when actor differs → false', () => {
    expect(evaluateCondition('actor == elona', state, schema, { actorId: 'krakon' })).toBe(false);
  });

  it('object == xon_mirror with matching objectId → true', () => {
    expect(evaluateCondition('object == xon_mirror', state, schema, { objectId: 'xon_mirror' })).toBe(true);
  });
});

// ── malformed conditions ──────────────────────────────────────────────────────

describe('malformed conditions', () => {
  it('returns false for empty string (no throw)', () => {
    expect(() => evaluateCondition('', makeState(), makeSchema())).not.toThrow();
    expect(evaluateCondition('', makeState(), makeSchema())).toBe(false);
  });

  it('returns false for garbled string (no throw)', () => {
    expect(() => evaluateCondition('not valid at all !!!', makeState(), makeSchema())).not.toThrow();
    expect(evaluateCondition('not valid at all !!!', makeState(), makeSchema())).toBe(false);
  });
});

// ── evaluateAll (AND logic) ───────────────────────────────────────────────────

describe('evaluateAll', () => {
  it('empty conditions array returns true', () => {
    expect(evaluateAll([], makeState(), makeSchema())).toBe(true);
  });

  it('all passing → true', () => {
    expect(
      evaluateAll(
        ['entity.morag.alive == true', 'startingState.day == 1'],
        makeState(), makeSchema(),
      ),
    ).toBe(true);
  });

  it('one failing → false (short-circuit)', () => {
    expect(
      evaluateAll(
        ['entity.morag.alive == true', 'startingState.day == 99'],
        makeState(), makeSchema(),
      ),
    ).toBe(false);
  });
});
