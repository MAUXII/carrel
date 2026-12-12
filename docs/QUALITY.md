# Quality standards

## Definition of done
1. `pnpm check` passes: types (`tsc --noEmit`, strict), lint with zero warnings, unit tests, repository checks.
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
| Database | pgTAP, one rolled-back batch per suite (`pnpm pgtap:sql`) | RLS policies, constraints, functions |
| Integration | Vitest + local Supabase | services, REST/MCP handlers |
| End to end | Playwright | user journeys J1–J5, responsive, themes |
| Visual | Playwright screenshots | design gallery and key screens; compare on change |

## Running end-to-end tests
- Accounts live in the git-ignored `.env.test.local` (`E2E_P3_EMAIL`, `E2E_P3_PASSWORD`); `playwright.config.ts` loads it and `.env.local`.
- Two Playwright projects run every spec: `desktop` (Desktop Chrome) and `mobile` (Pixel 7). `e2e/a11y.spec.ts` sweeps every screen with axe in light and dark. `e2e/public.spec.ts` covers the landing page, the demo and the security headers. Set `PLAYWRIGHT_BROWSERS_PATH` to `%USERPROFILE%\AppData\Local\ms-playwright` on this machine. `E2E_BASE_URL` points the suite at another server, for example `next start`.
- `pnpm exec playwright test` starts `pnpm dev` (or reuses it), signs in once (`e2e/auth.setup.ts`) and runs serially. The suite deletes the test account's own CRM rows before and after (RLS-scoped, signed in as that user) and resets its stages.
- Wait for hydration (`networkidle`) before typing into forms or using shortcuts on a fresh page; React resets inputs typed before hydration.
- With Cache Components, pages you left stay mounted but hidden: prefer role queries (they skip hidden nodes) over `getByLabel`.

## Deterministic checks
Every correction becomes a check when possible (`CLAUDE.md`). Current gates:

| Gate | Where | Catches |
|---|---|---|
| `eslint --max-warnings 0` | `pnpm lint` | any lint warning |
| Route segment configs (`dynamic`, `dynamicParams`, `revalidate`, `fetchCache`, `runtime`) banned in `src/app` | `eslint.config.mjs` | configs that Next 16 removed under `cacheComponents` |
| Hard-coded `localhost:<port>` banned in `e2e/` | `eslint.config.mjs` | specs that only work against one server |
| Migration names unique, `<14-digit timestamp>_<snake_case>.sql` | `pnpm check:repo` | migration number collisions |
| pgTAP suites start with `begin;`, end with `rollback;`, `plan(N)` equals the assertions | `pnpm check:repo` | wrong pass counts, suites that commit |
| LF line endings everywhere (`.bat`, `.cmd`, `.ps1` excepted) | `.gitattributes`, `.editorconfig` | mixed CRLF/LF |

`pnpm check` runs types, lint, unit tests and `check:repo`. The pre-commit hook in `.githooks/` runs it; enable it once per clone with `git config core.hooksPath .githooks`.

Running a pgTAP suite: `pnpm pgtap:sql supabase/tests/<suite>.test.sql` prints one batch for the Supabase MCP `execute_sql`, the SQL editor or psql. It needs a read-write connection and rolls back. The last row is the verdict (`PASS` only when passed = planned and nothing failed); report that row, not a hand count.

## Rules
- Test behavior, not implementation details.
- Timezone tests cover DST transitions and at least three IANA zones.
- Every bug fix adds a regression test.
- Performance budget (initial): route JS ≤ 200 KB gzip on workspace pages; LCP < 2.5 s on mid-range mobile; Worker CPU within Free limit (measured in Phase 02).
- Findings format: `severity | location | problem | expected | evidence`.
