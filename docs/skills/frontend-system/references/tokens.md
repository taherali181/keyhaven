# Tokens and theming

Tokens are the interface between design and code. Components name a role (`--bg-card`), never a colour (`#1d241f`), so a new brand, a light mode or a whole reskin is a change in one block.

## 1. The contract

Six groups. Keep the names; change the values per project.

| Group | Names | Notes |
|---|---|---|
| Canvas & text | `--bg-primary`, `--bg-secondary`, `--bg-card`, `--text-primary`, `--text-secondary`, `--text-muted` | Three surfaces and three text weights is enough for most sites |
| Meaning | `--color-accent`, `--color-accent-secondary`, `--color-success`, `--color-danger`, `--color-warning`, `--color-border`, `--color-highlight` | One accent. A second "special" colour is allowed only for a reserved meaning |
| Translucency | `--glass-fill`, `--glass-fill-strong`, `--glass-fill-panel`, `--glass-border`, `--glass-highlight`, `--glow-accent` | Only if the design uses translucency; drop the group otherwise |
| Form | `--r-xs 6px`, `--r-sm 10px`, `--r-md 16px`, `--r-lg 22px`, `--elev-1..3`, `--blur-sm 8px`, `--blur-md 16px`, `--blur-lg 28px` | Four radii, three elevations, three blurs. Pills use a literal `999px` |
| Surface | `--surface-fill`, `--surface-border`, `--surface-shadow`, `--surface-blur` | The four inputs of the one container recipe; a chrome level is just these four values (`surfaces.md`) |
| Motion | `--dur-fast 140ms`, `--dur-base 240ms`, `--dur-slow 480ms`, `--ease-out`, `--ease-spring` | See `../SKILL.md` §4 |
| Layout | `--chrome-space`, `--content-max`, `--gutter`, `--type-scale` | Whatever the shell needs, declared once |

Elevation reads as real light when each step is **two shadows**: a tight contact shadow plus a wide diffuse one, with the spread growing faster than the opacity.

```css
--elev-1: 0 1px 2px rgb(0 0 0 / .2),  0 6px 18px -8px rgb(0 0 0 / .35);
--elev-2: 0 2px 6px rgb(0 0 0 / .18), 0 18px 40px -14px rgb(0 0 0 / .5);
--elev-3: 0 6px 14px rgb(0 0 0 / .2), 0 36px 80px -20px rgb(0 0 0 / .65);
```

In a light theme, reuse the same geometry with roughly a third of the alpha and tint the shadow toward the brand's darkest neutral instead of pure black — black shadows on white look like dirt.

## 2. Where tokens live

```css
:root, :root[data-theme="<default>"] { /* seeds and palette */ }
:root[data-theme="<alt>"]            { /* the other palette */ }
:root                                { /* theme-independent: radii, blur, motion, layout */ }
```

Raw hex appears **only** in those theme blocks. A component containing `#fff` or `rgb(0 0 0 / .13)` is a bug: it will not follow the theme.

## 3. Derive a palette from three seeds

Hand-picking twenty colours per theme does not scale, and the twentieth is always slightly wrong. Take three seeds — `background`, `text`, `accent` — and mix the rest. `color-mix` does the work in the browser, so a theme is data, not a stylesheet.

```js
const channels = hex => { let h = hex.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
const luminance = hex => channels(hex).map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);

/** Above this the theme is treated as light. 0.35, not 0.5: mid-tones read better with dark-theme treatment. */
export const isLight = hex => luminance(hex) > 0.35;
export const contrastRatio = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05); };

export function paletteFrom({ background, text, accent }) {
  const light = isLight(background);
  const mix = (a, weight, b) => `color-mix(in srgb, ${a} ${weight}%, ${b})`;
  return {
    '--bg-primary': background,
    '--bg-secondary': light ? mix(background, 94, text) : mix(background, 80, '#000'),
    '--bg-card':      light ? mix(background, 70, '#fff') : mix(background, 94, text),
    '--text-primary': text,
    '--text-secondary': mix(text, 70, background),
    '--text-muted':     mix(text, light ? 62 : 56, background),
    '--color-accent': accent,
    '--color-accent-secondary': mix(accent, 62, background),
    '--color-border':    mix(text, 12, background),
    '--color-highlight': mix(text, 7, background),
    // Danger stays red whatever the accent is, because meaning outranks harmony.
    '--color-danger': light ? '#a44f45' : '#d98578',
    '--glass-fill':      `color-mix(in srgb, ${light ? mix(background, 70, '#fff') : background} 55%, transparent)`,
    '--glass-border':    `color-mix(in srgb, ${text} ${light ? 10 : 9}%, transparent)`,
    '--glass-highlight': light ? 'rgb(255 255 255 / .7)' : 'rgb(255 255 255 / .06)',
    '--glow-accent':     `color-mix(in srgb, ${accent} ${light ? 22 : 30}%, transparent)`,
    colorScheme: light ? 'light' : 'dark'
  };
}
```

