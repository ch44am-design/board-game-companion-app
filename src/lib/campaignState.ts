/**
 * src/lib/campaignState.ts
 *
 * Supabase helpers for persisting and loading campaign engine runtime state.
 * Wraps the `campaign_state` table (campaign_id is TEXT, not UUID — the engine
 * uses stable string IDs like 'breakheart_gate', not Supabase-generated UUIDs).
 *
 * Mirrors the structure of src/lib/worldState.ts.
 *
 * No-op when Supabase is not configured (returns null / silently skips writes).
 * Callers must treat null as "no saved state" and initialize a fresh runtime.
 */

import { supabase, isSupabaseConfigured } from './supabase';
import type { SerializedCampaignState } from '../campaign/types';

export async function fetchCampaignState(
  campaignId: string,
): Promise<SerializedCampaignState | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await supabase
    .from('campaign_state')
    .select('state_json')
    .eq('campaign_id', campaignId)
    .maybeSingle();

  if (error) {
    console.error('[campaignState] fetchCampaignState error:', error.message);
    return null;
  }

  if (!data) return null;

  try {
    return JSON.parse(data.state_json) as SerializedCampaignState;
  } catch {
    console.error('[campaignState] Failed to parse state_json, returning null');
    return null;
  }
}

export async function upsertCampaignState(
  campaignId: string,
  state: SerializedCampaignState,
): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const { error } = await supabase.from('campaign_state').upsert(
    {
      campaign_id: campaignId,
      state_json: JSON.stringify(state),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'campaign_id' },
  );

  if (error) {
    console.error('[campaignState] upsertCampaignState error:', error.message);
  }
}
