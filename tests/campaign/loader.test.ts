/**
 * tests/campaign/loader.test.ts
 *
 * Tests for the campaign loader (validation + initialization).
 * Uses the real breakheart-gate campaign.json as a smoke test.
 */

import path from 'path';
import { initializeCampaign, validateRawCampaignSchema, CampaignLoadError } from '../../src/campaign/loader';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const campaignJson = require(path.resolve(__dirname, '../../assets/campaigns/breakheart-gate/campaign.json'));

describe('validateRawCampaignSchema', () => {
  it('throws CampaignLoadError for null input', () => {
    expect(() => validateRawCampaignSchema(null)).toThrow(CampaignLoadError);
  });

  it('throws CampaignLoadError for empty object', () => {
    expect(() => validateRawCampaignSchema({})).toThrow(CampaignLoadError);
  });

  it('throws when schemaVersion is missing', () => {
    expect(() =>
      validateRawCampaignSchema({ id: 'x', name: 'y', startingState: {}, runtimeStateTemplate: {}, events: [] }),
    ).toThrow(CampaignLoadError);
  });

  it('throws when startingState is missing', () => {
    expect(() =>
      validateRawCampaignSchema({ schemaVersion: '1', id: 'x', name: 'y', runtimeStateTemplate: {}, events: [] }),
    ).toThrow(CampaignLoadError);
  });

  it('throws when events is not an array', () => {
    expect(() =>
      validateRawCampaignSchema({
        schemaVersion: '1', id: 'x', name: 'y',
        startingState: {}, runtimeStateTemplate: {}, events: 'not-an-array',
      }),
    ).toThrow(CampaignLoadError);
  });

  it('accepts valid breakheart-gate JSON without throwing', () => {
    expect(() => validateRawCampaignSchema(campaignJson)).not.toThrow();
  });
});

describe('initializeCampaign (smoke test against real JSON)', () => {
  it('returns a CampaignRuntime with correct campaignId', () => {
    const runtime = initializeCampaign(campaignJson);
    expect(runtime.getState().campaignId).toBe('breakheart_gate');
  });

  it('schema has quests map', () => {
    const runtime = initializeCampaign(campaignJson);
    const schema = runtime.getSchema();
    expect(typeof schema.quests).toBe('object');
    expect(Object.keys(schema.quests).length).toBeGreaterThan(0);
  });

  it('schema has entities map', () => {
    const runtime = initializeCampaign(campaignJson);
    const schema = runtime.getSchema();
    expect(typeof schema.entities).toBe('object');
    expect(Object.keys(schema.entities).length).toBeGreaterThan(0);
  });

  it('runtime state has firedEventIds as a Set', () => {
    const runtime = initializeCampaign(campaignJson);
    expect(runtime.getState().firedEventIds).toBeInstanceOf(Set);
  });

  it('all quests initialize as inactive', () => {
    const runtime = initializeCampaign(campaignJson);
    const state = runtime.getState();
    for (const [, qState] of Object.entries(state.runtime.quests)) {
      expect(qState.active).toBe(false);
      expect(qState.completed).toBe(false);
    }
  });

  it('starting location is null', () => {
    const runtime = initializeCampaign(campaignJson);
    expect(runtime.getState().currentLocationId).toBeNull();
  });
});
