# Campaign Module Format

All modules share the same JSON schema. `schemaVersion` determines compatibility with the engine.

## File location

```
assets/campaigns/<module-id>/campaign.json
```

Example: `assets/campaigns/breakheart-gate/campaign.json`

---

## Required top-level fields

| Field | Type | Description |
|---|---|---|
| `schemaVersion` | string | Engine compatibility version (e.g. `"1.0"`) |
| `moduleType` | string | Always `"campaign_module"` |
| `id` | string | Kebab-case, unique across modules (e.g. `"breakheart-gate"`) |
| `name` | string | Human-readable module title |
| `setting` | object | `{ id, name, tone[], premise, worldFacts[] }` |
| `startingState` | object | Flat or nested key/value pairs, mutable during play |
| `runtimeStateTemplate` | object | Initial runtime maps (party, entities, locations, quests, threads, flags, eventHistory) |
| `events` | array | All event definitions (trigger + conditions + effects) |

---

## Content arrays (all sections use `Array<{ id: string; ... }>`)

| Section | Description |
|---|---|
| `factions` | Factions with heat/reputation tracking |
| `locations` | Named locations with connections |
| `entities` | NPCs and creatures (alive, location, flags) |
| `items` | Inventory items |
| `services` | Location-bound services (shops, healers, etc.) |
| `clues` | Evidence and lore clues (`type` field enables `evidence_count` condition) |
| `threads` | Narrative threads (`state: "active"` unlocks at init) |
| `quests` | Player quests with optional `failureStillProgresses: true` |
| `encounters` | Location-bound encounters with optional `availableConditions` |

The engine normalizes all arrays into keyed maps at load time — do not use keyed objects in the JSON.

---

## Event definition format

```json
{
  "id": "my_event",
  "name": "My Event",
  "type": "narrative",
  "trigger": {
    "kind": "state_change",
    "conditions": ["startingState.moragAlive == false"]
  },
  "effects": [
    { "kind": "unlock_thread", "value": "morag_murder" }
  ],
  "repeatable": false,
  "narrationHooks": []
}
```

The `trigger` object is flattened internally during normalization — never reference `trigger.kind` in engine code.

---

## Condition string grammar

```
<namespace>.<path> <operator> <value>
```

**Operators:** `==` `!=` `>=` `<=` `>` `<`

**Namespaces:**

| Namespace | Resolves to |
|---|---|
| `entity.<id>.<field>` | Runtime entity state (alive, location, flags, statuses) |
| `quest.<id>.active` | Whether quest is active |
| `quest.<id>.started` | Alias for `active` |
| `quest.<id>.progress` | Quest progress counter |
| `quest.<id>.completed` | Whether quest is complete |
| `thread.<id>.unlocked` | Whether thread is unlocked |
| `clue.<id>` | Whether clue is in party.knownClues |
| `location` | Current location id (or ctx.locationId) |
| `actor` | Actor id from trigger context |
| `object` | Object id from trigger context |
| `startingState.<path>` | Value in mutable startingState (supports nested paths) |
| `flags.<key>` | Runtime flag value |
| `faction.<id>.heat` | Faction reputation/heat value |
| `evidence_count` | Count of knownClues whose schema type is `"evidence"` |

Unknown paths safely return `false` — no throws, story always continues.

---

## Effect kinds

| Kind | Effect |
|---|---|
| `set_state` | Mutate `startingState.*` or `runtime.*` (target is dot-path, value is new value) |
| `unlock_thread` | Set `runtime.threads[value].unlocked = true` |
| `unlock_quest` | Set `runtime.quests[value].active = true` |
| `add_status` | Push status string to `runtime.entities[target].statuses` (idempotent) |
| `set_flag` | Set `runtime.entities[target].flags[name] = value` |
| `unlock_campaign` | Set `runtime.flags['campaign_unlocked_<value>'] = true` |

---

## Trigger kinds

| Kind | When it fires |
|---|---|
| `state_change` | After any state mutation (always evaluated in state-change pass) |
| `compound` | Evaluated on state-change pass (all sub-conditions must pass) |
| `location_visit` | When player moves to a location |
| `location_interaction` | When player interacts with a specific object at a location |
| `clue_discovered` | When a new clue is added to knownClues |
| `clue_and_memory_gate` | Fires on clue_discovered context; conditions carry memory gate check |
| `player_or_npc_action` | After an action is resolved (first pass in applyAction) |
| `investigation_progress` | When quest progress is advanced |

---

## `runtimeStateTemplate` shape

```json
{
  "party": {
    "members": [],
    "gold": 0,
    "reputation": {},
    "knownClues": [],
    "activeStatuses": [],
    "activeInjuries": []
  },
  "entities": {},
  "locations": {},
  "quests": {},
  "threads": {},
  "flags": {},
  "eventHistory": []
}
```

All maps can be empty — the engine seeds them from the content arrays at init time.

---

## Adding a new module

1. Create `assets/campaigns/<id>/campaign.json` following the format above
2. Import the JSON in `GameplayScreen.tsx`
3. Add a case to the `campaignRuntime` initialization block for your campaign id
4. Write at least one test for your key trigger chain in `src/__tests__/campaign/`
5. Bump `schemaVersion` only if you add new effect kinds or trigger kinds

---

## Schema compatibility

If new effect kinds or trigger kinds are required:

1. Increment `schemaVersion` in your module JSON
2. Add a case to `src/campaign/effectApplicator.ts` switch
3. Add a case to `src/campaign/triggerEngine.ts` dispatch (and `conditionEvaluator.ts` for new namespaces)
4. No other engine files change

Existing modules with older `schemaVersion` values continue to work — the engine handles all known kinds regardless of version.

---

## Modules

| id | Name | Status |
|---|---|---|
| `breakheart-gate` | Breakheart Gate | Active |
| `cavern-city` | Cavern City | Planned |
| `harlots` | Harlots | Planned |
