# Design rules: Hall

Chosen on December 25, 2026 from three directions. Research: `docs/design/RESEARCH.md`. Pictures of all three: `docs/design/directions/`.

**The idea.** The page feels like the academy's own hall: dark, warm, and lit by its wall lamps. Light shows what is selected or important. Everything else stays quiet.

## Tokens

Defined in `src/index.css` under `@theme`, and used as Tailwind classes (`bg-night`, `text-lamp`, `font-display`). Do not write other colour values in components.

| Token | Value | Use | Contrast on `night` |
|---|---|---|---|
| `night` | `#14100d` | Page background | |
| `wall` | `#1d1813` | Second background, pop-ups | |
| `cream` | `#f4ede4` | Main text | 16.3 |
| `dim` | `#b5a797` | Labels, unselected items | 8.1 |
| `lamp` | `#ffdf9e` | Status, focus outline, selected light | 14.7 |
| `brand` | `#cc0014` | Buttons only, with white text (5.9) | |

| Type | Font | Weights |
|---|---|---|
| `font-display` | Marcellus, close to the lettering in the logo | 400 |
| `font-body` | Source Sans 3 | 400, 600 |

## Surfaces
- Two flat backgrounds, `night` and `wall`. No cards, blur, glow, shadow or gradient decoration.
- Square corners.
- Photos are the academy's own. They fade into `night` at the edge that meets text.

## Color
- Red means "press this". Never use it for decoration or for text on the dark background, where it is too dark to read.
- Lamp light means "selected" or "status".

## Typography
- Marcellus for headings, cohort names, dates and countdown numbers. It has one weight, so never make it bold. Its zero looks like the letter O, so account numbers, codes and references use Source Sans 3.
- Body text is 18px or larger. Labels are 16px or larger. Lines stay under about 65 characters.

## Spacing & layout
- `src/components/HallPage.jsx` gives every page its background, text styles and focus outline. `PhotoHeader` is the photo at the top of all pages except the home page.
- Text is aligned left. Only the four lamps are centered, each in its own column.
- Side space is `clamp(1.25rem, 5vw, 5rem)`. Sections have 72 to 80px above and below.
- Design at 360px first. Two columns start at 1024px.

## Motion
- The chosen lamp turns on in 250ms. Buttons shrink slightly when pressed. Nothing moves by itself, except the countdown numbers.

## Forms
- Every field has its label above it, always visible. The label is the 2026 placeholder text. Fields are `wall` with a `dim` border, at least 52px high.
- The cohort is chosen with the wall lamps (`src/components/Lamp.jsx`), before the fields.
- Errors appear as text above the button, never in an `alert()`.

## Interaction
- Everything that can be pressed is at least 44px high and has a visible focus outline.
- Pop-ups use the browser's `<dialog>`, so Escape closes them and the keyboard stays inside.

## Copy
- **The words are the pastor's.** Use the 2026 texts exactly, including capital letters. Do not reword, shorten or add slogans. The 2026 site is on the `main` branch at commit `5af9505`.
- Dates, places, prices and opening dates come from `src/data/cohorts.js`.
- When a new function needs a text that 2026 did not have, keep it short and factual, and tell the owner.
