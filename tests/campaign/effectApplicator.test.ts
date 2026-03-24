/**
 * tests/campaign/effectApplicator.test.ts
 *
 * Tests for the effect applicator.
 * Pure state mutation — no I/O or schema needed for most tests.
 */

import { applyEffect } from '../../src/campaign/effectApplicator';
import type { CampaignRuntimeState, CampaignEffect } from '../../src/campaign/types';

function makeState(): CampaignRuntimeState {
  return {
    campaignId: 'test',
    startingState: { investigationStarted: false, day: 1 },
    currentLocationId: null,
    firedEventIds: new Set(),
    runtime: {
      party: { members: [], gold: 0, reputation: {}, knownClues: [], activeStatuses: [], activeInjuries: [] },
      entities: {
        morag: { alive: true, location: null, flags: {}, statuses: [] },
      },
      locations: {},
      quests: {
        murder_case: { active: false, progress: 0, completed: false },
      },
      threads: {
        thread_a: { unlocked: false, completed: false },
      },
      flags: {},
      eventHistory: [],
    },
  };
}

// ── unlock_quest ──────────────────────────────────────────────────────────────

describe('unlock_quest', () => {
  it('sets quest active = true', () => {
    const state = makeState();
    applyEffect({ kind: 'unlock_quest', value: 'murder_case' }, state);
    expect(state.runtime.quests['murder_case'].active).toBe(true);
  });

  it('creates the quest entry if it does not exist', () => {
    const state = makeState();
    applyEffect({ kind: 'unlock_quest', value: 'new_quest' }, state);
    expect(state.runtime.quests['new_quest']).toBeDefined();
    expect(state.runtime.quests['new_quest'].active).toBe(true);
  });
});

// ── unlock_thread ─────────────────────────────────────────────────────────────

describe('unlock_thread', () => {
  it('sets thread unlocked = true', () => {
    const state = makeState();
    applyEffect({ kind: 'unlock_thread', value: 'thread_a' }, state);
    expect(state.runtime.threads['thread_a'].unlocked).toBe(true);
  });

  it('creates the thread entry if it does not exist', () => {
    const state = makeState();
    applyEffect({ kind: 'unlock_thread', value: 'new_thread' }, state);
    expect(state.runtime.threads['new_thread']).toBeDefined();
    expect(state.runtime.threads['new_thread'].unlocked).toBe(true);
  });
});

// ── set_state ─────────────────────────────────────────────────────────────────

describe('set_state', () => {
  it('mutates a startingState field via dot path', () => {
    const state = makeState();
    const effect: CampaignEffect = {
      kind: 'set_state',
      target: 'startingState.investigationStarted',
      value: true,
    };
    applyEffect(effect, state);
    expect(state.startingState['investigationStarted']).toBe(true);
  });

  it('mutates a runtime field via dot path', () => {
    const state = makeState();
    const effect: CampaignEffect = {
      kind: 'set_state',
      target: 'runtime.flags.testFlag',
      value: true,
    };
    applyEffect(effect, state);
    expect(state.runtime.flags['testFlag']).toBe(true);
  });

  it('updates a numeric startingState field', () => {
    const state = makeState();
    applyEffect({ kind: 'set_state', target: 'startingState.day', value: 2 }, state);
    expect(state.startingState['day']).toBe(2);
  });
});

// ── add_status ────────────────────────────────────────────────────────────────

describe('add_status', () => {
  it('appends a status string to entity statuses', () => {
    const state = makeState();
    applyEffect({ kind: 'add_status', target: 'entity.morag', value: 'wounded' }, state);
    expect(state.runtime.entities['morag'].statuses).toContain('wounded');
  });

  it('does not add duplicate status', () => {
    const state = makeState();
    applyEffect({ kind: 'add_status', target: 'entity.morag', value: 'wounded' }, state);
    applyEffect({ kind: 'add_status', target: 'entity.morag', value: 'wounded' }, state);
    const count = state.runtime.entities['morag'].statuses!.filter(s => s === 'wounded').length;
    expect(count).toBe(1);
  });
});

// ── set_flag ──────────────────────────────────────────────────────────────────

describe('set_flag', () => {
  it('sets a boolean flag on an entity', () => {
    const state = makeState();
    applyEffect({ kind: 'set_flag', target: 'entity.morag.flags.isKing', value: true }, state);
    expect(state.runtime.entities['morag'].flags!['isKing']).toBe(true);
  });
});

// ── unlock_campaign ───────────────────────────────────────────────────────────

describe('unlock_campaign', () => {
  it('sets a runtime flag with campaign_unlocked_ prefix', () => {
    const state = makeState();
    applyEffect({ kind: 'unlock_campaign', value: 'harlots' }, state);
    expect(state.runtime.flags['campaign_unlocked_harlots']).toBe(true);
  });
});

// ── unknown kind ──────────────────────────────────────────────────────────────

describe('unknown effect kind', () => {
  it('does not throw on unknown kind', () => {
    const state = makeState();
    expect(() =>
      applyEffect({ kind: 'set_flag' as unknown as 'set_state', target: 'x', value: 'y' }, state),
    ).not.toThrow();
  });
});
