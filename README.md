# Peter Nguyen: portfolio

UX220 Assignment 3, Wilfrid Laurier University.
Live site: **https://petethenguyen.github.io/Assignment-3/**

A one-page portfolio built on my earlier work:
[Assignment 1](https://ptrngn.github.io/Assignment-1/) (five-year goals) and
[Assignment 2](https://ptrngn.github.io/assignment-2/) (experiences that shaped me).

## The idea

I study service design, where a *service blueprint* splits what customers see (frontstage)
from the work behind it (backstage) with a **line of visibility**. This site uses the same idea.
The hero fills your first screen and the dashed line of visibility sits exactly at the fold.

Press **Go backstage** and the page turns into its own blueprint:

- a column grid slides in, like opening dev tools
- numbered redline markers appear on key elements, showing font size, weight and contrast ratio measured live
- an inspector panel runs accessibility checks in your browser right now: text contrast for every element, text alternatives, landmarks, heading order, and how many Tailwind classes are in use
- each design note explains why a choice was made, and selecting it jumps to that element

The theme button also does a circular reveal from the button (View Transitions API).

## How it meets the brief

| Requirement | Where |
|---|---|
| Portfolio on GitHub Pages | Deployed from the `main` branch |
| `nav` element to named fragments | Header `nav` links to `#work`, `#path`, `#goals`, `#contact`; the current section gets `aria-current` while you scroll |
| Colour and font changes with Tailwind CSS | `src/input.css`: "Mekong" palette (paddy green, rice paper, blueprint cobalt) as Tailwind theme tokens; Be Vietnam Pro and Xanh Mono, both made in Vietnam |
| Light and dark theme from browser preference | `prefers-color-scheme` drives the theme, including the Tailwind `dark:` variant. The button only overrides it for the current visit |
| Content and media for an employer | Four projects with custom SVG illustrations, a skills summary, graded experiences (Assignment 2) and goals with research (Assignment 1) |
| Accessibility check with axe | axe-core 4.14: 0 violations in light and dark, frontstage and backstage |

## Files

```
index.html        the page
src/input.css     Tailwind source: theme tokens, dark variant, backstage styles
assets/site.css   compiled Tailwind CSS (generated, don't edit by hand)
assets/main.js    theme switch, nav highlighting, backstage mode
```

## Editing

```bash
npm install
npm run dev     # rebuilds assets/site.css on every save
npm run build   # one-off minified build
```

Rebuild the CSS after changing Tailwind classes in `index.html` or `assets/main.js`, then commit `assets/site.css`.

## Credits

Designed and built by Peter Nguyen with AI assistance (Claude).
Typefaces: Be Vietnam Pro (Lâm Bảo, Tony Le, ViệtAnh Nguyễn) and Xanh Mono (Yellow Type Foundry), via Google Fonts.
