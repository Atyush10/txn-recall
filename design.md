# Design: Recall

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: Map / Diagram (`/`); app screen (`/app`); form screens (auth); long document (privacy, terms, contact)
- Theme: Dusk (deal 1/3), dials fog / periwinkle-apricot / glass
- Axes: dark/grotesk-sans/cool · posture: committed

## Tokens
`src/app/tokens.css` is the source of truth; `src/app/globals.css` maps Recall's Tailwind names onto it. The roles:
```css
:root {
  --color-paper: oklch(17.5% 0.014 268);  --color-paper-2: oklch(21% 0.016 268);  --color-paper-3: oklch(25% 0.017 268);
  --color-ink: oklch(96% 0.006 75);  --color-ink-2: oklch(85% 0.010 262);  --color-muted: oklch(70% 0.016 262);  --color-rule: oklch(30% 0.016 266);
  --color-accent: oklch(77% 0.10 274);  --color-accent-ink: oklch(19% 0.035 274);  --color-focus: oklch(80% 0.10 274);
  --color-accent-2: oklch(83% 0.095 62);  /* apricot: the second signal */
  --font-display: Wix Madefor Display 500 (self-hosted via next/font);  --font-body: Wix Madefor Text 400/500/600;
  --radius-card: 18px;  --radius-inner: 10px;  --radius-pill: 999px;  --rule-hair: 1px;
}
```
The spacing, type scale, easings and durations are the scaffold's, in `tokens.css`.

### Tailwind names (use these in components)
`bg` paper · `surface` paper-2 · `surface-2` paper-3 · `line` rule · `ink`, `ink-2`, `muted` · `brand` periwinkle (accent), `brand-ink`, `brand-hi`, `brand-soft` · `good` = periwinkle (done, matched, on) · `warn` = apricot (open, waiting, owed) · `bad` = error red, for errors and destructive actions only, never a debit.
Spacing utilities stay on the scale: 1 (4px), 2 (8), 3 (12), 4 (16), 6 (24), 10 (40), 16 (64), 24 (96). Radii: `rounded-[var(--radius-card)]`, `rounded-[var(--radius-inner)]`, `rounded-full`.

## Rules every screen keeps
- Two signals only: periwinkle is done/matched/on/focused; apricot is open/waiting. Neither is a large fill. Credits and debits are plain ink.
- Categories and states are words, never emoji (30a); no middle-dot meta strings and no arrows glued to labels (63); no uppercase or tracked labels (67); no eyebrows (54).
- One containment layer: never a card inside a card (4). Rows, lists and one ruled tally carry figures, never a grid of stat tiles.
- Every region that loads data shows loading, empty, error and full where the app has logic for them.

## Controls
- Primary: periwinkle pill (`Button` variant primary), accent-ink text, light inset top edge; hover `brand-hi`.
- Secondary: ghost pill, hairline border, light at 4%. Danger: outlined in error red.
- Heights: 48px on marketing and auth forms (`size="lg"`), 36 to 40px in the app with a 44px hit target.
- Fields: edge in `muted`, fill `bg`, focus as an inset outline, `size_="lg"` (48px) on auth forms.

## Surfaces
- Glass (`.glass`) only over the hero photograph; slate cards (`Card`) everywhere else; bone wells for a light surface, once.

## Motion
- Character: calm. `transform` and `opacity` only; `--dur-micro`/`--dur-short`; one reveal at most on the landing; under reduced motion everything ends at once.

## Exports
`src/app/tokens.css`, consumed by Tailwind v4 through `@theme inline` in `src/app/globals.css`.