Two rules keep derived themes honest:

- **Check, don't hope.** After deriving, assert `contrastRatio(text, background) >= 7` and `contrastRatio(mutedResolved, background) >= 4.5`. Muted text is where derived palettes fail first.
- **Semantic colours are not derived, and they are re-tuned per scheme.** Danger, success and warning are fixed values, because a derived "danger" drifts toward the accent and stops meaning danger. Give each scheme its own lightness: a green picked for a near-black canvas lands around 2:1 on a white card — legible-looking in the dark mock, unreadable in the light one. Check every status colour on the surface it sits on, in both schemes.
- **Any colour used as a background needs a foreground token beside it.** `--on-accent` is the text on a filled accent button, and it flips per scheme: dark ink on a bright accent in a dark theme, near-white on the same accent darkened for a light theme. Without one, the button inherits a colour chosen for the page and quietly lands near 3.8:1 in whichever scheme you looked at less.

## 4. Applying a theme

Three hooks, each with a job:

- `data-theme="<id>"` on `<html>` — the selector other CSS can key off.
- `data-theme-scheme="light|dark"` — the "am I light?" question answered once, for rules that differ structurally (shadow tints, image treatments).
- Inline custom properties on `<html>` for derived palettes; hard-coded themes can live in the stylesheet instead and set no inline vars at all.

Keep the list of property names you set, and remove them before applying the next theme — otherwise a theme that omits one property inherits it from the last.

**Server-rendered sites need a pre-paint script**, or the first frame flashes the default theme:

```html
<script>
(() => { const root = document.documentElement;
  try { const saved = JSON.parse(localStorage.getItem('<app>-settings') || '{}');
    const vars = THEMES[saved.theme] || {};                       // serialized at build time
    root.dataset.theme = saved.theme || '<default>';
    root.dataset.themeScheme = vars.colorScheme || '<default-scheme>';
    for (const [k, v] of Object.entries(vars)) k === 'colorScheme'
      ? root.style.colorScheme = v : root.style.setProperty(k, v);
  } catch { root.dataset.theme = '<default>'; }
})();
</script>
```

It runs while the HTML parses, before the first paint. In React, mark `<html suppressHydrationWarning>`, because the script mutates the element the server rendered.

Set `color-scheme` too: it is what makes native scrollbars, form controls and the browser's own UI match the theme.

## 5. Tailwind v4 bridge (skip if not using Tailwind)

```css
@import "tailwindcss";
@theme inline {
  --color-canvas: var(--bg-primary);  --color-card: var(--bg-card);
  --color-fg: var(--text-primary);    --color-muted: var(--text-muted);
  --color-brand: var(--color-accent); --color-line: var(--color-border);
  --font-ui: var(--font-interface);   --font-num: var(--font-mono);
}
```

Components then write `bg-card text-muted border-line` instead of `bg-[var(--bg-card)]`.

> **Never let a theme name equal the raw variable it points at.** `--color-accent: var(--color-accent)` emits a self-referencing declaration on `:root`, the value silently becomes invalid, and nothing errors. Keep the bridge names distinct (`--color-brand` → `var(--color-accent)`).

Do not override Tailwind's own utility classes globally (`.rounded-xl { border-radius: 10px }`). It makes every utility in the codebase lie about what it does.

## 6. Per-area overrides

When one area needs its own typography or density (a reading view, an embedded editor), keep one **base** area and store the others as a patch:

```ts
const settingsFor = (settings, area) =>
  area === BASE ? settings : { ...settings, ...defaults[area], ...(settings.areaPrefs?.[area] ?? {}) };
```

Three layers — global, area default, user override — and a write helper that routes a change to the right layer. Theme, colour and motion stay global; only typography and density vary by area, because a site whose colours change per route feels broken rather than customised.
