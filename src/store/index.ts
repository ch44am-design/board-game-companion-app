/**
 * src/store/index.ts
 *
 * Zustand store for the Board Game Companion App.
 * Real Supabase fetches with mock fallback when unconfigured.
 */

import { create } from 'zustand';
import { User } from '@supabase/supabase-js';

import {
  supabase,
  isSupabaseConfigured,
  fetchProfile,
  fetchActiveCampaign,
  fetchCampaigns,
  fetchCurrentChapter,
  fetchPlayerCharacter,
  fetchActiveNPCs,
  fetchActiveSession,
  fetchJournalEntries,
  fetchInventory,
  ProfileRow,
  CampaignRow,
  PlayerCharacterRow,
  NpcInstanceRow,
  SessionRow,
  JournalEntryRow,
  InventoryItemRow,
} from '../lib/supabase';

// ---------------------------------------------------------------------------
// Store-adapted types
// ---------------------------------------------------------------------------

export interface StoreCampaign {
  id: string;
  name: string;
  setting: 'medieval' | 'steampunk';
  toneGuidelines: string;
  worldRules: string[];
  isActive: boolean;
}

export interface StoreScene {
  sceneType: 'combat' | 'exploration' | 'social' | 'mystery' | 'rest';
  locationDescription: string;
  atmosphereNote: string;
  tensionLevel: number;
  openingNarration: string;
  initialChoices: string[];
  sessionId: string | null;
  chapterId: string | null;
}

export interface StorePlayerCharacter {
  id: string;
  name: string;
  class: string;
  level: number;
  health: number;
  maxHealth: number;
  traits: string[];
  portraitUrl: string | null;
}

export interface StoreNPC {
  id: string;
  name: string;
  role: string;
  disposition: 'friendly' | 'neutral' | 'hostile';
  dialogueState: string;
}

// ---------------------------------------------------------------------------
// Mock fallback data
// ---------------------------------------------------------------------------

const MOCK_CAMPAIGN: StoreCampaign = {
  id: 'mock-campaign',
  name: 'The Shattered Realm',
  setting: 'medieval',
  toneGuidelines: 'Dark fantasy. Atmospheric prose. Moral ambiguity encouraged.',
  worldRules: ['Magic is rare and feared', 'The gods are silent but their ruins remain'],
  isActive: true,
};

const MOCK_SCENE: StoreScene = {
  sceneType: 'exploration',
  locationDescription: 'A dimly lit corridor of ancient stone, torchlight casting long shadows',
  atmosphereNote: 'Tense, eerie silence broken only by distant dripping water',
  tensionLevel: 5,
  openingNarration:
    'You stand at the threshold of the unknown. The world holds its breath, waiting to see what manner of hero — or monster — you will become.',
  initialChoices: ['Look around carefully', 'Move forward', 'Call out into the darkness'],
  sessionId: null,
  chapterId: null,
};

const MOCK_PLAYER_CHARACTER: StorePlayerCharacter = {
  id: 'mock-pc',
  name: 'Aldric',
  class: 'Wanderer',
  level: 1,
  health: 100,
  maxHealth: 100,
  traits: ['brave', 'curious', 'scarred'],
  portraitUrl: null,
};

const MOCK_NPCS: StoreNPC[] = [];

// ---------------------------------------------------------------------------
// Row → Store adapters
// ---------------------------------------------------------------------------

function adaptCampaign(row: CampaignRow): StoreCampaign {
  return {
    id: row.id,
    name: row.name,
    setting: row.setting,
    toneGuidelines: row.tone_guidelines ?? 'Dark fantasy. Atmospheric prose.',
    worldRules: row.world_rules ?? [],
    isActive: row.is_active,
  };
}

function adaptSession(row: SessionRow): StoreScene {
  return {
    sceneType: row.scene_type,
    locationDescription: row.location_description ?? MOCK_SCENE.locationDescription,
    atmosphereNote: row.atmosphere_note ?? MOCK_SCENE.atmosphereNote,
    tensionLevel: row.tension_level,
    openingNarration: row.opening_narration ?? MOCK_SCENE.openingNarration,
    initialChoices: row.initial_choices ?? MOCK_SCENE.initialChoices,
    sessionId: row.id,
    chapterId: row.chapter_id,
  };
}

function adaptPlayerCharacter(row: PlayerCharacterRow): StorePlayerCharacter {
  return {
    id: row.id,
    name: row.name,
    class: row.class,
    level: row.level,
    health: row.health,
    maxHealth: row.max_health,
    traits: row.traits ?? [],
    portraitUrl: row.portrait_url,
  };
}

function adaptNPC(row: NpcInstanceRow): StoreNPC {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    disposition: row.disposition,
    dialogueState: row.dialogue_state,
  };
}

// ---------------------------------------------------------------------------
// Store state interface
// ---------------------------------------------------------------------------

interface StoreState {
  user: User | null;
  profile: ProfileRow | null;

