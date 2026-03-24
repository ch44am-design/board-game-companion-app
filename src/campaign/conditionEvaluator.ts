/**
 * src/campaign/conditionEvaluator.ts
 *
 * Pure functions for evaluating campaign condition strings.
 *
 * Condition grammar: "<namespace>.<path> <operator> <value>"
 * Operators: == | != | >= | <= | > | <
 *
 * Examples:
 *   "entity.morag.alive == false"
 *   "quest.morag_murder_case.progress >= 2"
 *   "quest.royal_bank_robbery.started == true"   (started = alias for active)
 *   "clue.cavern_city_memory == true"
 *   "startingState.investigationStarted == true"
 *   "startingState.factionHeat.ogres == 0"
 *   "faction.ogres.heat >= 3"
 *   "actor == elona"
 *   "object == xon_mirror"
 *   "location == graveyard"
 *   "evidence_count >= 2"
 *
 * Unknown paths or unparseable conditions return false without throwing.
 */

import type {
  ConditionString,
  CampaignRuntimeState,
  NormalizedCampaignSchema,
} from './types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Operator = '==' | '!=' | '>=' | '<=' | '>' | '<';

/** Context values injected at evaluation time (from TriggerContext) */
export interface ConditionContext {
  actorId?: string;    // for "actor == elona"
  locationId?: string; // for "location == graveyard"
  objectId?: string;   // for "object == xon_mirror"
}

interface ParsedCondition {
  path: string;
  op: Operator;
  raw: string;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Evaluate a single condition string against runtime state.
 * Returns false (never throws) on unparseable or unknown conditions.
 */
export function evaluateCondition(
  s: ConditionString,
  state: CampaignRuntimeState,
  schema: NormalizedCampaignSchema,
  ctx: ConditionContext = {},
): boolean {
  try {
    const parsed = parseCondition(s);
    const left   = resolvePath(parsed.path, state, schema, ctx);
    const right  = coerceValue(parsed.raw);
    return compare(left, parsed.op, right);
  } catch {
    console.warn('[conditionEvaluator] Failed to evaluate:', s);
    return false;
  }
}

/**
 * Evaluate an array of conditions — all must pass (AND logic).
 * Short-circuits on first failure.
 */
export function evaluateAll(
  conditions: ConditionString[],
  state: CampaignRuntimeState,
  schema: NormalizedCampaignSchema,
  ctx: ConditionContext = {},
): boolean {
  return conditions.every(c => evaluateCondition(c, state, schema, ctx));
}

// ---------------------------------------------------------------------------
// Parse
// ---------------------------------------------------------------------------

const OPERATOR_REGEX = /^(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+)$/;

function parseCondition(s: ConditionString): ParsedCondition {
  const match = s.trim().match(OPERATOR_REGEX);
  if (!match) {
    throw new Error(`Cannot parse condition: "${s}"`);
  }
  return {
    path: match[1].trim(),
    op:   match[2] as Operator,
    raw:  match[3].trim(),
  };
}

// ---------------------------------------------------------------------------
// Resolve path
// ---------------------------------------------------------------------------

function resolvePath(
  path: string,
  state: CampaignRuntimeState,
  schema: NormalizedCampaignSchema,
  ctx: ConditionContext,
): unknown {
  const parts = path.split('.');
  const ns    = parts[0];

  switch (ns) {
    // entity.<id>.<field>
    // Runtime state first; falls back to authored schema value.
    case 'entity': {
      const entityId  = parts[1];
      const fieldPart = parts.slice(2).join('.');
      if (!entityId) return undefined;
      const runtimeEnt = state.runtime.entities[entityId];
      const schemaEnt  = schema.entities[entityId];
      if (!fieldPart) return runtimeEnt ?? schemaEnt;
      return deepGet(runtimeEnt as Record<string, unknown> | undefined, fieldPart)
          ?? deepGet(schemaEnt  as Record<string, unknown> | undefined, fieldPart);
    }

    // quest.<id>.progress | active | started | completed
    // "started" is an alias for "active" (used in actual Breakheart Gate JSON)
    case 'quest': {
      const questId = parts[1];
      const field   = parts[2];
      if (!questId) return undefined;
      const rq = state.runtime.quests[questId];
      switch (field) {
        case 'progress':  return rq?.progress  ?? 0;
        case 'active':    return rq?.active     ?? false;
        case 'started':   return rq?.active     ?? false; // alias
        case 'completed': return rq?.completed  ?? false;
        default:          return undefined;
      }
    }

    // clue.<id>   → true if id is in knownClues
    case 'clue': {
      const clueId = parts[1];
      if (!clueId) return false;
      return state.runtime.party.knownClues.includes(clueId);
    }

    // thread.<id>.unlocked | completed
    case 'thread': {
      const threadId = parts[1];
      const field    = parts[2];
      if (!threadId) return undefined;
      const rt = state.runtime.threads[threadId];
      switch (field) {
        case 'unlocked':  return rt?.unlocked  ?? false;
        case 'completed': return rt?.completed ?? false;
        default:          return undefined;
      }
    }

    // faction.<id>.heat  → reputation[id]
    case 'faction': {
      const factionId = parts[1];
      const field     = parts[2];
      if (!factionId || field !== 'heat') return undefined;
      return state.runtime.party.reputation[factionId] ?? 0;
    }

    // flags.<key>
    case 'flags': {
      const key = parts.slice(1).join('.');
      if (!key) return undefined;
      return state.runtime.flags[key] ?? false;
    }

    // startingState.<path>  — supports nested paths e.g. "startingState.factionHeat.ogres"
    case 'startingState': {
      const restPath = parts.slice(1).join('.');
      if (!restPath) return undefined;
      return deepGet(state.startingState, restPath);
    }

    // location  (no dot — single word)
    case 'location': {
      return ctx.locationId ?? state.currentLocationId;
    }

    // actor  (no dot — single word)
    case 'actor': {
      return ctx.actorId;
    }

    // object  (no dot — single word)
    case 'object': {
      return ctx.objectId;
    }

    // evidence_count  — count of known clues whose schema type is 'evidence'
    case 'evidence_count': {
      return state.runtime.party.knownClues.filter(clueId => {
        return schema.clues[clueId]?.type === 'evidence';
      }).length;
    }

    default:
      return undefined;
  }
}

// ---------------------------------------------------------------------------
// Coerce right-side literal to a typed value
// ---------------------------------------------------------------------------

function coerceValue(raw: string): unknown {
  const t = raw.trim();
  if (t === 'true')  return true;
  if (t === 'false') return false;
  if (t === 'null')  return null;
  const n = Number(t);
  if (!isNaN(n) && t !== '') return n;
  return t; // string literal
}

// ---------------------------------------------------------------------------
// Compare
// ---------------------------------------------------------------------------

function compare(left: unknown, op: Operator, right: unknown): boolean {
  switch (op) {
    case '==': return left === right;
    case '!=': return left !== right;
    case '>=': return (left as number) >= (right as number);
    case '<=': return (left as number) <= (right as number);
    case '>':  return (left as number) >  (right as number);
    case '<':  return (left as number) <  (right as number);
    default:   return false;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Walk a dot-separated path into a plain object.
 * Returns undefined at any missing step.
 */
function deepGet(
  obj: Record<string, unknown> | null | undefined,
  dotPath: string,
): unknown {
  if (!obj || typeof obj !== 'object') return undefined;
  const parts = dotPath.split('.');
  let cursor: unknown = obj;
  for (const part of parts) {
    if (cursor === null || cursor === undefined || typeof cursor !== 'object') {
      return undefined;
    }
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}
