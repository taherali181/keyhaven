# Surfaces and depth

Depth is a ladder, and each rung has exactly one mechanism. Pick the rung; never reach for an effect because a card "looks a bit flat".

## 1. The ladder

| Rung | Reads as | Elevation | What lives there |
|---|---|---|---|
| Canvas | The page itself | none | Background, ambient field |
| Sunken | A well cut into the page | `inset 0 1px 2px` | Inputs, tracks, code blocks |
| Raised | Sitting on the page | `--elev-1` | Cards, list rows, tiles |
| Floating | Hovering above content | `--elev-2` | Sidebars, sticky bars, drawers |
| Overlay | Above everything, with a scrim | `--elev-3` | Dialogs, popovers, menus, toasts |

Two rungs may share a fill, never a shadow. If two things at different depths cast the same shadow, the ladder collapses and the screen reads flat regardless of how many shadows are on it.

## 2. One recipe, four inputs

Ship this once. Chrome levels set the four variables; components never know which level is active.

```css
.surface {
  background: var(--surface-fill);
  border: var(--surface-border);
  border-radius: var(--r-md);
  box-shadow: var(--surface-shadow);
  backdrop-filter: var(--surface-blur);
}
```

| Chrome | Reads as | `--surface-fill` | `--surface-border` | `--surface-shadow` | `--surface-blur` |
|---|---|---|---|---|---|
| 0 flat | Depth from spacing and type alone | canvas, or ±4% lightness | `0 solid transparent` | `none` | `none` |
| 1 hairline | A drawn edge, no lift | one lightness step off canvas | `1px solid var(--color-border)` | `none`, or `--elev-1` on hover | `none` |
| 2 elevated | Solid cards that float | opaque `--bg-card` | `0 solid transparent` | `var(--elev-1)` | `none` |
| 3 glass | Translucent over a live field | `var(--glass-fill)` | `1px solid var(--glass-border)` | `inset 0 1px 0 var(--glass-highlight), var(--elev-2)` | `blur(var(--blur-md)) saturate(140%)` |

Variants are a second pair of variables, not a second class: a panel raises the blur and the elevation, a pill swaps the radius for `999px`, a popover takes `--elev-3`. Expose them as overridable slots so a call site can retune one instance:

```css
.surface { --surface-fill: var(--glass-fill); --surface-blur: blur(var(--blur-md)) saturate(140%); }
.surface.is-panel   { --surface-blur: blur(var(--blur-lg)) saturate(165%); box-shadow: inset 0 1px 0 var(--glass-highlight), var(--elev-2); border-radius: var(--r-lg); }
.surface.is-pill    { border-radius: 999px; --surface-fill: var(--glass-fill-strong); }
.surface.is-overlay { --surface-blur: blur(var(--blur-lg)); box-shadow: inset 0 1px 0 var(--glass-highlight), var(--elev-3); }
```

## 3. Chrome 3 has a prerequisite

**Glass only works when something is behind it.** Over a flat fill it is just a lighter box with a border — worse than chrome 2, and more expensive. Before choosing chrome 3, build the field: photography, a real scrolling page beneath, or an ambient wash.

An ambient wash is cheapest as **static radial gradients painted once**, not animated blobs. The motion of a blurred full-screen layer costs a repaint every frame and buys very little:

```css
.ambient {
  position: fixed; inset: 0; z-index: -10; pointer-events: none;
  background:
    radial-gradient(60vmax 60vmax at 6% 2%,   color-mix(in oklab, var(--color-accent-secondary) calc(var(--ambient-opacity) * 90%), transparent), transparent 70%),
    radial-gradient(56vmax 56vmax at 98% 100%, color-mix(in oklab, var(--color-highlight) calc(var(--ambient-opacity) * 45%), transparent), transparent 70%),
    radial-gradient(120% 80% at 50% -10%,      color-mix(in oklab, var(--color-accent) 10%, transparent), transparent 60%),
    var(--bg-primary);
}
:root { --ambient-opacity: .34; }          /* light themes want less: ~.28 */
```

If the design truly needs movement, animate `transform` on a couple of blurred elements and gate it behind an explicit user setting — it is the single most expensive thing on the page.

## 4. Gates

- **At most four live `backdrop-filter` elements on screen.** Each one is a separate composited pass. A long list of glass cards drops the blur and keeps the translucent fill.
- **Never nest a blurred surface inside another**, because the inner one re-blurs an already blurred layer for no visual gain and double the cost.
- **Verify the computed style, not the source.** Some CSS pipelines collapse a `backdrop-filter` and `-webkit-backdrop-filter` pair into whichever came last; if that is the prefixed one, current Chrome ignores it and you get no blur and no error. Write the unprefixed property alone, let the build add prefixes, and check `getComputedStyle(el).backdropFilter` in the browser.
- **Always ship the opaque fallback**, because a translucent fill over an unsupported blur is unreadable:

```css
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .surface { --surface-fill: var(--bg-card); }
}
```

- **Contrast is measured at the worst point** — over the brightest part of whatever sits behind the glass, not over the average.

## 5. Dark is not inverted light

Each rung shifts differently between schemes, which is why a single inverted palette always looks grey:

- **Light:** depth comes mostly from shadow. Surfaces stay near-white; shadows are soft, tinted toward the brand's darkest neutral, and roughly a third of the alpha they have in dark. Pure black shadows on white read as dirt.
- **Dark:** depth comes mostly from lightness. Each rung lifts 3–6% in lightness; shadows deepen but do most of their work as a contact edge. A raised card that is the same colour as the canvas with only a shadow will disappear.
- The top highlight (`inset 0 1px 0`) is nearly invisible in dark (≈ 6% white) and strong in light (≈ 70% white), because in light themes it is the edge catching the page, not a rim light.

## 6. Reaching for the right rung

Content that is being read or edited sits on the **calmest surface available** — chrome 0 or 1, or a near-opaque field if the design is glass elsewhere. Frame someone's work with translucency; never put it underneath, because legibility beats atmosphere every time and the loss is invisible in a screenshot but obvious after ten minutes of reading.
