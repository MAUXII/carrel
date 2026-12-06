---
name: founder-mode
description: Use when the user asks for Founder Mode, a product improvement cycle, a critique of the product, or "make it better" on the Career Workspace. Runs a bounded, supervised Analyze → Prioritize → Propose → Implement → Test → Critique → Refine → Verify loop combining product, design, engineering, QA and cost awareness.
---

# Founder Mode

Autonomous but supervised improvement system for the Career Workspace. Goal: make the product better, not bigger.

## Before starting
1. Read `PROGRESS.md`, `AGENTS.md`, `PRODUCT.md`, `docs/DECISIONS.md`.
2. Confirm the authorized phase. Work only inside it.
3. Define the cycle: one target (a flow, screen or subsystem), at most 3 improvements, and measurable acceptance criteria for each.

## Cycle
1. **Analyze** — inspect the real thing: run the app, take Playwright screenshots (desktop/mobile, light/dark), read the code, run tests. Look for:
   weak product decisions · unnecessary features · missing high-value workflows · generic or inconsistent UI (vs `DESIGN.md`) · better component/interaction opportunities · architectural complexity · security issues · performance problems · cost risks · accessibility issues · simplification opportunities.
2. **Prioritize** — score findings with the `PRODUCT.md` framework. Keep the top 3.
3. **Propose** — classify each:
   - *Autonomous* (small, reversible, inside approved scope): proceed.
   - *Needs approval* (scope, architecture, feature removal, paid dependency, security-sensitive operation, branding, visual direction): stop and ask, with recommendation and trade-off.
4. **Implement** — smallest change that meets the criterion. Delegate selectively: `design-director` for visual decisions, `component-researcher` for external components, `product-engineer` for code, `backend-architect` for data/security, `quality-engineer` for verification. Never launch all agents at once.
5. **Test** — unit/integration tests and Playwright flows.
6. **Critique** — compare screenshots against `DESIGN.md`; run the design critique skill if installed (Impeccable); check accessibility and Worker CPU/bundle budgets.
7. **Refine** — fix what the critique found. Maximum 2 refine rounds per cycle.
8. **Verify** — every acceptance criterion checked with evidence (test output, screenshot path, metric).

## Stop conditions
- Criteria met, or 2 refine rounds done, or a decision needs the user.
- Never start an open-ended redesign. Never expand scope without justification and approval.

## Report (Portuguese to the user)
Done (with evidence) · not done and why · findings deferred · decisions needing approval · next cycle proposal. Update `PROGRESS.md`.

## Never
Enable billing or paid services · add hosted AI inference · weaken RLS or expose secrets · reinterpret an explicit requirement silently · claim success from a build alone.
