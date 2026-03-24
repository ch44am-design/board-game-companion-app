/**
 * src/orchestrator/campaignAdapter.ts
 *
 * Thin adapter between GameplayScreen lifecycle events and CampaignRuntime.
 *
 * Rules:
 * - Holds an optional CampaignRuntime reference.
 * - All methods are safe (try/catch). A bug here must never crash gameplay.
 * - When no runtime is loaded, every method is a no-op or returns a safe default.
 * - No logic duplication — this only delegates to CampaignRuntime APIs.
 *
 * Usage lifecycle:
 *   1. GameplayScreen creates adapter once via useRef (stable across renders).
 *   2. initSession() calls setRuntime() after fully initializing + hydrating state.
 *   3. handlePlayerAction() calls onPlayerAction() then refreshes narration context.
 *   4. handleRestart() calls setRuntime(null) before re-running initSession().
 */

import type { CampaignRuntime } from '../campaign/runtime';
import type {
  NarrationContext,
  SerializedCampaignState,
  FiredEvent,
} from '../campaign/types';

export class CampaignAdapter {
  private runtime: CampaignRuntime | null = null;

  // ── Runtime lifecycle ──────────────────────────────────────────────────────

  setRuntime(runtime: CampaignRuntime | null): void {
    this.runtime = runtime;
  }

  isLoaded(): boolean {
    return this.runtime !== null;
  }

  // ── Gameplay hooks ─────────────────────────────────────────────────────────

  /**
   * Called after each player action resolves.
   * Runs the two-pass trigger evaluation (player_or_npc_action → state_change).
   * Returns fired events for optional logging; never throws.
   */
  onPlayerAction(actionText: string, resolvedIntent: string): FiredEvent[] {
    if (!this.runtime) return [];
    try {
      return this.runtime.applyAction(actionText, resolvedIntent);
    } catch (err) {
      console.warn('[campaignAdapter] onPlayerAction error:', err);
      return [];
    }
  }

  // ── Context ────────────────────────────────────────────────────────────────

  /**
   * Returns structured campaign context for injection into the AI system prompt.
   * Returns null when no runtime is loaded — callers treat null as "no campaign".
   */
  getNarrationContext(): NarrationContext | null {
    if (!this.runtime) return null;
    try {
      return this.runtime.getNarrationContext();
    } catch (err) {
      console.warn('[campaignAdapter] getNarrationContext error:', err);
      return null;
    }
  }

  // ── Persistence ────────────────────────────────────────────────────────────

  /**
   * Serializes current runtime state for persistence.
   * Returns null when no runtime is loaded.
   */
  exportState(): SerializedCampaignState | null {
    if (!this.runtime) return null;
    try {
      return this.runtime.exportState();
    } catch (err) {
      console.warn('[campaignAdapter] exportState error:', err);
      return null;
    }
  }

  /**
   * Restores runtime from a saved snapshot.
   * No-op if no runtime is loaded or saved state is null.
   */
  importState(saved: SerializedCampaignState): void {
    if (!this.runtime) return;
    try {
      this.runtime.importState(saved);
    } catch (err) {
      console.warn('[campaignAdapter] importState error:', err);
    }
  }
}
