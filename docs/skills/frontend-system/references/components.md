# Components, states and layout

A component is defined by its states, not by how it looks at rest. Design the four states first and the resting appearance mostly falls out.

## 1. The four states, plus three more

Hover, `:focus-visible`, active, disabled — on **every** interactive element. Then, wherever data arrives: loading, empty, error.

```css
:where(button, a, input, select, summary, [tabindex]):focus-visible {
  outline: 2px solid var(--color-accent); outline-offset: 2px;
}
```

- Focus is never removed without a replacement. Where an outline clips (inside a scroller) use `outline-offset: -2px`; where it reads poorly on a busy surface use a double ring: `box-shadow: 0 0 0 2px var(--bg-card), 0 0 0 4px var(--color-accent)`.
- Active is a 2% scale-down or a 1px shift, not a colour change, because a colour change at the moment of the click reads as a state, not as a press.
- Disabled drops opacity and removes the cursor, and must still be **readable** — a disabled control people cannot read is a dead end rather than a hint.

## 2. Anatomy

- **Nested radii:** outer = inner + padding.
- **Icons:** one set, one stroke width (1.5–1.75), 16px inline or 20px in navigation, optically centred in square hit areas: ≥ 32px in a compact density, ≥ 36px by default, ≥ 44px on touch.
- **Hit areas** are square and consistent; an icon button that is 28px in one bar and 40px in the next is the fastest way to look unfinished.
- **Numbers that change** use `font-variant-numeric: tabular-nums`, because proportional digits jitter the layout on every update.
- **One primary action per screen.** Everything else is ghost, outline or plain text.

## 3. Native controls: restyle, never replace outright

Keep the real element for keyboard, form and assistive-technology behaviour; style it, or wrap it and keep it in the accessibility tree.

| Control | Approach | The detail that matters |
|---|---|---|
| Checkbox / switch | Keep `<input type="checkbox">`, add `role="switch"` for a switch, draw the track with `::before` | Animate the knob with `transform`, never `left` |
| Range | Style the track and thumb; keep the input focusable | Put the focus ring on the thumb pseudo-element, and expose `aria-valuetext` so it reads "18 px", not "18" |
| Select | Either style the native element, or build a combobox and keep a synced visually-hidden `<select>` beside it | A custom listbox needs `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, full arrow/Home/End keys, typeahead, and Escape that stops propagation |
| Dialog | `role="dialog"` (or `alertdialog`), `aria-modal`, labelled by its heading | Move focus in on open, restore it on close, close on Escape and on scrim click |
| Tooltip | `role="tooltip"` + `aria-describedby` | If the trigger has no other name, the tooltip text must also become its `aria-label`, because an icon button with only a `title` is nameless when the tooltip is replaced |
| Animated number | Animate a visually-hidden-free copy | Put the final value in an `sr-only` span and mark the animating one `aria-hidden`, so screen readers hear the result, not the ticking |

## 4. Motion, in four layers

1. **A global switch.** Set the animation library's reduced-motion mode to follow the user, so every component inherits it.
2. **Per-component branching**, always the same shape: keep the opacity, drop the displacement.
   `initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}`
3. **A blanket CSS rule** for everything the library never sees — CSS animations, smooth scrolling, view transitions:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important; animation-iteration-count: 1 !important;
    transition-duration: .01ms !important; scroll-behavior: auto !important;
  }
}
```

4. **Targeted overrides** for what the blanket rule cannot fix: decorative layers get `display: none`, and transforms that would snap get `transform: none`.

Then give the most expensive effect a **user-facing toggle** of its own, independent of the OS setting — someone may want the interface still without telling their operating system they are motion-sensitive.

## 5. Empty, loading and error

- **Empty:** an icon, one line explaining what will appear here, and the action that fills it. Never an empty box.
- **Loading:** skeletons shaped like the real content, so nothing jumps when it arrives. A spinner over text is a placeholder for thinking about the problem.
- **Error:** what failed, in plain words, and the way to retry. No error codes without a sentence.
- **Partial:** when some data loads and some fails, show what you have and mark the gap.

## 6. Page skeletons

```
Marketing   [ nav ] [ hero: one headline, one action ] [ proof ] [ feature rows ] [ FAQ ] [ CTA ] [ footer ]
Dashboard   [ sidebar | topbar ] [ stat row ] [ chart + table ] [ detail drawer ]
Docs        [ nav | content (65–75ch) | page outline ]  — three columns, the middle one fixed-measure
Shop        [ nav ] [ filters | product grid ] [ product: gallery + buy box ] [ related ]
Reading     [ chrome ] [ one calm column ] [ chrome ]  — chrome hides, the column never moves
```

The shell for any of them: `width: min(<max>, calc(100% - <gutter>)); margin-inline: auto`, with fixed chrome owning a layout variable that content margins read, so hiding the chrome reflows nothing.

## 7. Responsive

- One phone breakpoint carries most of the work (≈ 767px), then a tablet (≈ 900px) and a wide one (≈ 1100px). Add a fourth only when something visibly breaks.
- **Stack, don't shrink.** Two columns become one; a sidebar becomes a drawer; a popover becomes a sheet. Scaling a desktop layout down produces 11px text and 24px targets.
- Only chips, tabs and wide tables scroll horizontally, each inside its own container (`overflow-x: auto` plus a `min-width` on the table, so columns stay readable instead of crushing). The page itself never does — check `document.documentElement.scrollWidth <= innerWidth` at 390px, because one wide table is the usual culprit.
- Touch targets ≥ 44px, and hover-only affordances go behind `@media (hover: hover)`.
- Container queries where a component must adapt to its slot rather than the viewport.

## 8. Accessibility gates

Before calling any screen done: contrast measured on the real background (§10 of `../SKILL.md`), a keyboard-only pass that reaches every action in a sensible order, landmarks and one `h1` per page, a visible focus ring everywhere, labels tied to inputs with `for`/`id`, and the layout still usable at 200% zoom.
