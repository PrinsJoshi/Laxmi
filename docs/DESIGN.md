# Design notes

## Look & feel

A calm, premium barbershop feel taken from the logo: **deep forest green** and **warm copper**, on warm off-white (day)
or green-tinted charcoal (night). Headings use *DM Serif Display*, body text *DM Sans*. Photography carries the energy;
the UI stays quiet so it never tires the eyes.

## Eye comfort

- **No pure white or pure black anywhere.** Day background is warm paper `#F6F3EC` (not `#FFF`); night background is
  `#0F1512` (not `#000`) with off-white text `#E9E5DB`. This avoids glare and halation, especially in the dark.
- **Night mode is softened, not inverted:** surfaces step up in lightness (`#0F1512` -> `#151D19` -> `#1A231F`) instead of
  using hard borders, accent colours are lighter and less saturated than in day mode, and the embedded map is dimmed.
- The theme follows the phone/computer setting by default, can be switched with the sun/moon button, is remembered, and is
  applied *before* first paint (no flash of the wrong theme).
- Motion is gentle and disabled for people who set "reduce motion".

## Palette (CSS variables in `src/app/globals.css`)

| Token | Day | Night |
| --- | --- | --- |
| background | `#F6F3EC` | `#0F1512` |
| card | `#FDFBF7` | `#151D19` |
| foreground | `#1E2A25` | `#E9E5DB` |
| muted text | `#5B665F` | `#9FAAA3` |
| primary (buttons) | `#1F4D3B` | `#2B7556` |
| copper (decoration) | `#B5703F` | `#D49A6A` |
| copper-text (readable accent) | `#8A5126` | `#DDA676` |
| input border | `#9A927D` | `#5A6A61` |
| success / warning / info / error | `#2B6B45` / `#8A5A00` / `#25566F` / `#B3382C` | `#6FCB92` / `#E3B04B` / `#7CC0E0` / `#EE8279` |

## Accessibility (WCAG 2.2 AA)

Measured contrast ratios (text needs 4.5:1, form-field borders 3:1):

| Pair | Day | Night |
| --- | --- | --- |
| text on background | 13.4 | 14.7 |
| text on card | 14.4 | 13.7 |
| muted text on background | 5.4 | 7.7 |
| button text on primary | 8.7 | 4.9 |
| copper accent text on background | 5.8 | 8.6 |
| error text on background | 5.4 | 7.1 |
| form field border | 3.0 | 3.0 |

Other measures: every control is keyboard reachable with a visible focus ring; touch targets are at least 44px;
status is always icon + text, never colour alone; forms have labels, inline errors (`role="alert"`) and
`aria-describedby`; the booking wizard moves focus to each step's heading; the date picker is a proper radio group;
text over photos always sits on a gradient scrim; "Skip to content" link; semantic landmarks.

## Performance

Photos are pre-converted to WebP at the exact desktop and mobile sizes (`npm run assets`) and served through `next/image`
with art direction (different crops for phone and laptop), responsive `sizes` and lazy loading below the fold. Public
pages are prerendered with Cache Components and only the live parts (availability, bookings) are dynamic. Fonts are
self-hosted by `next/font`. No third-party scripts or analytics.
