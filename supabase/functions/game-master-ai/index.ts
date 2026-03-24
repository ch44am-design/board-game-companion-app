/**
 * supabase/functions/game-master-ai/index.ts
 *
 * Edge Function: game-master-ai
 * Receives AIContentRequest (OrchestratorInput + resolvedIntent + scenePhase),
 * calls Anthropic, returns AIContentResponse (narration + npcDialogue + playerChoices).
 *
 * Game logic (statDeltas, flagUpdates, sessionOutcome) is computed client-side.
 * This function is responsible for presentation content only.
 *
 * Deploy:
 *   supabase functions deploy game-master-ai --no-verify-jwt
 *   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function buildSystemPrompt(input: Record<string, unknown>): string {
  const canon = input.canon as Record<string, unknown>;
  const worldState = input.worldState as Record<string, unknown>;
  const sceneContext = input.sceneContext as Record<string, unknown>;
  const playerCharacter = input.playerCharacter as Record<string, unknown>;
  const activeNPCs = (input.activeNPCs as Record<string, unknown>[]) ?? [];
  const recentHistory = (input.recentHistory as string[]) ?? [];

  // Game-derived context — computed client-side, provided for narration tone
  const resolvedIntent = (input.resolvedIntent as string) ?? 'unknown';
  const scenePhase = (input.scenePhase as string) ?? 'threshold';

  // Campaign engine context — only present when a campaign module is loaded.
  // All field accesses are null-safe; absent campaignContext leaves this section empty.
  const cc = input.campaignContext as Record<string, unknown> | null | undefined;
  const setting = cc?.setting as Record<string, unknown> | undefined;
  const campaignSection = cc
    ? `
CAMPAIGN MODULE: ${cc.campaignName ?? '(unknown)'} [${cc.campaignId ?? ''}]
Setting: ${setting?.name ?? '(unknown)'} — ${setting?.premise ?? ''}
Tone: ${Array.isArray(setting?.tone) ? (setting.tone as string[]).join(', ') : ''}
Current Location: ${cc.currentLocation ? (cc.currentLocation as Record<string, unknown>).name ?? 'Unknown' : 'Unknown'}

Active Quests:
${(Array.isArray(cc.activeQuests) ? (cc.activeQuests as Array<Record<string, unknown>>) : [])
  .map(q => `- ${q.name ?? q.id} (progress: ${q.progress ?? 0})`)
  .join('\n') || 'None'}

Active Narrative Threads:
${(Array.isArray(cc.activeThreads) ? (cc.activeThreads as Array<Record<string, unknown>>) : [])
  .map(t => `- ${t.name ?? t.id}`)
  .join('\n') || 'None'}

Present NPCs (this location):
${(Array.isArray(cc.presentNPCs) ? (cc.presentNPCs as Array<Record<string, unknown>>) : [])
  .map(n => {
    const dead = n.alive === false ? ' (deceased)' : '';
    const statuses = Array.isArray(n.statuses) && (n.statuses as string[]).length
      ? ` [${(n.statuses as string[]).join(', ')}]`
      : '';
    return `- ${n.name ?? n.id}${dead}${statuses}`;
  })
  .join('\n') || 'None in this location'}

Known Clues: ${Array.isArray(cc.knownClues) && (cc.knownClues as string[]).length ? (cc.knownClues as string[]).join(', ') : 'None yet'}

Faction Heat:
${Object.entries((cc.factionHeat as Record<string, number>) ?? {})
  .map(([f, h]) => `- ${f}: ${h}`)
  .join('\n') || 'None'}

Recent Campaign Events:
${(Array.isArray(cc.recentEvents) ? (cc.recentEvents as Array<Record<string, unknown>>) : [])
  .slice(-3)
  .map(e => `- ${e.eventName ?? e.eventId} (${e.triggerKind ?? ''})`)
  .join('\n') || 'None yet'}
`
    : '';

  return `You are the Game Master for "${canon.campaignName}", a ${canon.setting} roleplaying campaign.

TONE: ${canon.toneGuidelines}
WORLD RULES:
${(canon.worldRules as string[]).map((r: string) => `- ${r}`).join('\n')}

CURRENT SCENE:
Type: ${sceneContext.sceneType}
Location: ${sceneContext.locationDescription}
Atmosphere: ${sceneContext.atmosphereNote}
Tension (0-10): ${sceneContext.tensionLevel}

PLAYER CHARACTER:
Name: ${playerCharacter.name} | Class: ${playerCharacter.class} | Level: ${playerCharacter.level}
Health: ${playerCharacter.health}/${playerCharacter.maxHealth}
Traits: ${(playerCharacter.keyTraits as string[]).join(', ')}

ACTIVE NPCs:
${activeNPCs.length === 0 ? 'None' : activeNPCs.map((n: Record<string, unknown>) => `- ${n.name} (${n.role}, ${n.disposition}): ${n.currentDialogueState}`).join('\n')}

STORY FLAGS (current):
${JSON.stringify(worldState.storyFlags ?? {}, null, 2)}

RECENT HISTORY:
${recentHistory.slice(-6).join('\n') || 'None yet.'}
${campaignSection}
GAME CONTEXT (do not narrate these directly — use them to inform tone and detail):
Scene phase: ${scenePhase}
Player intent: ${resolvedIntent}

---

Your role is narration only. Game mechanics (stats, flags, outcomes) are handled separately.

Respond ONLY with a valid JSON object matching this exact shape (no markdown, no preamble):

{
  "narration": "string — 2-4 sentences of immersive, atmospheric narration acknowledging the player's action",
  "npcDialogue": null | { "npcName": "string", "text": "string" },
  "playerChoices": ["string", "string", "string"]
}`;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const input = await req.json();

    if (!input.playerAction || !input.canon) {
      return new Response(JSON.stringify({ error: 'Invalid request body' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY secret is not set');
    }

    const anthropicResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-opus-4-20250514',
        max_tokens: 1024,
        system: buildSystemPrompt(input),
        messages: [
          {
            role: 'user',
            content: `Player action: "${input.playerAction}"`,
          },
        ],
      }),
    });

    if (!anthropicResponse.ok) {
      const errText = await anthropicResponse.text();
      throw new Error(`Anthropic API error ${anthropicResponse.status}: ${errText}`);
    }

    const anthropicData = await anthropicResponse.json();
    const rawText: string = anthropicData.content?.[0]?.text ?? '';

    let parsed: Record<string, unknown>;
    try {
      const clean = rawText.replace(/```json|```/g, '').trim();
      parsed = JSON.parse(clean);
    } catch {
      throw new Error(`Failed to parse model JSON response: ${rawText.slice(0, 200)}`);
    }

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[game-master-ai]', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
