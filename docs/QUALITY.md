# Quality standards

## Definition of done
1. Types pass (`tsc --noEmit`, strict), lint passes, unit tests pass.
2. Feature verified in a real browser with Playwright screenshots: desktop 1440×900, mobile 390×844, light and dark.
3. Keyboard-only path works; focus visible; reduced motion respected.
4. Accessibility: no serious/critical `@axe-core/playwright` violations.
5. Security: new tables have RLS + cross-tenant tests; no secrets in client bundles; inputs validated with Zod.
6. Visual: components match `DESIGN.md` specs; screenshot reviewed against the Luma reference.
7. Acceptance criteria in `docs/ROADMAP.md` met; `PROGRESS.md` updated.

## Test layers
| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | domain logic, date/timezone, ICS serialization, schemas |
| Database | pgTAP via Supabase CLI | RLS policies, constraints, functions |
| Integration | Vitest + local Supabase | services, REST/MCP handlers |
| End to end | Playwright | user journeys J1–J5, responsive, themes |
| Visual | Playwright screenshots | design gallery and key screens; compare on change |

## Rules
- Test behavior, not implementation details.
- Timezone tests cover DST transitions and at least three IANA zones.
- Every bug fix adds a regression test.
- Performance budget (initial): route JS ≤ 200 KB gzip on workspace pages; LCP < 2.5 s on mid-range mobile; Worker CPU within Free limit (measured in Phase 02).
- Findings format: `severity | location | problem | expected | evidence`.
