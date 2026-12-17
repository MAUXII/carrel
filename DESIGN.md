# DESIGN.md

Status: Phase 01. Tokens implemented in `src/app/globals.css`; primitives in `src/components/ui/`; live gallery at `/design`.

## 1. Authority
1. **Luma Style Guide** (https://luma.com/style-guide) — authoritative component-level specification: typography, sizes, weights, dimensions, padding, colors, borders, radii, shadows, icon sizing, interaction states, responsive behavior.
2. Complementary: https://inspiration.vasa.works/item/website-styles/luma (returned HTTP 403 to automated fetch on 2026-12-03; inspect manually in Phase 01).
3. Where Luma has no equivalent: creative freedom, consistent with the tokens below.

We match Luma's specifications. We do **not** copy Luma's brand (name, logo, the cranberry brand color, Recoleta display font usage, illustrations, icons, sounds) or code. Our identity is original and decided in Phase 01.

## 2. How values were obtained
Values below were read on 2026-12-03 from computed styles and CSS custom properties of the live style guide pages (`/style-guide/button`) in a real browser, in both `.theme-root.light` and `.theme-root.dark`. The HTML alone contains no values; always extract from rendered pages.

Style guide sections: Input, Button, Text, Color, Controls, Collapse, Overlay, Icons, Image, Events, Registration, Landing, Editor, Banner, Social, Datetime, Chat, Sounds, Weather. URL pattern: `/style-guide/{slug}`.

## 3. Baseline tokens (Luma-derived)

### Typography
- Family (Luma): system stack `-apple-system, BlinkMacSystemFont, Inter, Roboto, "Segoe UI", "Helvetica Neue", Arial, "Noto Sans", sans-serif`. Mono: `"SF Mono", menlo, monaco, consolas, "Courier New", monospace`. Our choice (system stack vs self-hosted Inter for cross-OS consistency) is a Phase 01 decision.
- Weights: light 300 · regular 400 · medium 500 · bold 600.
- Sizes: xxxs .625rem · xxs .75rem · xs .8125rem · sm .875rem · md 1rem · lg 1.125rem · xl 1.25rem · xxl 1.375rem · xxxl 1.5rem.
- Section title = xl; section subtitle = md; small section title = lg; small subtitle = sm.
- Body line height observed: 1.5 (16px/24px; 14px/21px).

### Color (neutrals and semantics)
| Token | Light | Dark |
|---|---|---|
| gray scale 10→100 | #f8f8f8 #ececec #e0e0e0 #d4d4d4 #b5b5b5 #959595 #757575 #555555 #353535 #232323 | same scale |
| black | rgb(21,21,21) | — |
| text primary | rgb(21,21,21) | #ffffff |
| text secondary | #757575 | #d4d4d4 |
| text tertiary | #b5b5b5 | #959595 |
| text secondary alpha | rgba(21,21,21,.64) | #ffffffc9 |
| text tertiary alpha | rgba(21,21,21,.36) | #ffffff80 |
| bg primary | #ffffff | rgb(21,21,21) |
| bg secondary (modal) | #f8f8f8 | #232323 |
| bg tertiary | #ececec | #353535 |
| card bg | rgba(255,255,255,.8) | rgba(255,255,255,.04) |
| card border | white | rgba(255,255,255,.04) |
| menu bg (translucent) | #ffffffdd | rgba(35,35,35,.8) |
| divider | rgba(21,21,21,.08) | rgba(255,255,255,.08) |
| border primary / secondary | #d4d4d4 / #ececec | #959595 / #353535 |
| hover bg | #95959522 | #95959522 |
| opacity-4 / opacity-8 | rgba(21,21,21,.04/.08) | rgba(255,255,255,.04/.08) |
| success / error / warning / info content | #3cbd2c / #ed2b32 / #eaab26 / #146aeb | #54c546 / #f9524e / #edb541 / #287eff |

Brand accent: **walnut** (D-01, revised 2026-12-06), not Luma's cranberry and not the Clay terracotta tried the same day. Clay sat in the same orange family as the amber cat, warning gold and error red. Walnut is a desk brown: far from those three, and stronger as text. The mascot stays a separate amber.
| Token | Light | Dark | Contrast |
|---|---|---|---|
| `--brand` | #6E4632 | #D7B39A | 8.12:1 on #fff · 7.65:1 on #f8f8f8 · 9.40:1 on rgb(21,21,21) · 8.09:1 on #232323 |
| `--brand-fg` (text on brand) | #ffffff | rgb(21,21,21) | 8.12:1 · 9.40:1 |
| `--brand-hover` | #583628 | #E8CBB6 | 10.64:1 · 11.87:1 |
| `--brand-pale` | brand at 13% | brand at 13% | brand text on it 6.62:1 / 7.32:1 |
| `--link` | = `--brand` | = `--brand` | |
| `--mascot-body` | #F8A01C | #F8A01C | decorative; ink eyes 8.73:1. Not used as text (2.09:1 on white). |

Allowed: selected-nav indicator, Calendar today marker, inline links, one filled `brand` button per view. The mascot uses `--mascot-body`, not `--brand`. Never: semantic states, Pipeline stages, large fills, gradients, charts, or as the only cue. Focus rings and primary buttons stay ink.

### Radii
small .25rem · default .5rem · card .75rem · large/modal 1rem. Squircle variants: small .5rem · default 1rem · card 1.5rem · modal 2rem. Buttons observed at 16px radius (medium 38px and small 30px); round variant = height/2.

### Shadows — preserve exactly
Light:
- `xs`: `0 1px 4px #0000001a`
- `sm`: `0 1px 3px #00000005, 0 2px 7px #00000008, 0 3px 14px #0000000a, 0 7px 29px #0000000d, 0 20px 80px #0000000f`
- `md`: `0 1.6px 3px #00000005, 0 4.2px 7px #00000008, 0 8px 14px #0000000a, 0 17.5px 29px #0000000d, 0 48px 80px #0000000f`
- `lg`: `0 3px 3px #00000008, 0 8px 7px #0000000a, 0 17px 14px #0000000d, 0 35px 29px #0000000f, 0 96px 80px #00000012`
- `xl`: `0 4.5px 3px #0000000a, 0 11.3px 7px #0000000f, 0 23px 14px #00000014, 0 47.5px 29px #0000001a, 0 130px 80px #00000024`
- `modal`: `0 0 0 1px rgba(21,21,21,.08), 0 3px 3px #00000008, 0 8px 7px #0000000a, 0 17px 14px #0000000d, 0 35px 29px #0000000f, 0 -4px 4px 0 #0000000a inset`

Dark:
- `xs`: `0 1px 4px #00000026`
- `sm`: `0 1px 3px #0000001a, 0 2px 7px #00000021, 0 3px 14px #0000002b, 0 7px 29px #00000038`
- `md`: `0 2px 3px #0000001a, 0 4px 7px #00000021, 0 8px 14px #0000002b, 0 17px 29px #00000038`
- `lg`: `0 3.3px 3px #0000001a, 0 8px 7px #00000021, 0 17px 14px #0000002b, 0 35px 29px #00000038`
- `xl`: `0 4.5px 3px #0000001a, 0 11px 7px #00000021, 0 23px 14px #0000002b, 0 47px 29px #00000038`
- `modal`: `0 0 0 1px rgba(255,255,255,.08), 0 3px 3px #0000001a, 0 8px 7px #00000021, 0 17px 14px #0000002b, 0 35px 29px #00000038, 0 -4px 4px 0 #0000000a inset`

### Motion
- Durations: fast .2s · default .3s · slow .6s.
- Easing: standard `cubic-bezier(.4, 0, .2, 1)`; bounce `cubic-bezier(.54, 1.12, .38, 1.11)`.
- `prefers-reduced-motion: reduce` → no transforms or morphing; opacity/color changes ≤ 150 ms only.

### Components measured so far
**Button** (variants: primary, secondary, light, brand, success, error, warning; styles: solid, outline, naked, link; sizes: small, medium, large):
- medium: height 38px · padding 10px 14px · 16px/24px · weight 500 · border 1px · radius 16px · icon-only padding 10px.
- small: height 30px · padding 7px 10px · 14px/21px · weight 500 · radius 16px (round: 15px).
- primary solid: light bg #353535 / text #fff / hover #555; dark bg #fff / text rgb(21,21,21) / hover #ececec.
- secondary solid: light bg #959595, dark bg #757575, text #fff.
- light solid: bg opacity-4 (light) / opacity-8 (dark); text secondary alpha (.64).
- transition: `all .3s cubic-bezier(.4,0,.2,1)`; no resting shadow.
- large size, focus ring and active state: extract in Phase 01.

**Input**: font 1rem (small .875rem, large 1.125rem) · label .875rem · border 1px · padding .375rem .75rem (large .425rem 1rem) · line-height 1.5 · border light #ececec / dark #353535 · hover border text-tertiary-alpha · focus border text-primary · no box-shadow · solid variant bg opacity-4, hover opacity-8.

**Segmented control**: bg opacity-light; slider bg "pale white"; small font .875rem.

**Card**: radius .75rem; padding 1rem vertical × 1.125rem horizontal; bg/border per table.

## 4. Component Adaptation Protocol (mandatory for every external component)
1. **Distinctive trait.** Name the functional or interactive characteristic that makes the external component worth using (e.g. gooey morph between states).
2. **Luma mapping.** Name the matching Luma component and page (e.g. Button → `/style-guide/button`, medium primary solid).
3. **Preserve** the distinctive trait.
4. **Adapt** the full visual presentation to the Luma spec: typography, size, padding, colors, border, radius, shadow, icon size, and all states (hover, active, focus-visible, selected, disabled, loading).
5. **Verify** visual consistency (screenshot vs spec, light and dark), accessibility (keyboard, roles, focus, contrast, screen reader), reduced motion fallback, responsiveness, performance (bundle cost, no layout thrash, 60 fps on mid hardware).
6. **Document** in the component registry below: source URL, author, license (SPDX), version/commit, adaptations, reduced-motion behavior.

Rules: external libraries are sources of individual ideas, never competing design systems. Do not animate ordinary controls where motion adds friction. No component with unclear or paid license.

## 5. Component sources (to verify per use)
shadcn/ui (MIT, primary primitives) · 21st.dev (per-component licenses vary; MCP needs a free API key) · Shoogle (unverified: fetch blocked) · vengenceui.com · gooui.frontendx.dev · Aceternity UI (gooey input; check license per component) · vwakesahu/liquid-components (MIT, 8 stars, young) · `liquid-gooey` npm (MIT, v0.2.2) · Iconiq/"Iconic UI" and Hair UI (identities unverified — Phase 01).

Candidate uses: gooey segmented control (Pipeline views), morphing search → command palette, contextual floating menu (mascot launcher), translucent overlays with backdrop blur (menus use Luma's translucent menu bg).

## 6. Component registry
| Component | Luma spec | Source | License | Adaptations | Reduced motion |
|---|---|---|---|---|---|
| `SegmentedControl` (gooey) | Button Switcher, `/style-guide/controls` | Idea: liquid-gooey "Move" effect (npm `liquid-gooey` 0.2.2, Jakubantalik/Libraries.dev). Code written from scratch. | Idea source MIT; our code AGPL-3.0 | Resting state is the exact Luma switcher (opacity-4 track, 4px gap, white slider + shadow-xs, squircle). Goo filter (feGaussianBlur 5 + alpha matrix `18 -7`) runs on an aria-hidden silhouette layer with a lead blob and a lagging trail blob, so labels stay crisp. `role=radiogroup`, roving tabindex, arrows/Home/End. | Goo layer removed; slider moves instantly. |
| `Mascot` + `MascotLauncher` | launcher surface = Luma menu | Cat geometry from `DominikScholz/open-bot-avatar` gallery (MIT, `open-bot-avatar@0.5.2`). Flat material only. Hover/click poses are ours. Not the x.ai likeness. | AGPL-3.0 (app); MIT (dependency) | Launcher: 40px button (44px on coarse pointers), menu surface (translucent bg, 16px blur, shadow-md, squircle), non-modal menu. | Still pose: no breathing, blinking, tracking, lift or hop. |
| `Select`, `TimeField` | trigger = Input; popup = Luma menu | Radix Select (short lists) and cmdk in a Radix Popover (lists over 12 items, with search). Both already installed. | MIT | Trigger is the 38px (or 30px small) input with a trailing chevron. Popup: translucent menu bg, 16px blur, 30px items, check on the chosen item. Below 640px it opens as a bottom sheet with 44px rows. A hidden input carries `name` and `required` into plain forms and follows form reset. Time is a Select of quarter hours. | Popup appears without the fade and scale. |
| `DatePicker` | trigger = Input; popup = Luma menu | Written in house on `src/lib/calendar-grid.ts` (no date library). | AGPL-3.0 | Monday-first month grid, 32px days (40px on phones). The chosen day is ink, and today has a brand dot (an allowed brand use: Calendar today marker). Arrows move by day or week, PageUp/PageDown by month (Shift: year), Home/End go to the week edges. `min`/`max` disable days. Bottom sheet below 640px. | Same as Select. |
| `FileField` | dashed drop zone, light button icon | Written in house. | AGPL-3.0 | Replaces the browser's "Choose file" control. Click, keyboard or drop. Shows the file name and size. The native input stays in the form, so `name`, `accept` and `required` keep working. | No motion. |
| `BoardScroller` (Pipeline) | n/a | Written in house. | AGPL-3.0 | Thin scrollbar. Edges fade where more columns are hidden, and the scrollbar strip is never masked. Dragging the empty board background pans it. From md up, columns cap at the window height and scroll on their own. On phones, columns snap. | Fade has no transition. |

Candidates rejected for adaptation: gooui (no license), danielpetho Gooey Filter on 21st.dev (no license stated; filter blurs text), Aceternity Gooey Input (license page not yet verified — revisit for the command-palette trigger in Phase 02), VengenceUI Gooey Search (MIT, but blob-and-results pattern does not fit a palette trigger).

## 6b. Phase 01 measured specifications (2026-12-04, light mode via `prefers-color-scheme`)
**Corner shape.** Luma uses CSS `corner-shape: squircle` (superellipse 2) with doubled radii on buttons, modals and squircle surfaces; inputs, menus and menu items stay round. We do the same: `--r*` tokens hold round fallbacks and double inside `@supports (corner-shape: squircle)`; apply the `.squircle` class where Luma does.

| Component | Spec |
|---|---|
| Button | heights = input heights: sm 30, md 38, lg 46 px (`calc(1.75/2.25/2.625rem + 2px)`); padding sm 7×10, md 10×14, lg 12×18; gap .375/.5rem; icon-only padding .625rem (lg .75rem); radius 1rem squircle; round = height/2. Focus: `outline: 2px solid <variant bg>`. Primary hover light #555 / dark #ececec. Light hover: bg text-secondary-alpha, fg white (dark: ink). |
| Input | 38px, padding 10px 14px, 16px, radius 8px round, border 1px; hover border tertiary-alpha; focus border text-primary, no ring; placeholder α .32; disabled bg #f8f8f8; error border error. Label 14/21 500 secondary-alpha, 6px gap. Error text 14px. Accessory: opacity-4 bg, left radius only. |
| Checkbox | 20px, 2px border #ececec, radius 6px, hover border #757575, checked ink bg, 12px check animating from scale .5 rotate −45°, fast transition. |
| Radio | 20px circle, 2px border; checked ink fill + 8px bg-colored dot. |
| Switch | track 38×24 (sm 32×18, lg 44×28), 2px gap, thumb white + shadow-xs; off opacity-16, on ink, disabled opacity-4. |
| Segmented | track opacity-4, padding 4px (sm 2px), radius 8px/16px squircle; segment padding 4×12 (sm 5×8, 14px); slider white (dark #fff2) + shadow-xs, radius = track radius − gap. |
| Menu | bg #fffd / rgba(35,35,35,.8), backdrop blur 16px, radius 8px, shadow-sm; item 30px, padding 6×8, 14/21, radius 4px, highlight #95959522. |
| Modal | max-width 480px, bg secondary, radius 2rem squircle (1rem round), shadow-modal; header 44px, padding 11×20, opacity-4 bg, bottom divider, title 16/600; body padding 16×20; close 24px round light button. |
| Pill | 24px, padding 5×9 (outline 4×8 + 1px), 14/14 500, fully round; light = color at 13% alpha. |
| Headings | H1 32/38.4 600; H2 24/28.8 600; section title 20 with 1px divider and 16px bottom padding. |
| Not measurable (hover-only / lazy CSS) | Tooltip and toast — derived from menu and ink tokens; marked in source. |

## 6c. Accessibility adaptations (deviations from Luma, approved by the WCAG 2.2 AA requirement)
| Luma value | Problem | Our value |
|---|---|---|
| Text tertiary-alpha rgba(21,21,21,.36) | 2.3:1 on white | `--text-muted` rgba(21,21,21,.6) for readable text; tertiary-alpha kept for icons/borders |
| Inactive segment label tertiary-alpha | 2.3:1 | secondary-alpha (.64) |
| Secondary button #959595 + white | 3.0:1 | #757575 (hover #555) |
| Error text/button #ed2b32 (dark #f9524e) + white | 4.2:1 / 3.3:1 | `--error-text` / `--error-solid` #c4161d |
| Light pills (semantic color text on 13% tint) | < 4.5:1 | AA `--*-text` tones on the same tint |
| Button focus outline with 0 offset | low visibility on same-color edge | 2px outline, 2px offset |

## 7. Anti-patterns
Browser-drawn controls (native `<select>`, date, time and file inputs, `<details>`; ESLint blocks them outside `src/components/ui`) · OS default scrollbars · Generic AI-SaaS look · arbitrary gradients · decorative stat dashboards · card-grid sprawl · mixed radii · random accent colors · shadows replaced by flat borders where Luma specifies a shadow · motion without purpose.

## 8. Accessibility baseline
WCAG 2.2 AA contrast · visible focus on every interactive element · full keyboard paths (including drag-and-drop alternatives in Pipeline) · `prefers-reduced-motion` · `prefers-color-scheme` + manual override · touch targets ≥ 24×24 CSS px (44 preferred on mobile).

## 9. Mascot: flat amber cat (D-01 revised 2026-12-06)
The gallery cat from `open-bot-avatar` (MIT), rendered with the package's flat material and default depth. `--mascot-body` `#F8A01C` in both themes; eyes `#151515` (8.73:1). The host is `aria-hidden`; meaning always comes from adjacent text.

Pointer reactions: hover lifts and softens the eyes. At 48px and up, idle hops and a click plays one celebration turn — the body spins inside a ribbon cage (the package's `done` aura, about 4.2s) and then settles. Below 48px a click only crouches and hops, so the wordmark and the sidebar stay calm. Idle follows the pointer.

The package's `thinking` and `blocked` marks are not used: they replace the body and read as an assistant. `working` and `done` are used only as object motion, always next to a stated fact. `waiting` is the empty-day lean.

| Mood | Trigger (real event only) | Motion | Text shown next to it |
|---|---|---|---|
| `idle` | default | breathe, blink; hop and pointer tracking at 48px and up | today's summary |
| `interview` | interview within 24 h | sits taller, pointer tracking | interview time and company |
| `offer` | stage moved to Offer | repeating ribbon cage (`done`) | "Offer received from {company}" |
| `inbox` | agent items pending review | ribbon band sweeps the body (`working`) | "{n} from {agent} in Inbox" |
| `empty` | nothing scheduled | leans and sighs (`waiting`); wakes on hover | "Nothing scheduled today" |

Rules: optional and hideable ("Hide mascot"); flat material only; never implies AI capability; never celebrates unconfirmed events (e.g. "applied" without confirmation). Sizes: 24, 32, 40, 64px (launcher 30px glyph in a 40px button). Reduced motion: still pose, no hop, no ribbons.

The silhouette is the MIT gallery cat, not an original shape and not the x.ai bot. The short hop and the hover lift are local (`src/components/mascot/poses.ts`). The ribbon auras are the package's own `working` and `done` states.
