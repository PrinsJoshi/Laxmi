# Design notes

## Look & feel - "emerald glass"

Frosted-glass panels floating over a soft emerald / olive "aurora", thin light borders, large rounded corners, pill buttons
and light-weight geometric type. It follows the two reference images supplied by the owner (night photo with a glass
card; muted sage-green glass card).

- **Font:** *Outfit* (variable, self-hosted by `next/font`) for everything. Headings are weight 300, body 350, buttons and
  labels 500-600. One family keeps the page calm.
- **Night:** deep green-black `#07110D` with emerald glow, olive highlight, white glass at 6-11% opacity.
- **Day:** misty sage `#C6D8CE` with milky glass at 32-62% opacity and dark-green text. (The second reference image is a
  mid-tone sage; it was lightened for the day theme because white text on mid-tone green cannot reach AA contrast.)
- **Accent:** lime-olive (`--tint`, `--glow`) taken from the warm highlights in the night photo. The old copper accent is gone.
- **Hero:** the photo is full-screen and edge-to-edge (`100svh`); the header floats on top of it and becomes a glass bar
  once you scroll. Service pages use the same pattern. A dark glass "At a glance" card sits on the photo (large screens).
- **Moving headline:** on the home hero the three headline lines wipe in left-to-right one after another, hold, wipe out
  the same way and loop (8s). With "reduce motion" there is no animation: the headline is simply shown.
- **Glass utilities** (`src/app/globals.css`): `glass` (cards), `glass-strong` (header, sheets, dialogs, menus, sticky
  bars - more opaque), `glass-dark` (always-dark glass for panels on photos), `.on-photo` (night colours for anything
  that sits directly on a photo, e.g. the transparent header). `.card-surface` = `glass` + `rounded-3xl`.
- **Background:** a fixed layer (`--aurora`, five radial gradients + faint film grain) so glass panels slide over colour
  while you scroll. Browsers without `backdrop-filter` get a nearly solid fill instead.
- **Performance:** blur is 14px on phones and 20-28px on larger screens, and only on a few large surfaces (cards, header,
  dialogs, bottom bars); photo cards and list rows do not blur.

## Eye comfort

- **No pure white or pure black anywhere.** Day background is sage `#C6D8CE`, night is `#07110D`; text is `#0F231A` / `#E8F0EB`.
- Glass keeps contrast low-glare: no bright white panels in the dark theme, no dark slabs in the light theme.
- The theme follows the phone/computer setting by default, can be switched with the sun/moon button, is remembered, and is
  applied *before* first paint (no flash of the wrong theme).
- Motion is gentle and disabled for people who set "reduce motion".

## Palette (CSS variables in `src/app/globals.css`)

| Token | Day | Night |
| --- | --- | --- |
| background | `#C6D8CE` | `#07110D` |
| card (glass fill) | white 50% | white 6% |
| foreground | `#0F231A` | `#E8F0EB` |
| muted text | `#2C443A` | `#BCCBC3` |
| primary (buttons) | `#1B5841` | `#3AA57C` |
| accent text (`tint-text`) | `#26431F` | `#D3E4A2` |
| glow button (CTA) | `#D2E6A6` (both) | `#D2E6A6` |
| form border | `#4F7060` | `#94A79D` |
| success / warning / info / error | `#114A2B` / `#4F3300` / `#0F3D56` / `#7C1E18` | `#7FE0A6` / `#F2C76D` / `#8FD2F0` / `#FFB4AB` |

## Accessibility (WCAG 2.2 AA)

Glass is translucent, so a colour pair cannot be judged alone. `npm run contrast` (`scripts/check-contrast.mjs`) reads the
tokens, paints the aurora on a pixel grid for several screen sizes, finds the **worst real backdrop** (brightest in night,
darkest in day), lays every glass surface on it and measures every text colour (4.5:1), form borders (3:1), button labels
and text on dark photo glass. **All pairs pass.** Re-run it after changing any colour.

Other measures: every control is keyboard reachable with a visible focus ring; touch targets are at least 44px;
status is always icon + text, never colour alone; forms have labels, inline errors (`role="alert"`) and
`aria-describedby`; the booking wizard moves focus to each step's heading; the date picker is a proper radio group;
text over photos always sits on a scrim or dark glass; "Skip to content" link; semantic landmarks.

## Performance

Photos are pre-converted to WebP at the exact desktop and mobile sizes (`npm run assets`) and served through `next/image`
with art direction (different crops for phone and laptop), responsive `sizes` and lazy loading below the fold. Public
pages are prerendered with Cache Components and only the live parts (availability, bookings) are dynamic. Fonts are
self-hosted by `next/font`. No third-party scripts or analytics.
