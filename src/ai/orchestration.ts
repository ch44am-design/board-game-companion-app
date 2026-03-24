/**
 * src/ai/orchestration.ts
 *
 * AI orchestration layer for the Board Game Companion App.
 * Manages canon, world state, scene context, active NPCs, and structured
 * response handling.
 *
 * PRODUCTION RULE:
 * callGameMasterAI() does NOT call Anthropic directly from the client.
 * It calls a Supabase Edge Function which holds the API key server-side.
 */

import { supabase } from '../lib/supabase';
import type { NarrationContext } from '../campaign/types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Canon {
  campaignId: string;
  campaignName: string;
  setting: 'medieval' | 'steampunk';
  toneGuidelines: string;
  worldRules: string[];
}

export interface WorldState {
  currentChapterId: string | null;
  currentLocationId: string | null;
  activeQuestIds: string[];
  completedQuestIds: string[];
  discoveredLocationIds: string[];
  npcRelationships: Record<string, number>;
  storyFlags: Record<string, boolean>;
  turnCount: number;
  lastUpdatedAt: string;
}

export interface SceneContext {
  sceneType: 'combat' | 'exploration' | 'social' | 'mystery' | 'rest';
  locationDescription: string;
  atmosphereNote: string;
  tensionLevel: number;
}

export interface ActiveNPC {
  npcId: string;
  name: string;
  role: string;
  disposition: 'friendly' | 'neutral' | 'hostile';
  currentDialogueState: string;
}

export interface PlayerCharacterSummary {
  name: string;
  class: string;
  level: number;
  health: number;
  maxHealth: number;
  keyTraits: string[];
}

export interface OrchestratorInput {
  canon: Canon;
  worldState: WorldState;
  sceneContext: SceneContext;
  activeNPCs: ActiveNPC[];
  playerCharacter: PlayerCharacterSummary;
  recentHistory: string[];
  playerAction: string;
  /** Structured campaign context from the campaign engine. Absent in mock/no-campaign mode. */
  campaignContext?: NarrationContext;
}

export interface NPCDialogue {
  npcName: string;
  text: string;
}

export interface WorldStateUpdate {
  storyFlags?: Record<string, boolean>;
  npcRelationships?: Record<string, number>;
  discoveredLocationIds?: string[];
  completedQuestIds?: string[];
}

export interface MemoryEntry {
  turn: number;
  summary: string;
  significance: 'low' | 'medium' | 'high';
}

export interface AdventureStats {
  danger: number;   // 0-10
  momentum: number; // 0-10
  clues: number;    // 0-10
  resolve: number;  // 0-10
}

export type SessionOutcome = 'ongoing' | 'success' | 'failure' | 'concluded';

export function evaluateSessionOutcome(
  stats: AdventureStats,
  worldState: WorldState,
): SessionOutcome {
  if (stats.resolve <= 0) return 'failure';
  if (stats.danger >= 10) return 'failure';
  if (worldState.turnCount >= 15) return 'concluded';
  if (worldState.turnCount >= 10 && stats.clues >= 5) return 'success';
  return 'ongoing';
}

export interface OrchestratorResponse {
  narration: string;
  npcDialogue: NPCDialogue | null;
  playerChoices: string[];
  worldStateUpdates: WorldStateUpdate;
  newMemoryEntry: MemoryEntry | null;
  sceneTypeOverride: SceneContext['sceneType'] | null;
  statDeltas: Partial<AdventureStats>;
  lastIntent?: PlayerIntent;
}

// ---------------------------------------------------------------------------
// Default world state factory
// ---------------------------------------------------------------------------

