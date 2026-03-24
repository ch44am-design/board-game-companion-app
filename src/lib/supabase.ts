/**
 * src/lib/supabase.ts
 *
 * Supabase client + typed query helpers.
 *
 * Every function follows the same contract:
 *   - Returns typed data on success
 *   - Returns null (or empty array) on not-found
 *   - Throws on hard database errors so callers can handle them
 */

import { createClient } from '@supabase/supabase-js';

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
);

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

// ---------------------------------------------------------------------------
// Row types
// ---------------------------------------------------------------------------

export interface CampaignRow {
  id: string;
  owner_id: string;
  name: string;
  setting: 'medieval' | 'steampunk';
  tone_guidelines: string | null;
  world_rules: string[] | null;
  is_active: boolean;
  created_at: string;
}

export interface ChapterRow {
  id: string;
  campaign_id: string;
  title: string;
  order_index: number;
  opening_narration: string | null;
  is_complete: boolean;
}

export interface PlayerCharacterRow {
  id: string;
  campaign_id: string;
  owner_id: string;
  name: string;
  class: string;
  level: number;
  health: number;
  max_health: number;
  traits: string[] | null;
  portrait_url: string | null;
}

export interface NpcInstanceRow {
  id: string;
  campaign_id: string;
  template_id: string | null;
  name: string;
  role: string;
  disposition: 'friendly' | 'neutral' | 'hostile';
  dialogue_state: string;
  is_active: boolean;
}

export interface SessionRow {
  id: string;
  campaign_id: string;
  player_character_id: string;
  chapter_id: string | null;
  scene_type: 'combat' | 'exploration' | 'social' | 'mystery' | 'rest';
  location_description: string | null;
  atmosphere_note: string | null;
  tension_level: number;
  initial_choices: string[] | null;
  opening_narration: string | null;
  started_at: string;
  ended_at: string | null;
}

export interface ProfileRow {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  preferred_theme: 'medieval' | 'steampunk';
  created_at: string;
}

export interface JournalEntryRow {
  id: string;
  campaign_id: string;
  session_id: string | null;
  title: string;
  body: string;
  entry_type: 'story' | 'decision' | 'character' | 'location';
  created_at: string;
}

export interface InventoryItemRow {
  id: string;
  player_character_id: string;
  name: string;
  description: string | null;
  quantity: number;
  item_type: string;
}

export interface DiscoveredLocationRow {
  id: string;
  campaign_id: string;
  location_id: string;
  discovered_at: string;
}

// ---------------------------------------------------------------------------
// Profile helpers
// ---------------------------------------------------------------------------

export async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw new Error(`fetchProfile: ${error.message}`);
  return data;
}

