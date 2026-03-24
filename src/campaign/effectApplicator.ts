/**
 * src/campaign/effectApplicator.ts
 *
 * Pure state mutation. Applies a single CampaignEffect to CampaignRuntimeState.
 * Called from both the trigger engine (event effects) and runtime API methods.
 *
 * Supported effect kinds:
 *   set_state      — writes to startingState.* or runtime.*
 *   unlock_thread  — sets runtime.threads[id].unlocked = true
 *   unlock_quest   — sets runtime.quests[id].active = true
 *   add_status     — pushes a status string to entity.statuses
 *   set_flag       — sets a boolean flag on an entity
 *   unlock_campaign — sets runtime.flags['campaign_unlocked_<id>'] = true
 */

import type { CampaignEffect, CampaignRuntimeState } from './types';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function applyEffect(
  effect: CampaignEffect,
  state: CampaignRuntimeState,
): void {
  switch (effect.kind) {
    case 'set_state':
      applySetState(effect.target ?? '', effect.value, state);
      break;

    case 'unlock_thread': {
      const threadId = String(effect.value);
      state.runtime.threads[threadId] ??= { unlocked: false, completed: false };
      state.runtime.threads[threadId].unlocked = true;
      break;
    }

    case 'unlock_quest': {
      const questId = String(effect.value);
      state.runtime.quests[questId] ??= { active: false, progress: 0, completed: false };
      state.runtime.quests[questId].active = true;
      break;
    }

    case 'add_status': {
      // target: "entity.<id>"   value: "<status_string>"
      const entityId = resolveEntityId(effect.target ?? '');
      if (!entityId) {
        console.warn('[effectApplicator] add_status: no entityId in target', effect.target);
        break;
      }
      ensureEntityState(state, entityId);
      const statuses = state.runtime.entities[entityId].statuses ?? [];
      state.runtime.entities[entityId].statuses = statuses;
      const status = String(effect.value);
      if (!statuses.includes(status)) statuses.push(status);
      break;
    }

    case 'set_flag': {
      // target: "entity.<id>.flags.<flagName>"
      const parts = (effect.target ?? '').split('.');
      if (parts[0] === 'entity' && parts[2] === 'flags' && parts[3]) {
        const entityId = parts[1];
        const flagName  = parts.slice(3).join('.');
        ensureEntityState(state, entityId);
        state.runtime.entities[entityId].flags ??= {};
        state.runtime.entities[entityId].flags![flagName] = Boolean(effect.value);
      } else {
        console.warn('[effectApplicator] set_flag: unexpected target format', effect.target);
      }
      break;
    }

    case 'unlock_campaign': {
      const campaignId = String(effect.value);
      state.runtime.flags[`campaign_unlocked_${campaignId}`] = true;
      break;
    }

    default:
      console.warn('[effectApplicator] Unknown effect kind:', (effect as CampaignEffect).kind);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Handle set_state targets. Supports:
 *   "startingState.*"    → mutates state.startingState
 *   "runtime.*"         → mutates state.runtime (for direct runtime writes)
 *
 * Both support arbitrary dot-path depth.
 *
 * Actual Breakheart Gate targets:
 *   "startingState.investigationStarted"
 *   "startingState.factionHeat.ogres"
 *   "startingState.trialUnlocked"
 *   "startingState.bankRobberyOccurred"
 *   "startingState.cruellaMirrorAwakened"
 *   "startingState.moonmanThreatKnown"
 *   "startingState.bankStable"
 */
function applySetState(
  target: string,
  value: unknown,
  state: CampaignRuntimeState,
): void {
  const parts = target.split('.');
  const ns    = parts[0];
  const rest  = parts.slice(1).join('.');

  if (!rest) {
    console.warn('[effectApplicator] set_state target has no subpath:', target);
    return;
  }

  if (ns === 'startingState') {
    setValueAtPath(state.startingState, rest, value);
  } else if (ns === 'runtime') {
    setValueAtPath(state.runtime as unknown as Record<string, unknown>, rest, value);
  } else {
    // Fallback: treat entire path as a key on startingState
    console.warn('[effectApplicator] set_state: unknown namespace, writing to startingState:', target);
    setValueAtPath(state.startingState, target, value);
  }
}

/**
 * Walk a dot-separated path, creating missing intermediate objects,
 * and set the leaf to value.
 */
export function setValueAtPath(
  root: Record<string, unknown>,
  dotPath: string,
  value: unknown,
): void {
  const parts  = dotPath.split('.');
  let   cursor = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (
      cursor[key] === undefined ||
      cursor[key] === null ||
      typeof cursor[key] !== 'object'
    ) {
      cursor[key] = {};
    }
    cursor = cursor[key] as Record<string, unknown>;
  }
  cursor[parts[parts.length - 1]] = value;
}

/** Extract entity id from "entity.<id>" or "entity.<id>.flags.*" */
function resolveEntityId(target: string): string | null {
  const parts = target.split('.');
  if (parts[0] === 'entity' && parts[1]) return parts[1];
  return null;
}

/** Ensure state.runtime.entities[id] exists with default values */
function ensureEntityState(state: CampaignRuntimeState, entityId: string): void {
  state.runtime.entities[entityId] ??= {
    alive: true,
    location: null,
    flags: {},
    statuses: [],
  };
}
