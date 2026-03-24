/**
 * tests/orchestrator/campaignAdapter.test.ts
 *
 * Tests for CampaignAdapter.
 * Covers both the null-runtime (no-op) case and the live-runtime case
 * using the real breakheart-gate campaign.json.
 */

import path from 'path';
import { CampaignAdapter } from '../../src/orchestrator/campaignAdapter';
import { initializeCampaign } from '../../src/campaign/loader';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const campaignJson = require(path.resolve(__dirname, '../../assets/campaigns/breakheart-gate/campaign.json'));

// ── No-op safety (null runtime) ───────────────────────────────────────────────

describe('CampaignAdapter with no runtime', () => {
  let adapter: CampaignAdapter;

  beforeEach(() => {
    adapter = new CampaignAdapter();
  });

  it('isLoaded() is false', () => {
    expect(adapter.isLoaded()).toBe(false);
  });

  it('onPlayerAction returns empty array', () => {
    const result = adapter.onPlayerAction('examine the room', 'investigate');
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(0);
  });

  it('getNarrationContext returns null', () => {
    expect(adapter.getNarrationContext()).toBeNull();
  });

  it('exportState returns null', () => {
    expect(adapter.exportState()).toBeNull();
  });

  it('importState is a no-op (does not throw)', () => {
    const mockState = {
      campaignId: 'test',
      startingState: {},
      runtime: {
        party: { members: [], gold: 0, reputation: {}, knownClues: [], activeStatuses: [], activeInjuries: [] },
        entities: {},
        locations: {},
        quests: {},
        threads: {},
        flags: {},
        eventHistory: [],
      },
      currentLocationId: null,
      firedEventIds: [],
    };
    expect(() => adapter.importState(mockState)).not.toThrow();
  });

  it('setRuntime(null) keeps isLoaded() false', () => {
    adapter.setRuntime(null);
    expect(adapter.isLoaded()).toBe(false);
  });
});

// ── Live runtime ──────────────────────────────────────────────────────────────

describe('CampaignAdapter with real runtime (breakheart-gate)', () => {
  let adapter: CampaignAdapter;

  beforeEach(() => {
    adapter = new CampaignAdapter();
    const runtime = initializeCampaign(campaignJson);
    adapter.setRuntime(runtime);
  });

  it('isLoaded() is true', () => {
    expect(adapter.isLoaded()).toBe(true);
  });

  it('onPlayerAction returns an array (no throw)', () => {
    const result = adapter.onPlayerAction('look around carefully', 'investigate');
    expect(Array.isArray(result)).toBe(true);
  });

  it('getNarrationContext returns context with correct campaignId', () => {
    const ctx = adapter.getNarrationContext();
    expect(ctx).not.toBeNull();
    expect(ctx!.campaignId).toBe('breakheart_gate');
  });

  it('getNarrationContext has setting with name and tone', () => {
    const ctx = adapter.getNarrationContext();
    expect(ctx!.setting).toBeDefined();
    expect(typeof ctx!.setting.name).toBe('string');
    expect(Array.isArray(ctx!.setting.tone)).toBe(true);
  });

  it('exportState returns serialized state with string[] firedEventIds', () => {
    const state = adapter.exportState();
    expect(state).not.toBeNull();
    expect(state!.campaignId).toBe('breakheart_gate');
    expect(Array.isArray(state!.firedEventIds)).toBe(true);
  });

  it('exportState → importState → exportState is consistent', () => {
    const first = adapter.exportState()!;
    adapter.importState(first);
    const second = adapter.exportState()!;
    expect(second.campaignId).toBe(first.campaignId);
    expect(second.firedEventIds).toEqual(first.firedEventIds);
  });

  it('setRuntime(null) makes isLoaded() false and methods safe', () => {
    adapter.setRuntime(null);
    expect(adapter.isLoaded()).toBe(false);
    expect(adapter.getNarrationContext()).toBeNull();
    expect(adapter.exportState()).toBeNull();
    expect(adapter.onPlayerAction('x', 'y')).toEqual([]);
  });
});
