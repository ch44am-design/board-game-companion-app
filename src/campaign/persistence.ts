/**
 * src/campaign/persistence.ts
 *
 * Pure serialization helpers for CampaignRuntimeState.
 * No I/O. Called by CampaignRuntime.exportState() / .importState().
 *
 * Key requirement: firedEventIds is a Set<string> in memory
 * but must be serialized as string[] for JSON safety.
 */

import type {
  CampaignRuntimeState,
  SerializedCampaignState,
  RuntimeStateTemplate,
} from './types';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Serialize runtime state to a JSON-safe object. */
export function exportState(state: CampaignRuntimeState): SerializedCampaignState {
  return {
    campaignId:       state.campaignId,
    startingState:    structuredClone(state.startingState),
    runtime:          structuredClone(state.runtime) as RuntimeStateTemplate,
    currentLocationId: state.currentLocationId,
    firedEventIds:    Array.from(state.firedEventIds),
  };
}

/** Restore runtime state from a serialized snapshot. */
export function importState(
  saved: SerializedCampaignState,
): Omit<CampaignRuntimeState, 'campaignId'> & { campaignId: string } {
  return {
    campaignId:        saved.campaignId,
    startingState:     structuredClone(saved.startingState),
    runtime:           structuredClone(saved.runtime) as RuntimeStateTemplate,
    currentLocationId: saved.currentLocationId,
    firedEventIds:     new Set(saved.firedEventIds),
  };
}
