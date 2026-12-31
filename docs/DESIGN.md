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
- `src/components/HallPage.jsx` gives every page its background, text styles and focus outline. `PhotoHeader` is the photo at the top of all pages except the home page, the exam itself and the admin pages.
- Text is aligned left. Only the four lamps, and pages with a single message (loading, submitting, a problem), are centered.
- Side space is `clamp(1.25rem, 5vw, 5rem)`. Sections have 72 to 80px above and below.
- Design at 360px first. Two columns start at 1024px.

## Motion
- The chosen lamp turns on in 250ms. Buttons shrink slightly when pressed. Nothing moves by itself, except the countdown numbers.

## Forms
- Every field has its label above it, always visible. The label is the 2026 placeholder text. Fields are `wall` with a `dim` border, at least 52px high.
- The cohort is chosen with the wall lamps (`src/components/Lamp.jsx`), before the fields.
- Errors appear as text above the button, never in an `alert()`.
- Fields and password fields are in `src/components/Field.jsx`. The two button styles, `MAIN_BUTTON` (red, the main action) and `QUIET_BUTTON` (outlined), are in `HallPage.jsx`.

## The exam
- No photo and nothing decorative. The time left stays on screen while scrolling, and turns lamp yellow with "LOW" in the last five minutes.
- The chosen answer and the current question number are lamp yellow. An answered question number has a lamp line under it, so nothing depends on colour alone.
- On phones the question comes first and the 60 numbers are below it. From 1024px they are beside it. Choosing a number returns to the top of the page.
- On the welcome page the wall lamp is on only while the exam can be started.

## Admin pages and attendance
- Admin pages have no photo (`AdminHeader` in `src/components/CbtHeader.jsx`), so the lists start near the top. The admin login and `/attendance` have the photo.
- Lists are real tables on wide screens, with 16px text. On smaller screens each row becomes a small block, so nothing is hidden at the side.
- In lists, lamp yellow marks what needs attention: a registration that is not paid, a score below half, an automatic submission.
- In the attendance register a filled square was sent by the student, an outlined one was marked by the admin.
- On `/attendance` the wall lamp is on only while attendance is open.
- Confirmations and failures in lists use the browser's own `confirm()` and `alert()`, because a message at the top of a long list would not be seen.

## Interaction
- Everything that can be pressed is at least 44px high and has a visible focus outline.
- Pop-ups use the browser's `<dialog>`, so Escape closes them and the keyboard stays inside.

## Copy
- **The words are the pastor's.** Use the 2026 texts exactly, including capital letters. Do not reword, shorten or add slogans. The 2026 site is on the `main` branch at commit `5af9505`.
- Dates, places, prices and opening dates come from `src/data/cohorts.js`.
- When a new function needs a text that 2026 did not have, keep it short and factual, and tell the owner.