export function createDefaultWorldState(): WorldState {
  return {
    currentChapterId: null,
    currentLocationId: null,
    activeQuestIds: [],
    completedQuestIds: [],
    discoveredLocationIds: [],
    npcRelationships: {},
    storyFlags: {},
    turnCount: 0,
    lastUpdatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// AI content contracts — internal to orchestration
// ---------------------------------------------------------------------------

// Extends raw OrchestratorInput with game-derived context for AI narration.
// Not exported — the AI boundary is internal.
interface AIContentRequest extends OrchestratorInput {
  resolvedIntent: PlayerIntent;  // computed game-side before AI call
  scenePhase: ScenePhase;        // computed game-side before AI call
}

// What the AI (or mock) returns — presentation only.
// All game-logic fields (statDeltas, flagUpdates, etc.) are computed separately.
interface AIContentResponse {
  narration: string;
  npcDialogue: NPCDialogue | null;
  playerChoices: string[];
}

// ---------------------------------------------------------------------------
// Edge Function client boundary
// ---------------------------------------------------------------------------

async function callGameMasterAI(req: AIContentRequest): Promise<AIContentResponse> {
  const { data: sessionData } = await supabase.auth.getSession();
  const jwt = sessionData?.session?.access_token;

  const { data, error } = await supabase.functions.invoke('game-master-ai', {
    body: req,
    headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
  });

  if (error) {
    throw new Error(`Edge Function error: ${error.message}`);
  }

  if (!data || typeof data.narration !== 'string') {
    throw new Error('Invalid response from game-master-ai: missing narration');
  }

  return {
    narration: data.narration,
    npcDialogue: data.npcDialogue ?? null,
    playerChoices: Array.isArray(data.playerChoices) ? data.playerChoices : [],
  };
}

// ---------------------------------------------------------------------------
// Mock fallback — scene phase
// ---------------------------------------------------------------------------

type ScenePhase = 'threshold' | 'discovery' | 'pressure' | 'decision';

function deriveScenePhase(worldState: WorldState): ScenePhase {
  const t = worldState.turnCount;
  const f = worldState.storyFlags;
  if (t <= 2) return 'threshold';
  if (t <= 5) return f.npcAlerted ? 'pressure' : 'discovery';
  if (t <= 9) return 'pressure';
  return 'decision';
}

const SCENE_PHASE_PREFIXES: Record<ScenePhase, string> = {
  threshold: '',
  discovery: 'A thread emerges. ',
  pressure:  'The walls press closer. ',
  decision:  'No more time. ',
};

// ---------------------------------------------------------------------------
// Mock fallback
// ---------------------------------------------------------------------------

const PHASE_NARRATIONS: Record<ScenePhase, ((action: string) => string)[]> = {
  threshold: [
    (a) => `You ${a.toLowerCase()}. The corridor ahead stretches into impenetrable shadow. Somewhere in the dark, water drips steadily — a clock counting down to something you cannot yet name.`,
    (a) => `You ${a.toLowerCase()}. Ancient runes on the walls flicker with a cold light, as if stirred from long slumber. The air carries the faint scent of ash and old iron.`,
    (a) => `You ${a.toLowerCase()}. The floor beneath your boots is etched with thousands of tiny symbols — prayers, curses, or warnings. It is impossible to say which.`,
  ],
  discovery: [
    (a) => `You ${a.toLowerCase()}. The markings you dismissed earlier seem deliberate now — arranged with intent, not scattered at random.`,
    (a) => `You ${a.toLowerCase()}. A second look reveals what the first missed: something placed here, not merely left.`,
    (a) => `You ${a.toLowerCase()}. The layout of this place begins to suggest a logic. Someone designed this.`,
  ],
  pressure: [
    (a) => `You ${a.toLowerCase()}. The passage narrows. The walls are closer than they were, the ceiling lower than before.`,
    (a) => `You ${a.toLowerCase()}. A sound — behind you, not far. Whatever made it has not stopped moving.`,
    (a) => `You ${a.toLowerCase()}. The torch gutters and nearly dies. In the darkness, the exit seems further than it was.`,
  ],
  decision: [
    (a) => `You ${a.toLowerCase()}. This is what it has been building toward. The choice is clear, even if the outcome is not.`,
    (a) => `You ${a.toLowerCase()}. You have learned what you can. There is nothing left to gather here — only to act.`,
    (a) => `You ${a.toLowerCase()}. The moment arrives without ceremony. What you do next will be remembered.`,
  ],
};

type PlayerIntent = 'attack' | 'investigate' | 'move' | 'rest' | 'communicate' | 'unknown';

interface LabeledChoice {
  text: string;
  intent: PlayerIntent;
}

const PHASE_BASE_CHOICES: Record<ScenePhase, LabeledChoice[]> = {
  threshold: [
    { text: 'Investigate the strange noise',            intent: 'investigate' },
    { text: 'Proceed cautiously down the corridor',    intent: 'move'        },
    { text: 'Draw your weapon and prepare for the worst', intent: 'attack'   },
  ],
  discovery: [
    { text: 'Study the evidence before you',           intent: 'investigate' },
    { text: 'Retrace your steps with fresh eyes',      intent: 'investigate' },
    { text: 'Test your theory against what you see',   intent: 'investigate' },
  ],
  pressure: [
    { text: 'Push through before the window closes',   intent: 'move'        },
    { text: 'Find cover and regroup',                  intent: 'rest'        },
    { text: 'Face whatever is coming',                 intent: 'attack'      },
  ],
  decision: [
    { text: 'Commit to what you know',                 intent: 'attack'      },
    { text: 'Make your stand',                         intent: 'attack'      },
    { text: 'See it through to the end',               intent: 'move'        },
  ],
};

const FLAG_SWAP_NPC_ALERTED:  LabeledChoice = { text: 'Move silently and avoid detection',    intent: 'move'        };
const FLAG_SWAP_CLUE_FOUND:   LabeledChoice = { text: 'Examine what you found more closely',  intent: 'investigate' };
const EXTRA_DISCOVERY_CHOICE: LabeledChoice = { text: 'Follow the thread you have uncovered', intent: 'investigate' };
const EXTRA_PRESSURE_CHOICE:  LabeledChoice = { text: 'Hold your position',                   intent: 'rest'        };

const CHOICE_INTENT_MAP: Map<string, PlayerIntent> = new Map(
  [
    ...Object.values(PHASE_BASE_CHOICES).flat(),
    FLAG_SWAP_NPC_ALERTED, FLAG_SWAP_CLUE_FOUND,
    EXTRA_DISCOVERY_CHOICE, EXTRA_PRESSURE_CHOICE,
  ].map(c => [c.text, c.intent])
);

function interpretPlayerIntent(text: string): PlayerIntent {
  const t = text.toLowerCase();
  if (/attack|fight|strike|weapon|face|stand|commit/.test(t))              return 'attack';
  if (/search|investigate|examine|look|inspect|study|retrace|test/.test(t)) return 'investigate';
  if (/forward|move|advance|proceed|push/.test(t))                         return 'move';
  if (/rest|wait|hide|retreat|cover|regroup/.test(t))                      return 'rest';
  if (/call|speak|talk|shout/.test(t))                                     return 'communicate';
  return 'unknown';
}

function resolveActionIntent(action: string): PlayerIntent {
  return CHOICE_INTENT_MAP.get(action) ?? interpretPlayerIntent(action);
}

function mockFlagUpdates(actionText: string): Record<string, boolean> {
  const t = actionText.toLowerCase();
  const flags: Record<string, boolean> = {};
  if (/call|speak|talk|shout|attack|strike|fight/.test(t)) flags.noiseMade = true;
  if (/search|investigate|examine|look/.test(t))           flags.clueFound = true;
  if (/rest|wait|hide|retreat/.test(t))                    flags.restTaken = true;
  if (/call|shout|attack|fight|strike/.test(t))            flags.npcAlerted = true;
  if (/forward|proceed|move|advance/.test(t))              flags.darknessEntered = true;
  return flags;
}

function mockFlagNarrativeSuffix(flags: Record<string, boolean>): string {
  if (flags.npcAlerted)      return ' Something has heard you.';
  if (flags.clueFound)       return ' You keep it in mind.';
  if (flags.darknessEntered) return ' There is no going back the way you came.';
  if (flags.restTaken)       return ' The brief rest has steadied your nerves.';
  if (flags.noiseMade)       return ' The silence that follows feels like a held breath.';
  return '';
}

function mockStatDeltas(actionText: string): Partial<AdventureStats> {
  const t = actionText.toLowerCase();
  if (/attack|fight|weapon|strike/.test(t))      return { danger: 2, resolve: -1 };
  if (/search|investigate|examine|look/.test(t)) return { clues: 2, momentum: 1 };
  if (/rest|wait|hide|retreat/.test(t))          return { resolve: 2, danger: -1 };
  if (/forward|proceed|move|advance/.test(t))    return { momentum: 2 };
  if (/call|speak|talk|shout/.test(t))           return { danger: 1, momentum: 1 };
  return { momentum: 1 };
}

const INTENT_ACTION_PHRASES: Record<PlayerIntent, string[]> = {
  investigate: [
    'search the area carefully',
    'examine what lies before you',
    'press closer to look',
  ],
  move: [
    'push forward',
    'advance through the dark',
    'move ahead',
  ],
  attack: [
    'face what is ahead',
    'stand your ground',
    'step forward to meet it',
  ],
  rest: [
    'draw back and steady yourself',
    'hold your position',
    'take a moment to regroup',
  ],
  communicate: [
    'call out into the silence',
    'raise your voice',
    'speak into the dark',
  ],
  unknown: [
    'act on instinct',
    'respond in kind',
    'do what you can',
  ],
};

// Deterministic game logic — runs regardless of mock or AI path.
function computeGameLogic(input: OrchestratorInput): {
  intent: PlayerIntent;
  statDeltas: Partial<AdventureStats>;
  flagUpdates: Record<string, boolean>;
  phase: ScenePhase;
} {
  const phase = deriveScenePhase(input.worldState);
  const intent = resolveActionIntent(input.playerAction);
  const activeFlags = input.worldState.storyFlags;

  const statDeltas = { ...mockStatDeltas(input.playerAction) };
  if (intent === 'attack')      statDeltas.danger  = (statDeltas.danger  ?? 0) + 1;
  if (intent === 'investigate') statDeltas.clues   = (statDeltas.clues   ?? 0) + 1;
  if (intent === 'rest')        statDeltas.resolve = (statDeltas.resolve ?? 0) + 1;

  const intentFlags: Record<string, boolean> = {};
  if (intent === 'communicate' && !activeFlags.npcAlerted) intentFlags.npcAlerted = true;
  if (intent === 'investigate' && !activeFlags.clueFound)  intentFlags.clueFound  = true;

  return {
    phase,
    intent,
    statDeltas,
    flagUpdates: { playerActed: true, ...mockFlagUpdates(input.playerAction), ...intentFlags },
  };
}

// Presentation-only mock content — narration, dialogue, and choice phrasing.
// Receives AIContentRequest so resolvedIntent and scenePhase are already computed.
async function generateMockContent(req: AIContentRequest): Promise<AIContentResponse> {
  await new Promise((r) => setTimeout(r, 1200));

  const { scenePhase: phase, resolvedIntent: intent, worldState, activeNPCs } = req;
  const pool = PHASE_NARRATIONS[phase];
  const narratorFn = pool[worldState.turnCount % pool.length];
  const activeFlags = worldState.storyFlags;
  const suffix = mockFlagNarrativeSuffix(activeFlags);
  const intentPhrases = INTENT_ACTION_PHRASES[intent];
  const intentPhrase  = intentPhrases[worldState.turnCount % intentPhrases.length];

  // Build phase-specific choices with flag swaps
  const baseChoices: LabeledChoice[] = [...PHASE_BASE_CHOICES[phase]];
  if (activeFlags.npcAlerted) {
    baseChoices[2] = FLAG_SWAP_NPC_ALERTED;
  } else if (activeFlags.clueFound) {
    baseChoices[2] = FLAG_SWAP_CLUE_FOUND;
  }

  if (phase === 'discovery') {
    baseChoices.push(EXTRA_DISCOVERY_CHOICE);
  } else if (phase === 'pressure') {
    baseChoices.push(EXTRA_PRESSURE_CHOICE);
  }

  // Surface the most intent-relevant choice first
  if (intent === 'investigate') {
    const idx = baseChoices.findIndex(c => /study|examine|investigate|search|retrace|test|follow/i.test(c.text));
    if (idx > 0) { const [c] = baseChoices.splice(idx, 1); baseChoices.unshift(c); }
  } else if (intent === 'attack') {
    const idx = baseChoices.findIndex(c => /weapon|draw|fight|stand|commit|face|push/i.test(c.text));
    if (idx > 0) { const [c] = baseChoices.splice(idx, 1); baseChoices.unshift(c); }
  }

  return {
    narration: SCENE_PHASE_PREFIXES[phase] + narratorFn(intentPhrase) + suffix,
    npcDialogue:
      activeNPCs.length > 0
        ? { npcName: activeNPCs[0].name, text: '[MOCK] "Stay close. I have a bad feeling about this place."' }
        : null,
    playerChoices: baseChoices.map(c => c.text),
  };
}

// ---------------------------------------------------------------------------
// WorldStateManager
// ---------------------------------------------------------------------------

export class WorldStateManager {
  private state: WorldState;

  constructor(initialState?: WorldState) {
    this.state = initialState ?? createDefaultWorldState();
  }

  getState(): WorldState {
    return { ...this.state };
  }

  applyUpdates(updates: WorldStateUpdate): void {
    if (updates.storyFlags) {
      this.state.storyFlags = { ...this.state.storyFlags, ...updates.storyFlags };
    }
    if (updates.npcRelationships) {
      this.state.npcRelationships = {
        ...this.state.npcRelationships,
        ...updates.npcRelationships,
      };
    }
    if (updates.discoveredLocationIds) {
      const existing = new Set(this.state.discoveredLocationIds);
      updates.discoveredLocationIds.forEach((id) => existing.add(id));
      this.state.discoveredLocationIds = Array.from(existing);
    }
    if (updates.completedQuestIds) {
      const existing = new Set(this.state.completedQuestIds);
      updates.completedQuestIds.forEach((id) => existing.add(id));
      this.state.completedQuestIds = Array.from(existing);
      this.state.activeQuestIds = this.state.activeQuestIds.filter(
        (id) => !existing.has(id),
      );
    }
    this.state.turnCount += 1;
    this.state.lastUpdatedAt = new Date().toISOString();
  }

  reset(newState?: WorldState): void {
    this.state = newState ?? createDefaultWorldState();
  }
}

// ---------------------------------------------------------------------------
// GameOrchestrator
// ---------------------------------------------------------------------------

export class GameOrchestrator {
  private canon: Canon;
  private worldStateManager: WorldStateManager;
  private sceneContext: SceneContext;
  private activeNPCs: ActiveNPC[];
  private playerCharacter: PlayerCharacterSummary;
  private recentHistory: string[];
  private memoryLog: MemoryEntry[];
  private useMock: boolean;
  private campaignContext: NarrationContext | null = null;

  constructor(options: {
    canon: Canon;
    initialWorldState?: WorldState;
    sceneContext: SceneContext;
    activeNPCs?: ActiveNPC[];
    playerCharacter: PlayerCharacterSummary;
    useMock?: boolean;
  }) {
    this.canon = options.canon;
    this.worldStateManager = new WorldStateManager(options.initialWorldState);
    this.sceneContext = options.sceneContext;
    this.activeNPCs = options.activeNPCs ?? [];
    this.playerCharacter = options.playerCharacter;
    this.recentHistory = [];
    this.memoryLog = [];
    this.useMock = options.useMock ?? false;
  }

  /**
   * Called by GameplayScreen (via CampaignAdapter) to inject campaign context
   * before each AI call. Pass null to clear (no-campaign mode).
   */
  setCampaignContext(ctx: NarrationContext | null): void {
    this.campaignContext = ctx;
  }

  async processPlayerAction(actionText: string): Promise<OrchestratorResponse> {
    const input: OrchestratorInput = {
      canon: this.canon,
      worldState: this.worldStateManager.getState(),
      sceneContext: this.sceneContext,
      activeNPCs: this.activeNPCs,
      playerCharacter: this.playerCharacter,
      recentHistory: this.recentHistory.slice(-8),
      playerAction: actionText,
      campaignContext: this.campaignContext ?? undefined,
    };

    // Game logic is always deterministic and computed client-side
    const { intent, statDeltas, flagUpdates, phase } = computeGameLogic(input);
    const req: AIContentRequest = { ...input, resolvedIntent: intent, scenePhase: phase };

    // Presentation content: try AI, fall back to mock on any failure
    let content: AIContentResponse;
    if (this.useMock) {
      content = await generateMockContent(req);
    } else {
      try {
        content = await callGameMasterAI(req);
      } catch (err) {
        console.warn('[orchestrator] AI call failed, using mock content:', err);
        content = await generateMockContent(req);
      }
    }

    const response: OrchestratorResponse = {
      narration: content.narration,
      npcDialogue: content.npcDialogue,
      playerChoices: content.playerChoices,
      worldStateUpdates: { storyFlags: flagUpdates },
      newMemoryEntry: {
        turn: input.worldState.turnCount + 1,
        summary: `Player chose to: ${actionText}`,
        significance: 'low',
      },
      sceneTypeOverride: null,
      statDeltas,
      lastIntent: intent,
    };

    this.worldStateManager.applyUpdates(response.worldStateUpdates);

    this.recentHistory.push(`Player: ${actionText}`);
    this.recentHistory.push(`Narrator: ${response.narration}`);
    if (this.recentHistory.length > 20) {
      this.recentHistory = this.recentHistory.slice(-20);
    }

    if (response.newMemoryEntry) {
      this.memoryLog.push(response.newMemoryEntry);
    }

    return response;
  }

  getWorldState(): WorldState {
    return this.worldStateManager.getState();
  }

  getMemoryLog(): MemoryEntry[] {
    return [...this.memoryLog];
  }

  updateSceneContext(partial: Partial<SceneContext>): void {
    this.sceneContext = { ...this.sceneContext, ...partial };
  }

  updateActiveNPCs(npcs: ActiveNPC[]): void {
    this.activeNPCs = npcs;
  }

  updatePlayerCharacter(pc: PlayerCharacterSummary): void {
    this.playerCharacter = pc;
  }

  hydrateWorldState(savedState: WorldState): void {
    this.worldStateManager.reset(savedState);
  }
}
