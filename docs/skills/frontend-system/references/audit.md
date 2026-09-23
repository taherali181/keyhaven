# Polish audit

Judge from screenshots and computed styles, never from source. Source is what you intended; pixels are what shipped.

## 1. Capture

Drive a real browser (Playwright, Puppeteer, or by hand) and save images somewhere throwaway — never into the project's test directories.

- **Every screen**, plus the states that only exist in use: a menu open, a dialog open, a form mid-error, a list while loading, a list with nothing in it.
- **Two widths:** 1440×900 and 390×844.
- **Every theme.** Set the stored preference before navigation rather than clicking through the UI, so the first paint is already correct.
- Keep the "before" images. Improvement is a comparison, not a feeling.

## 2. Machine checks first

Cheap, objective, and not arguable. Run these before scoring anything by eye.

Three traps first. Computed colours now come back as `oklch()` or `color()`, so a contrast check that parses the string with a number regex silently returns 1 for everything — convert instead by painting the colour into a 1×1 canvas and reading the pixel. A translucent fill has to be flattened against everything behind it before it is measured, or a 14%-alpha green pill under green text scores a perfect 1:1 and tells you nothing. And the target floor depends on the pointer and the density: 32px in a compact layout, 36px by default, 44px on a touchscreen — so a "failure" at 1440px is often a dense toolbar behaving as intended.

```js
// 0. Colour → rgb, whatever notation the browser reports
const ctx = document.createElement('canvas').getContext('2d');
const rgb = c => { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
// 1. No horizontal overflow
document.documentElement.scrollWidth <= innerWidth
// 2. Blur actually applied (source can lie; see surfaces.md §4)
getComputedStyle(el).backdropFilter !== 'none'
// 3. Type scale discipline: how many distinct sizes are on this screen?
new Set([...document.querySelectorAll('*')].map(n => getComputedStyle(n).fontSize)).size   // aim ≤ 6
// 4. Nothing below the legibility floor
[...document.querySelectorAll('*')].some(n => parseFloat(getComputedStyle(n).fontSize) < 11)  // want false
// 5. Touch targets on the phone width
[...document.querySelectorAll('button, a, [role="button"]')]
  .filter(n => { const r = n.getBoundingClientRect(); return r.width && r.height < 44; }).length
```

And in the repository: `grep -rE "#[0-9a-fA-F]{3,6}|rgba?\(" src --include=*.tsx --include=*.css | grep -v <theme-block-file>` should come back empty. Every hit is a token that was not used.

## 3. Score each screen, 0–2 per line

Anything below 2 is a fix item.

**Hierarchy**
- [ ] Within a second it is obvious what the screen is for and where to look first.
- [ ] One dominant element; everything else is visibly secondary.
- [ ] Exactly one primary action, with no competing filled buttons.

**Spacing and alignment**
- [ ] Spacing comes from one scale. Gaps between groups are clearly larger than gaps within them.
- [ ] Left edges align across sections. Nothing is "almost" aligned.
- [ ] Radii are consistent and nested. Icons sit optically centred in equal hit areas.

**Typography**
- [ ] At most four to six sizes on screen, all from the scale, none under 11px.
- [ ] Display faces are used for display only; UI text is the UI face; changing numbers are tabular.
- [ ] Prose sits at 45–80 characters per line.

**Colour and contrast**
- [ ] One accent, used for one meaning. Reserved colours keep their reservation.
- [ ] Muted text clears 4.5:1 **on the surface it actually sits on**, in every theme.
- [ ] The light theme is designed rather than inverted: softer shadows, its own ambient.

**Surfaces and depth**
- [ ] The depth ladder is legible: canvas < cards < panels < overlays, with different shadows.
- [ ] Nothing stacks border, heavy shadow and strong fill together.
- [ ] Translucent surfaces have something real behind them.

**Components and states**
- [ ] No unstyled native selects, ranges or checkboxes.
- [ ] Hover, focus-visible, active and disabled all exist and look deliberate.
- [ ] Empty, loading and error states exist and say something useful.

**Motion** (watch live; screenshots cannot show this)
- [ ] Entrances are under 250 ms and nothing waits on a delay before becoming visible.
- [ ] Indicators slide; overlays spring in and leave faster than they arrived.
- [ ] Nothing moves near an active caret, pointer or scroll.
- [ ] With reduced motion on, everything is still usable and nothing is stuck invisible.

**Responsive and accessibility**
- [ ] No horizontal scroll at 390px; touch targets ≥ 44px; fixed bars do not cover content.
- [ ] Keyboard alone reaches every action in a sensible order, with a visible ring throughout.
- [ ] Still usable at 200% zoom.

## 4. Output

A ranked list, worst first: `[screen] issue → fix (token or recipe)`. Fix the top items, re-capture, and put the before and after side by side. Then re-run whatever tests assert on class names or layout, because polish is exactly the kind of change that quietly breaks a selector.

## 5. Tells of a generic interface

- Tiny 9–10px uppercase labels scattered everywhere
- Every surface the same flat grey, and every neutral pure grey
- Thin borders on absolutely everything
- Random 13/17/19px paddings from nudging in the inspector
- The same shadow at every depth
- One accent doing five unrelated jobs
- Charts left at library defaults
- Emoji standing in for icons
- Everything centred, including text that should be ranged left
- No empty or loading states anywhere
- Dead animation classes that never had a library behind them
