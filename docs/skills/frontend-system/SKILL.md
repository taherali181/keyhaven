---
name: frontend-system
description: A method for building a coherent frontend on any kind of site: intake questions, dials for density, motion and surface depth, a CSS custom-property token contract, five swappable aesthetic presets, an accessible control kit, page skeletons and a screenshot polish audit. Use when starting a site or app UI, setting up tokens, theming or dark mode, choosing colours, spacing, radii, shadows or motion, adapting a look to a marketing site, dashboard, docs site, shop or reading app, or when asked to design, restyle, modernize, polish or unify an interface that looks generic.
argument-hint: [site type or screen, e.g. "dashboard" | "landing" | "audit"]
---

# Frontend System

Coherence comes from making few decisions and applying them everywhere. So: **every visual decision becomes a token, every component reads tokens only, and the look is a preset you swap.** A site's identity then has two independent axes — the **site type** sets its shape (density, rhythm, motion budget), the **preset** sets its look (palette, surfaces, type) — and both resolve into values for the same forty-odd custom properties. No component ever branches on either.

Load next as you need it: `references/tokens.md` when writing the stylesheet · `references/presets.md` when choosing or deriving a look · `references/surfaces.md` when building any container · `references/components.md` when building controls and pages · `references/audit.md` when reviewing finished work. For charts, use the `dataviz` skill instead of inventing one here.

## Step 1: Intake

Ask these, but never block on them. If an answer doesn't come, infer it from the project — an existing `:root` block, the fonts already loaded, the shape of the pages — and state each assumption in one line before you start.

1. **What kind of site is this?** Marketing, dashboard, docs, shop, content/reading, or tool.
2. **Two words for how it should feel**, plus any reference: a URL, a screenshot, a logo, an existing stylesheet.
3. **Themes:** light only, dark only, or both — and switched by the user or by the system?
4. **Constraints:** framework and styling layer; names that must survive; the oldest browser that matters; AA or AAA; any selectors locked by tests.
5. **Scope:** the whole site or one screen; greenfield or retrofit.

## Step 2: Set the dials

| Site type | Density | Scale ratio | Motion tier | Chrome | Colour strategy |
|---|---|---|---|---|---|
| Marketing / landing | Roomy | 1.333 | 3 | 2–3 | Accent + highlight; large colour fields allowed |
| Dashboard / analytics | Compact | 1.125 | 1 | 1 | One accent, a status set, a data ramp |
| Docs / reference | Default, prose-first | 1.2 | 1 | 0–1 | One accent; syntax palette kept separate |
| Shop / catalogue | Default | 1.25 | 2 | 1–2 | Neutral chrome; the photography carries the colour |
| Content / reading | Roomy vertically, narrow measure | 1.25 | 2 | 1–2 | One accent, one reserved highlight |
| Tool / editor | Compact | 1.125 | 1 | 1 | One accent, status colours only |

**Density resolves to numbers**, so the dial never stays a vibe:

| Density | Space step | Body size | Control height | Section gap | Content width |
|---|---|---|---|---|---|
| Compact | 4px | 14px | 32px | 24–32px | 1200–1440px |
| Default | 4px | 15–16px | 36–40px | 40–56px | 960–1120px |
| Roomy | 8px rhythm | 17–18px | 44–48px | 80–120px | 680–780px prose, 1120px shell |

**Motion tier sets the budget**, and tier 0 is exactly what `prefers-reduced-motion` collapses to — the same tokens, no special cases:

| Tier | Ships | Entrance budget |
|---|---|---|
| 0 | Focus rings and instant state changes | 0 ms |
| 1 | Hover, press and focus ≤ 150 ms; sliding active indicators | No page entrances |
| 2 | Plus fade-rise entrances ≤ 250 ms, staggers of ≤ 12 items, overlay springs | ≤ 400 ms to settled |
| 3 | Plus scroll reveals, hero choreography, ambient drift | ≤ 700 ms above the fold |

**Chrome is the depth dial** — 0 flat, 1 hairline, 2 elevated, 3 glass. One `.surface` recipe reads four tokens (`--surface-fill`, `--surface-border`, `--surface-shadow`, `--surface-blur`), and a chrome level is just those four values, so the whole site changes depth without a component edit. The values, and the rule that **glass needs something behind it**, are in `references/surfaces.md`.

## Step 3: Pick a preset

*calm-glass* — tinted near-black, low-chroma accent, translucent panels over an ambient field. Focus tools, reading apps, premium dark-first products.
*editorial-paper* — warm off-white, ink text, rules and margins instead of boxes. Docs, long-form, journalism.
*precision-console* — high-contrast neutrals, one saturated accent, explicit status and data ramps. Dashboards, admin, developer tools.
*soft-product* — a light/dark pair, one brand hue, neutrals tinted with it, solid cards. SaaS, shops, general product. **Default when unsure.**
*bold-contrast* — near-black and near-white, one vivid accent at large scale, colour-blocked sections. Agencies, launches, portfolios.

Each is one block of token values parameterised by hue and chroma, so the same preset in another brand's colours is a three-number change. Full blocks, the compatibility table and the recipe for deriving your own from a reference page: `references/presets.md`.

## Step 4: Write the token layer once

In a retrofit, **read before you write**: grep the project's existing `:root` declarations and reconcile them with the contract first. Otherwise start from the groups in `references/tokens.md` — canvas and text, meaning, translucency, form, motion, layout — with raw colour values appearing only inside theme blocks and nowhere else in the codebase.

## Step 5: Build outward, one layer at a time

Canvas → surfaces → type → components → motion. Finish a layer before starting the next, because every layer above reads the one below; jumping ahead is how a project ends up with six card styles. Typography carries at most four roles — display, body, UI, numeric — on a fluid scale generated from the ratio in Step 2, with nothing below 11px.

## Step 6: Audit

Two themes × two widths × every screen, scored and fixed from the pixels, not from the source. `references/audit.md`.

## Guardrails

1. No component file contains a hex, an rgb or a px shadow, because the second place a value lives is where drift begins.
2. One accent. A second colour is reserved for one named meaning and never competes as a call to action, because two accents mean no accent.
3. Never stack a border, a heavy shadow and a strong fill on one element. Pick two, because all three read as a template.
4. Radii nest: outer = inner + padding, because mismatched corners are the most visible amateur tell at a glance.
5. One primary action per screen, because a second filled button makes the first invisible.
6. Every interactive element ships hover, `:focus-visible`, active and disabled, because a three-state component feels broken on the fourth.
7. Animate only `transform`, `opacity`, `filter` and `clip-path`, because everything else runs layout on the main thread.
8. Nothing moves near an active caret, pointer or scroll, because motion under someone's work reads as a bug, not as polish.
9. Dark is designed, not inverted — softer shadows, lower ambient, lifted surfaces — because an inverted light theme always looks grey and flat.
10. Contrast is checked on the surface the text actually sits on, including over imagery and translucency: ≥ 4.5:1 body, ≥ 3:1 large.

## These names are the contract

This skill owns the token names; a project that uses different ones writes a single adapter block at the top of its stylesheet rather than forking the method. Nothing here names a file, a component, a package or a version, so nothing here can be falsified by someone else's commit. Where a project's shipped code and this document disagree about that project, the code wins.
