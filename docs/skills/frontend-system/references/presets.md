# Aesthetic presets

A preset is one block of token values. Swapping it changes the look and nothing else, because no component reads anything but tokens. Five ship here; a sixth is **derived**, not invented (§7), and most "new brand" requests need new hue inputs rather than a new preset.

## 1. How a preset is applied

Every preset starts from three inputs and tints its neutrals with the brand hue. Pure grey is the loudest "default template" signal there is.

```css
:root {
  --h-brand: 145;  --c-brand: .06;     /* the one accent */
  --h-second: 70;  --c-second: .11;    /* reserved highlight — or unset */
  --h-neutral: 150;                    /* neutrals carry the brand hue at chroma .012–.03 */
}
```

Write colours in OKLCH so a ramp is arithmetic: hold hue and chroma, step lightness. Convert to hex only if a browser target demands it.

```css
--bg-primary:   oklch(.18 .012 var(--h-neutral));
--bg-card:      oklch(.22 .014 var(--h-neutral));
--text-primary: oklch(.95 .008 var(--h-neutral));
--text-muted:   oklch(.68 .012 var(--h-neutral));
--color-accent: oklch(.74 var(--c-brand) var(--h-brand));
```

## 2. calm-glass

Tinted near-black canvas, one low-chroma accent, one warm highlight reserved for moments (a personal best, a caret, a "new" badge), translucent panels over an ambient field.

| | |
|---|---|
| Palette | Canvas `L .18`, surfaces `+.04`, accent `L .74 C .06`, highlight `L .82 C .11` |
| Surfaces | Chrome 3 over a static ambient wash; near-opaque field under any long text |
| Type | Display serif + reading serif + UI sans + tabular mono |
| Form | `--r-md 16px`, `--r-lg 22px`; layered two-part shadows |
| Motion | Tier 2–3, expo easing, ambient drift only behind a user setting |
| Choose when | Focus tools, reading apps, premium dark-first consumer products |

*Reference instance: `--h-brand: 145` (sage), `--h-second: 70` (brass). At `--h-brand: 265` the same preset is a violet reading app, with no other edit.*

## 3. editorial-paper

Warm off-white, ink text, a single ink-adjacent accent. Structure comes from rules, margins and type — not from boxes.

| | |
|---|---|
| Palette | Canvas `oklch(.96 .012 85)`, text `oklch(.22 .02 60)`, accent a deep ink tone |
| Surfaces | Chrome 0–1; hairlines and whitespace instead of cards |
| Type | Serif display + serif body + one sans for chrome; measure 65–75 ch |
| Form | `--r-xs 4px`, `--r-sm 8px`; no shadows at all |
| Motion | Tier 1 |
| Choose when | Docs, long-form, blogs, research, journalism |

## 4. precision-console

High-contrast neutrals, one saturated accent, explicit status and data ramps. Information density is the aesthetic.

| | |
|---|---|
| Palette | Neutral ramp at chroma ≤ .02, accent `C .16+`, status set (success/warning/danger/info), separate categorical ramp for charts |
| Surfaces | Chrome 1; borders do the work, shadows almost absent |
| Type | UI sans + tabular mono. No serif anywhere |
| Form | `--r-xs 4px`, `--r-sm 6px` |
| Motion | Tier 1; indicator slides and number transitions only |
| Choose when | Dashboards, admin, developer tools, monitoring |

## 5. soft-product

A light and dark pair built from one brand hue, neutrals tinted with it, solid cards with soft layered shadows. The safe, modern default.

| | |
|---|---|
| Palette | Light canvas `L .98`, dark canvas `L .16`; one accent at `C .10–.14`; neutrals at `C .015` |
| Surfaces | Chrome 2 both schemes |
| Type | Sans display + sans body + mono for data |
| Form | `--r-sm 10px`, `--r-md 16px` |
| Motion | Tier 2, soft springs |
| Choose when | SaaS with a marketing site, shops, anything general — **and whenever the answer is unclear** |

## 6. bold-contrast

Near-black and near-white, one vivid accent used at large scale, sections colour-blocked rather than carded.

| | |
|---|---|
| Palette | Two extremes plus one accent at `C .18+`; no mid-tones |
| Surfaces | Chrome 0; colour fields separate sections |
| Type | Oversized grotesque display + neutral body; display may exceed `clamp(3rem, 8vw, 6rem)` |
| Form | `--r-xs 0`, `--r-sm 4px` |
| Motion | Tier 3, scroll reveals |
| Choose when | Agencies, launches, portfolios, campaigns |

## 7. Derive a preset from a reference

1. **Screenshot the whole page**, not the logo. A logo gives hue; only a page gives the distribution of values, which is what actually makes a look.
2. **Sample 6–8 colours and sort by screen area, not by saturation.** The largest area is the canvas. The accent is usually under 3% of the pixels.
3. **Convert to OKLCH.** Fix the canvas lightness, then build surface steps by moving lightness ±3–6%. Never stack opacity to make steps: alpha layers muddy each other and break over images.
4. **Accent = the highest-chroma sample that clears 4.5:1 on the canvas.** If it does not clear, keep the hue and move lightness until it does. The next most distinct hue becomes the reserved highlight — or gets dropped. Two competing accents is the most common way a derived palette dies.
5. **Tint the neutrals** with the brand hue at chroma .012–.03.
6. **Read chrome level, radius and the number of type families straight off the screenshot.** More than two families almost always means two plus a mono.

Then write the token block, run the contrast gate from `tokens.md` §3, and render a six-swatch strip — canvas, surface, border, text, muted, accent — before using it anywhere. Derive a genuinely new preset only when the *surface mechanism* differs from all five above.

## 8. Preset × site type

| | Marketing | Dashboard | Docs | Shop | Reading | Tool |
|---|---|---|---|---|---|---|
| calm-glass | ✓ | — | **no** | — | ✓ | ✓ |
| editorial-paper | ✓ | — | ✓ | — | ✓ | — |
| precision-console | — | ✓ | ✓ | — | — | ✓ |
| soft-product | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| bold-contrast | ✓ | **no** | — | ✓ | — | — |

Two combinations to refuse outright: **bold-contrast on a dashboard**, because oversized type and colour blocks destroy the density the work needs — use precision-console. **calm-glass on a docs site**, because translucency under long prose costs legibility for atmosphere nobody reading documentation wants — use editorial-paper.
