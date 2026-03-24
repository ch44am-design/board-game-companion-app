-- ─────────────────────────────────────────────────────────────
-- BOARD GAME COMPANION — SUPABASE DATABASE SCHEMA
-- ─────────────────────────────────────────────────────────────

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── profiles ─────────────────────────────────────────────────
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  preferred_theme TEXT DEFAULT 'medieval' CHECK (preferred_theme IN ('medieval', 'steampunk')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── campaigns ────────────────────────────────────────────────
CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  setting TEXT DEFAULT 'medieval' CHECK (setting IN ('medieval', 'steampunk')),
  tone_guidelines TEXT,
  world_rules TEXT[],
  is_active BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── chapters ─────────────────────────────────────────────────
CREATE TABLE chapters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  order_index INT NOT NULL,
  opening_narration TEXT,
  is_complete BOOLEAN DEFAULT FALSE
);

-- ── player_characters ────────────────────────────────────────
CREATE TABLE player_characters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  class TEXT,
  level INT DEFAULT 1,
  health INT DEFAULT 100,
  max_health INT DEFAULT 100,
  traits TEXT[],
  portrait_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── npc_instances ─────────────────────────────────────────────
CREATE TABLE npc_instances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  template_id UUID,
  name TEXT NOT NULL,
  role TEXT,
  disposition TEXT DEFAULT 'neutral' CHECK (disposition IN ('friendly', 'neutral', 'hostile')),
  dialogue_state TEXT DEFAULT 'idle',
  is_active BOOLEAN DEFAULT TRUE
);

-- ── sessions ─────────────────────────────────────────────────
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  player_character_id UUID NOT NULL REFERENCES player_characters(id) ON DELETE CASCADE,
  chapter_id UUID REFERENCES chapters(id),
  scene_type TEXT DEFAULT 'exploration' CHECK (scene_type IN ('combat', 'exploration', 'social', 'mystery', 'rest')),
  location_description TEXT,
  atmosphere_note TEXT,
  tension_level INT DEFAULT 5,
  initial_choices TEXT[],
  opening_narration TEXT,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- ── world_state ───────────────────────────────────────────────
CREATE TABLE world_state (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE UNIQUE,
  state_json TEXT NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── campaign_state ───────────────────────────────────────────
-- Persists campaign engine runtime state separately from campaign definition data.
-- campaign_id is TEXT (not UUID) — the engine uses stable string IDs like
-- 'breakheart_gate', not Supabase-generated UUIDs.
CREATE TABLE campaign_state (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id TEXT NOT NULL UNIQUE,
  state_json TEXT NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── journal_entries ───────────────────────────────────────────
CREATE TABLE journal_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  session_id UUID REFERENCES sessions(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  entry_type TEXT DEFAULT 'story' CHECK (entry_type IN ('story', 'decision', 'character', 'location')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── inventory_items ───────────────────────────────────────────
CREATE TABLE inventory_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  player_character_id UUID NOT NULL REFERENCES player_characters(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  quantity INT DEFAULT 1,
  item_type TEXT
);

-- ── discovered_locations ──────────────────────────────────────
CREATE TABLE discovered_locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL,
  discovered_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(campaign_id, location_id)
);

-- ── Row Level Security ────────────────────────────────────────
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE world_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;

-- Users can only see their own data
CREATE POLICY "Own profile" ON profiles FOR ALL USING (auth.uid() = id);
CREATE POLICY "Own campaigns" ON campaigns FOR ALL USING (auth.uid() = owner_id);
CREATE POLICY "Own characters" ON player_characters FOR ALL USING (auth.uid() = owner_id);
CREATE POLICY "Own sessions" ON sessions FOR ALL USING (
  campaign_id IN (SELECT id FROM campaigns WHERE owner_id = auth.uid())
);
CREATE POLICY "Own world state" ON world_state FOR ALL USING (
  campaign_id IN (SELECT id FROM campaigns WHERE owner_id = auth.uid())
);
CREATE POLICY "Authenticated users manage campaign_state"
  ON campaign_state FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Own journal" ON journal_entries FOR ALL USING (
  campaign_id IN (SELECT id FROM campaigns WHERE owner_id = auth.uid())
);