  activeCampaign: StoreCampaign | null;
  activeScene: StoreScene | null;
  playerCharacter: StorePlayerCharacter | null;
  activeNPCs: StoreNPC[];

  allCampaigns: StoreCampaign[];
  journalEntries: JournalEntryRow[];
  inventory: InventoryItemRow[];

  theme: 'medieval' | 'steampunk';
  isDataLoading: boolean;
  dataError: string | null;

  setUser: (user: User | null) => void;
  loadProfile: (userId: string) => Promise<void>;
  loadCampaignData: (userId: string) => Promise<void>;
  loadAllCampaigns: (userId: string) => Promise<void>;
  loadJournal: (campaignId: string) => Promise<void>;
  loadInventory: (pcId: string) => Promise<void>;
  setTheme: (theme: 'medieval' | 'steampunk') => void;
  updateCharacterHealth: (health: number) => void;
  clearData: () => void;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useStore = create<StoreState>((set, get) => ({
  user: null,
  profile: null,

  activeCampaign: isSupabaseConfigured() ? null : MOCK_CAMPAIGN,
  activeScene: isSupabaseConfigured() ? null : MOCK_SCENE,
  playerCharacter: isSupabaseConfigured() ? null : MOCK_PLAYER_CHARACTER,
  activeNPCs: MOCK_NPCS,

  allCampaigns: [],
  journalEntries: [],
  inventory: [],

  theme: 'medieval',
  isDataLoading: false,
  dataError: null,

  setUser: (user) => set({ user }),

  loadProfile: async (userId: string) => {
    if (!isSupabaseConfigured()) return;
    try {
      const profile = await fetchProfile(userId);
      set({ profile });
      if (profile?.preferred_theme) {
        set({ theme: profile.preferred_theme });
      }
    } catch (err) {
      console.warn('[store] loadProfile failed:', err);
    }
  },

  loadCampaignData: async (userId: string) => {
    if (!isSupabaseConfigured()) return;

    set({ isDataLoading: true, dataError: null });

    try {
      const campaignRow = await fetchActiveCampaign(userId);
      if (!campaignRow) {
        set({ isDataLoading: false });
        return;
      }

      const campaign = adaptCampaign(campaignRow);
      set({ activeCampaign: campaign });

      const pcRow = await fetchPlayerCharacter(campaignRow.id, userId);
      const pc = pcRow ? adaptPlayerCharacter(pcRow) : MOCK_PLAYER_CHARACTER;
      set({ playerCharacter: pc });

      const sessionRow = await fetchActiveSession(campaignRow.id);
      if (sessionRow) {
        set({ activeScene: adaptSession(sessionRow) });
      } else {
        const chapterRow = await fetchCurrentChapter(campaignRow.id);
        set({
          activeScene: {
            ...MOCK_SCENE,
            chapterId: chapterRow?.id ?? null,
            openingNarration: chapterRow?.opening_narration ?? MOCK_SCENE.openingNarration,
          },
        });
      }

      const npcRows = await fetchActiveNPCs(campaignRow.id);
      set({ activeNPCs: npcRows.map(adaptNPC) });

      set({ isDataLoading: false });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load campaign data.';
      console.error('[store] loadCampaignData failed:', err);
      set({
        isDataLoading: false,
        dataError: message,
        activeCampaign: get().activeCampaign ?? MOCK_CAMPAIGN,
        activeScene: get().activeScene ?? MOCK_SCENE,
        playerCharacter: get().playerCharacter ?? MOCK_PLAYER_CHARACTER,
      });
    }
  },

  loadAllCampaigns: async (userId: string) => {
    if (!isSupabaseConfigured()) return;
    try {
      const rows = await fetchCampaigns(userId);
      set({ allCampaigns: rows.map(adaptCampaign) });
    } catch (err) {
      console.warn('[store] loadAllCampaigns failed:', err);
    }
  },

  loadJournal: async (campaignId: string) => {
    if (!isSupabaseConfigured()) return;
    try {
      const entries = await fetchJournalEntries(campaignId);
      set({ journalEntries: entries });
    } catch (err) {
      console.warn('[store] loadJournal failed:', err);
    }
  },

  loadInventory: async (pcId: string) => {
    if (!isSupabaseConfigured()) return;
    try {
      const items = await fetchInventory(pcId);
      set({ inventory: items });
    } catch (err) {
      console.warn('[store] loadInventory failed:', err);
    }
  },

  setTheme: (theme) => set({ theme }),

  updateCharacterHealth: (health: number) => {
    const pc = get().playerCharacter;
    if (pc) set({ playerCharacter: { ...pc, health } });
  },

  clearData: () =>
    set({
      user: null,
      profile: null,
      activeCampaign: null,
      activeScene: null,
      playerCharacter: null,
      activeNPCs: [],
      allCampaigns: [],
      journalEntries: [],
      inventory: [],
      isDataLoading: false,
      dataError: null,
    }),
}));
