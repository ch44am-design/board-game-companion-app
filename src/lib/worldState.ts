/**
 * src/lib/worldState.ts
 *
 * Supabase helpers for persisting and loading WorldState.
 * Wraps the `world_state` table defined in supabase/schema.sql.
 */

import { supabase, isSupabaseConfigured } from './supabase';
import { WorldState, createDefaultWorldState } from '../ai/orchestration';

export async function fetchWorldState(campaignId: string): Promise<WorldState> {
  if (!isSupabaseConfigured()) return createDefaultWorldState();

  const { data, error } = await supabase
    .from('world_state')
    .select('state_json')
    .eq('campaign_id', campaignId)
    .maybeSingle();

  if (error) {
    console.error('[worldState] fetchWorldState error:', error.message);
    return createDefaultWorldState();
  }

  if (!data) {
    return createDefaultWorldState();
  }

  try {
    return JSON.parse(data.state_json) as WorldState;
  } catch {
    console.error('[worldState] Failed to parse state_json, using default');
    return createDefaultWorldState();
  }
}

export async function upsertWorldState(
  campaignId: string,
  state: WorldState,
): Promise<void> {
  const { error } = await supabase.from('world_state').upsert(
    {
      campaign_id: campaignId,
      state_json: JSON.stringify(state),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'campaign_id' },
  );

  if (error) {
    console.error('[worldState] upsertWorldState error:', error.message);
  }
}