export async function upsertProfile(
  userId: string,
  patch: Partial<Omit<ProfileRow, 'id' | 'created_at'>>,
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: userId, ...patch }, { onConflict: 'id' });

  if (error) throw new Error(`upsertProfile: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Campaign helpers
// ---------------------------------------------------------------------------

export async function fetchCampaigns(userId: string): Promise<CampaignRow[]> {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`fetchCampaigns: ${error.message}`);
  return data ?? [];
}

export async function fetchActiveCampaign(userId: string): Promise<CampaignRow | null> {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*')
    .eq('owner_id', userId)
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw new Error(`fetchActiveCampaign: ${error.message}`);
  return data;
}

export async function fetchCampaignById(campaignId: string): Promise<CampaignRow | null> {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', campaignId)
    .maybeSingle();

  if (error) throw new Error(`fetchCampaignById: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------------------
// Chapter helpers
// ---------------------------------------------------------------------------

export async function fetchCurrentChapter(campaignId: string): Promise<ChapterRow | null> {
  const { data, error } = await supabase
    .from('chapters')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('is_complete', false)
    .order('order_index', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`fetchCurrentChapter: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------------------
// Player character helpers
// ---------------------------------------------------------------------------

export async function fetchPlayerCharacter(
  campaignId: string,
  userId: string,
): Promise<PlayerCharacterRow | null> {
  const { data, error } = await supabase
    .from('player_characters')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('owner_id', userId)
    .maybeSingle();

  if (error) throw new Error(`fetchPlayerCharacter: ${error.message}`);
  return data;
}

export async function updatePlayerCharacterHealth(
  pcId: string,
  health: number,
): Promise<void> {
  const { error } = await supabase
    .from('player_characters')
    .update({ health })
    .eq('id', pcId);

  if (error) throw new Error(`updatePlayerCharacterHealth: ${error.message}`);
}

// ---------------------------------------------------------------------------
// NPC instance helpers
// ---------------------------------------------------------------------------

export async function fetchActiveNPCs(campaignId: string): Promise<NpcInstanceRow[]> {
  const { data, error } = await supabase
    .from('npc_instances')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('is_active', true);

  if (error) throw new Error(`fetchActiveNPCs: ${error.message}`);
  return data ?? [];
}

export async function updateNpcDialogueState(
  npcId: string,
  dialogueState: string,
): Promise<void> {
  const { error } = await supabase
    .from('npc_instances')
    .update({ dialogue_state: dialogueState })
    .eq('id', npcId);

  if (error) throw new Error(`updateNpcDialogueState: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Session helpers
// ---------------------------------------------------------------------------

export async function fetchActiveSession(campaignId: string): Promise<SessionRow | null> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .eq('campaign_id', campaignId)
    .is('ended_at', null)
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`fetchActiveSession: ${error.message}`);
  return data;
}

export async function createSession(
  session: Omit<SessionRow, 'id' | 'started_at' | 'ended_at'>,
): Promise<SessionRow> {
  const { data, error } = await supabase
    .from('sessions')
    .insert({ ...session, started_at: new Date().toISOString() })
    .select()
    .single();

  if (error) throw new Error(`createSession: ${error.message}`);
  return data;
}

export async function endSession(sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('sessions')
    .update({ ended_at: new Date().toISOString() })
    .eq('id', sessionId);

  if (error) throw new Error(`endSession: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Journal entry helpers
// ---------------------------------------------------------------------------

export async function fetchJournalEntries(campaignId: string): Promise<JournalEntryRow[]> {
  const { data, error } = await supabase
    .from('journal_entries')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`fetchJournalEntries: ${error.message}`);
  return data ?? [];
}

export async function insertJournalEntry(
  entry: Omit<JournalEntryRow, 'id' | 'created_at'>,
): Promise<JournalEntryRow> {
  const { data, error } = await supabase
    .from('journal_entries')
    .insert(entry)
    .select()
    .single();

  if (error) throw new Error(`insertJournalEntry: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------------------
// Inventory helpers
// ---------------------------------------------------------------------------

export async function fetchInventory(pcId: string): Promise<InventoryItemRow[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .eq('player_character_id', pcId)
    .order('name', { ascending: true });

  if (error) throw new Error(`fetchInventory: ${error.message}`);
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Discovered locations
// ---------------------------------------------------------------------------

export async function fetchDiscoveredLocations(
  campaignId: string,
): Promise<DiscoveredLocationRow[]> {
  const { data, error } = await supabase
    .from('discovered_locations')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('discovered_at', { ascending: false });

  if (error) throw new Error(`fetchDiscoveredLocations: ${error.message}`);
  return data ?? [];
}

export async function markLocationDiscovered(
  campaignId: string,
  locationId: string,
): Promise<void> {
  const { error } = await supabase.from('discovered_locations').upsert(
    {
      campaign_id: campaignId,
      location_id: locationId,
      discovered_at: new Date().toISOString(),
    },
    { onConflict: 'campaign_id,location_id' },
  );

  if (error) throw new Error(`markLocationDiscovered: ${error.message}`);
}
