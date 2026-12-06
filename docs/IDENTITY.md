> **Decision 2026-12-06 (D-01 revised):** name **Carrel**, accent **walnut** (#6E4632 / #D7B39A), mascot a flat amber cat. Clay was the same-day choice and was replaced because terracotta, the ginger cat, warning and error were one orange family. Implemented in `src/components/mascot/mascot.tsx`; live at `/design/identity`. The 2026-12-05 choice was A · Field Notes + Pebble. The options below are the record of that earlier pass.

# Identity options (Phase 01)

Status: **options for decision D-01. Nothing here is approved.** Name checks are quick web searches (2026-12-03), not clearance. Formal trademark (INPI, USPTO, EUIPO; classes 9/42) and domain checks are still pending.

## 1. Names

| Name | Rationale | Quick search |
|---|---|---|
| **Carrel** (ka-REL) | A private study desk, so a personal workspace. Echoes "career". | No exact software match. Near-spellings: Carril Workspace (team tasks), Carell (construction). |
| **Senda** (SEN-da) | "Path" in PT/ES; reads easily in English. | No career/productivity match. Senda Pay (remittances), Grupo Senda (Mexican buses). |
| **Tramo** (TRAH-mo) | The stretch of road you are on now. | No exact match. TramitApp (HR suite with applicant tracking) sounds similar. |
| **Leme** (LEH-meh) | PT "helm": you steer. | Leme is also a Brazilian edtech (school management). English pronunciation is ambiguous. |
| **Tino** (TEE-no) | PT "tino": good judgment and timing. | Only a vague Product Hunt "Tino". Sounds like a nickname, so it may read as a persona. |

Rejected because an existing career, productivity, CRM or AI product or a major software brand already uses the name: Cairn, Waymark, Vela, Vereda, Rota, Keel, Tack, Junto, Feito, Passo (Paso), Lida, Prumo (Prummo CRM), Corda (R3) and Norte (Nort). Rumo was rejected without a search because Rumo S.A. is a well-known Brazilian brand.

## 2. Visual directions

**Shared rules.** Luma neutrals dominate. Primary buttons stay ink (`#353535` / `#fff`) and focus rings stay text-primary.
- **Accent allowed for:** the mascot, the selected-nav indicator, the Calendar today marker, inline links, and one `brand` button per view (e.g. Quick Add).
- **Accent never used for:** semantic states, Pipeline stages, large fills, gradients, charts, or as the only cue.

**Contrast** (WCAG relative luminance, computed). Accent on `#fff` gives the same ratio as white text on the accent.

| | Light | on `#fff` | Dark | on `rgb(21,21,21)` | white on dark | `rgb(21,21,21)` on dark |
|---|---|---|---|---|---|---|
| A | `#0F766E` | 5.47 | `#5EC4B6` | 8.74 | 2.09 ✗ | 8.74 |
| B | `#A84B2A` | 5.67 | `#E8916B` | 7.56 | 2.42 ✗ | 7.56 |
| C | `#74418F` | 7.25 | `#C9A3E0` | 8.52 | 2.14 ✗ | 8.52 |

Every value passes 4.5:1 except white text on the dark accents. In dark mode, accent buttons use `rgb(21,21,21)` text.

- **A, Field Notes (teal).** A well-kept notebook with one steady color for "you are here". Its hue (175°) sits between success green (113°) and info blue (216°). Mascot: **flat**.
- **B, Clay (terracotta).** Warm, human company for a stressful process. Its hue (16°) is close to error red, so it never marks destructive or overdue states, and the brand button is outline only. Mascot: **soft/fluffy**.
- **C, Night Glass (plum).** A calm object that catches light. Purple is the default AI-product color, so this direction is the most likely to look generic. No glow, no gradients. Mascot: **glossy liquid**.

## 3. Mascot concepts

**Shared rules**
- **Placement and build:** optional and can be hidden; a 40px launcher `button` ("Open quick menu"); local SVG/CSS only.
- **Reactions:** they fire only on real data events, and the same fact is always shown in nearby text.
- **Reduced motion:** static poses with an opacity swap of 150 ms or less.
- **Honesty:** no first-person claims, no typing or "thinking" states. Agent submissions are credited to the named external agent.
- **Originality:** the shapes are original. bloub is a technique reference only, never for its x.ai likeness.

The generic blob prototype at `/design/identity` will be re-skinned to the chosen concept.

**Pebble (flat, fits A).**
- **Look:** an asymmetric river stone, wider than tall. Eyes are vertical ink pills, and eyelid cut-offs make the expressions. No mouth.
- **Idle:** breathes (scale 1.015 over 4 s), blinks every 3 to 7 s, and the eyes track the cursor by up to 2px.
- **Reactions:**
  - *Interview tomorrow:* sits taller next to a calendar tick.
  - *Offer received:* one hop with smiling eyes.
  - *Agent submitted to Inbox:* glances at Inbox, which reads "3 from {agent}".
  - *Empty state:* rests with closed eyes.
- **Honesty:** it is an object, not an assistant. The persona is weak by design.

**Tuft (soft/fluffy, fits B).**
- **Look:** a dumpling shape with a static fuzzy edge and one tuft. Eyes are dots with a highlight. No mouth, no blush.
- **Idle:** the tuft sways, slow breathing, blinking.
- **Reactions:**
  - *Interview tomorrow:* the tuft stands up and a folded note appears.
  - *Offer received:* the fur puffs out once.
  - *Agent submitted:* a parcel drops in from off-frame and Tuft nudges it toward Inbox.
  - *Empty state:* curled up asleep.
- **Honesty:** it carries and points; it never writes or thinks. Risk: it can tip into cuteness, so the proportions must stay restrained.

**Drop (glossy liquid, fits C).**
- **Look:** a goo-filtered droplet with one specular highlight, a Luma `xs` shadow, and ellipse eyes floating inside.
- **Idle:** a slight wobble; the highlight follows the cursor.
- **Reactions:**
  - *Interview tomorrow:* goes still and rounder.
  - *Offer received:* one ripple ring.
  - *Agent submitted:* a droplet arrives from the screen edge and merges in.
  - *Empty state:* flattens into a puddle with eyes peeking out.
- **Honesty:** it must never pulse like a voice-assistant orb. It is also the most expensive concept to render (the goo filter needs a 60 fps check).

Pebble, Tuft and Drop are working labels. Mascot names are also the user's decision.

## 4. Recommendation (pending user approval)

**Carrel + A Field Notes + Pebble.**

- **Why:** Carrel names a private workspace without AI hype. Teal avoids both the Luma semantic colors and AI purple. A flat Pebble stays readable at 24 to 40px, is the cheapest to animate, and is the easiest to keep honest.
- **Trade-offs:** the name means little to Portuguese speakers, who may say "ka-HÉU". Teal is quieter than Clay. A flat mascot gives less delight.
- **Runner-up:** Senda + B Clay + Tuft. It is warmer and bilingual, but Clay sits close to error red.
- **Before deciding:** run formal trademark and domain checks, then render A, B and C at `/design/identity` in light and dark.
