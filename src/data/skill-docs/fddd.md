---
name: fddd
license: MIT
description: Entry router for the functional DDD × formal verification workflow. Use when deciding which phase skill to start from, running a new feature or modification through the full fDDD workflow, or explicitly invoked with `$fddd` / `/fddd`. When an individual phase (requirements discovery, type design, formal verification, implementation, or review) is already clearly specified, use that dedicated skill directly.
---

# Phase Selection and Routing for Functional DDD Development

Select the starting phase skill based on the request (audit vs. edit, change risk) and the state of primary artifacts on disk (`docs/domain/<ctx>/`, `specs/<ctx>/`), then proceed with **autonomous end-to-end execution, confirming upfront only on high-rework risks**.

For script paths, `scripts/...` is relative to this skill's directory, and `<skill-name>/scripts/...` (for example, `<fddd-discover>/scripts/check_claims.sh`) is relative to that skill's directory. Run both with the repository root as the working directory.

## Core Principles (Ceremony Scales with Stakes)

- **Follow project procedures for starting and resuming:** When the project's workflow rules (`AGENTS.md`, etc.) specify procedures for starting, resuming, delivering, or recording verification, read the latest handoff and verification records for the target task following those rules before selecting a phase. Record decisions and questions where the project specifies.
- **At most one upfront confirmation:** Only when there are undecided issues (`blocking`) where choosing the wrong option would force redoing the types, event contracts, and formal model, present those issues and recommended options together once in `fddd-discover`. For details, provisionally adopt the recommended option (`Assumptions`) without blocking progress.
- **Run straight through once key spec branches are settled:** Execute `type-model` → (if needed, `formal-verify`) → `implement-verify` → independent-context `fddd-review` without stopping between phases. If `fddd-review` reports Critical or High findings, fix and re-verify before reporting final results to the human.
- **Fix loop cap:** Fix and re-verify the same finding at most twice. If a Critical or High finding is still unresolved after two fix-and-re-review rounds on the same finding, do not start a third fix; hand back to the human with the remaining findings, attempted fixes, and observed results.
- **Four "emergency brake" conditions for stopping mid-flow** (do not ask for approval or confirmation for any other reason):
  1. **High-rework specification branch:** An undecided issue is found where a different choice requires rebuilding types, event contracts, and the formal model.
  2. **External contract or compatibility break:** A change is needed that affects public schemas (persistence, CLI, API) or existing data handling.
  3. **Constraint downgrade:** It becomes necessary to delete or relax an existing Claim (a verifiable business assertion recorded in `claims.yml`; defined in [fddd-discover](../fddd-discover/SKILL.md)), downgrade types, or abandon `formal-check`.
  4. **Unresolved formal verification `FAIL` / `INDETERMINATE`:** Modifying the model or implementation cannot resolve it, requiring a specification change or a compromise on verification scope.
- **Cautious mode (opt-in):** Stop at a specific phase only when the user explicitly requests "confirm at each phase" or "review just the type design first."

## Scenarios

| Scenario | Scope | Path |
| --- | --- | --- |
| **A (Full Course)** | High-risk features: concurrency conflicts, retries, multi-step transitions, permissions, etc. | `discover` → `type-model` → `formal-verify` → `implement-verify` → `review` |
| **B (Standard)** | Standard domain feature additions whose invariants are closed by types | `discover` → `type-model` → `implement-verify` → `review` |
| **C (Existing Code Modification)** | Bug fixes or spec changes on existing code (`docs/domain/` may be absent) | For bugs, start with reproduction; go through needed type/formal verification, then `implement-verify` → `review` |
| **D (Standalone Audit)** | PR diff, post-completion review, or spec drift check | `review` (isolated context, read-only) |

## Routing Procedure

First identify the goal of the request. Verification and audit requests end at step 1. For bug-fix requests, perform [Reproducing Bugs](../fddd-implement-verify/SKILL.md#reproducing-bugs) before designing or editing. Based on that result, choose the first applicable phase from step 2 onward.

1. **Verification or audit requests**
   - If asked about the completion status of formal verification, report according to [Checking Completion Status](../fddd-formal-verify/SKILL.md#checking-completion-status).
   - If the request is a PR audit, quality check, constraint-evasion check, or spec drift check, make no edits regardless of change size and launch **`fddd-review`** in a read-only isolated context. Pass the branch point commit (`git merge-base HEAD <mainline>`) as the base ref, and pass `ctx` if the target context name is known.
2. **Minor edits that do not touch Claims or state transitions**
   - For simple CRUD, config value updates, one-line typo fixes, or other tasks that do not affect Claims or state transitions, skip the fDDD workflow and finish with minimal changes + tests.
3. **High-rework uncertainty in requirements, boundaries, or Claims (start of Scenario A / B)**
   - For a new feature or major business rule addition where `docs/domain/<ctx>/claims.yml` does not exist, `<fddd-discover>/scripts/check_claims.sh` returns `INVALID`, `undecided` Claims with `blocking: true` remain, or `events.md` has `blocking` hotspots → run **`fddd-discover`**.
   - If `gate` is `PENDING` solely because a `verified` `formal-check` Claim lacks coverage or failed coverage, proceed to **`fddd-formal-verify`** in step 5 (return to `fddd-discover` only when the Claim's statement or category must change).
4. **Type-first design or type changes needed (Scenario A / B / C)**
   - If `claims.yml` has no blockers and the target context's types or transition signatures are undecided, or if modifying existing code entails changes to ADTs, error types, or event contracts → run **`fddd-type-model`**.
5. **Formal verification needed or incomplete (Scenario A, applicable existing modifications)**
   - If `claims.yml` contains `formal-check` Claims and completion cannot be confirmed via [verifying existing evidence](../fddd-formal-verify/SKILL.md#checking-completion-status), run **`fddd-formal-verify`** to complete the missing verification.
6. **Pure core implementation, existing bug fix, or test verification (Scenario A / B / C)**
   - When types and specifications are finalized, or for existing bug fixes or test additions that require no type changes → run **`fddd-implement-verify`**.

## Execution Rules

- First state the routing decision (chosen scenario, starting skill, and reason) in 2–3 lines, then read the corresponding skill's `SKILL.md` and proceed.
- For end-to-end edit requests, once `blocking` issues are resolved, proceed from the chosen starting phase through `fddd-implement-verify` → independent `fddd-review`.
- Include the following sections in the final report alongside verification and independent audit results:
  - **Assumptions**: List of decisions provisionally adopted without confirmation.
  - **Out-of-skill actions / Deviations from skills**: Actions taken that are not written in `fddd*` skills, or behaviors that differ from the skills. Write `None` if not applicable. Propose any decision worth making permanent to the decision destination specified by the project's workflow rules (ADR, issue, decision-recording command, etc.) and record its reference.
