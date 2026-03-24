/**
 * tests/campaign/persistence.test.ts
 *
 * Tests for the persistence serializer.
 * Verifies Set<string> ↔ string[] round-trip and structural integrity.
 */

import { exportState, importState } from '../../src/campaign/persistence';
import type { CampaignRuntimeState } from '../../src/campaign/types';

function makeState(): CampaignRuntimeState {
  return {
    campaignId: 'breakheart_gate',
    startingState: { investigationStarted: false, day: 3 },
    currentLocationId: 'stanforth_main_street',
    firedEventIds: new Set(['event_a', 'event_b', 'event_c']),
    runtime: {
      party: {
        members: ['player_1'],
        gold: 50,
        reputation: { merchants: 1, ogres: -1 },
        knownClues: ['clue_x', 'clue_y'],
        activeStatuses: ['cursed'],
        activeInjuries: [],
      },
      entities: {
        morag: { alive: false, location: 'graveyard', flags: { metPlayer: true }, statuses: ['ghost'] },
      },
      locations: {
        stanforth_main_street: { visited: true, discovered: true },
      },
      quests: {
        murder_case: { active: true, progress: 2, completed: false },
      },
      threads: {
        thread_a: { unlocked: true, completed: false },
      },
      flags: { campaign_unlocked_harlots: false },
      eventHistory: [
        {
          eventId: 'event_a',
          eventName: 'First Event',
          triggerKind: 'state_change',
          timestamp: '2024-01-01T00:00:00Z',
        },
      ],
    },
  };
}

describe('exportState', () => {
  it('converts firedEventIds Set to string[]', () => {
    const state = makeState();
    const serialized = exportState(state);
    expect(Array.isArray(serialized.firedEventIds)).toBe(true);
    expect(serialized.firedEventIds).toHaveLength(3);
    expect(serialized.firedEventIds).toEqual(expect.arrayContaining(['event_a', 'event_b', 'event_c']));
  });

  it('deep clones startingState (mutations do not affect original)', () => {
    const state = makeState();
    const serialized = exportState(state);
    (serialized.startingState as Record<string, unknown>)['day'] = 99;
    expect(state.startingState['day']).toBe(3);
  });

  it('deep clones runtime (mutations do not affect original)', () => {
    const state = makeState();
    const serialized = exportState(state);
    serialized.runtime.party.gold = 999;
    expect(state.runtime.party.gold).toBe(50);
  });

  it('preserves campaignId', () => {
    expect(exportState(makeState()).campaignId).toBe('breakheart_gate');
  });

  it('preserves currentLocationId', () => {
    expect(exportState(makeState()).currentLocationId).toBe('stanforth_main_street');
  });
});

describe('importState', () => {
  it('converts firedEventIds string[] back to Set', () => {
    const state = makeState();
    const serialized = exportState(state);
    const restored = importState(serialized);
    expect(restored.firedEventIds).toBeInstanceOf(Set);
    expect(restored.firedEventIds.has('event_a')).toBe(true);
    expect(restored.firedEventIds.has('event_b')).toBe(true);
    expect(restored.firedEventIds.has('event_c')).toBe(true);
  });

  it('deep clones runtime on import', () => {
    const serialized = exportState(makeState());
    const restored = importState(serialized);
    restored.runtime.party.gold = 777;
    const restored2 = importState(serialized);
    expect(restored2.runtime.party.gold).toBe(50);
  });
});

describe('round-trip', () => {
  it('export → import preserves all fields', () => {
    const original = makeState();
    const serialized = exportState(original);
    const restored = importState(serialized);

    expect(restored.campaignId).toBe(original.campaignId);
    expect(restored.currentLocationId).toBe(original.currentLocationId);
    expect(restored.firedEventIds.size).toBe(original.firedEventIds.size);
    expect(restored.runtime.party.gold).toBe(original.runtime.party.gold);
    expect(restored.runtime.party.knownClues).toEqual(original.runtime.party.knownClues);
    expect(restored.runtime.entities['morag'].alive).toBe(false);
    expect(restored.runtime.quests['murder_case'].progress).toBe(2);
    expect(restored.startingState['day']).toBe(3);
  });
});
