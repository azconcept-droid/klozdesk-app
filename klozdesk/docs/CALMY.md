# Calmy interface adaptation

Klozdesk uses the Calmy design system supplied by the product owner. The adaptation keeps the existing evidence, review, approval and workspace behaviour intact.

## Source files

- `calmy/tokens.css`: unmodified Calmy token source from the supplied package.
- `calmy.css`: Klozdesk component mapping, responsive layouts and local Inter font declaration.
- `brand.json`: Klozdesk violet action values used by the build and legacy inline bindings.
- `modules/data/theme.js`: matching semantic tones used by computed view values.
- `assets/inter-latin.woff2`: local variable Inter font, so the interface does not fetch fonts at runtime.
- `assets/klozdesk-icon-brand.png`: the supplied geometric Klozdesk mark in its original violet gradient, optimised for the interface.

`build.mjs` loads Calmy tokens first, then the original interaction rules, then the Calmy component mapping and loader. Never edit `public/app/` directly.

## Interface rules

- Warm canvas with raised white cards and subtle dividers; shadows are reserved for floating layers and drag/hover feedback.
- One Klozdesk-violet primary action per page. The global Add new control is secondary.
- Inter for UI. JetBrains Mono for amounts, code and intake keys.
- Rounded pill actions, 12px fields, 16px cards, and a 32px dialog.
- Green means approved/positive, yellow needs attention, red is critical, and violet marks Klozdesk actions and selections.
- Proposals and approved facts remain explicitly labelled; colour never carries that distinction alone.
- The explanation drawer becomes a bottom sheet on phones. Capture keeps its thumb-reach sticky action.
- The template currently forces Calmy light mode with `data-theme="light"`; dark-mode tokens are present but the legacy inline colours have not been converted for dark mode.

## Verified layouts

Browser checks cover sign-in, Today, Deals, the new-deal dialog, deal room, Capture, Review, the rationale drawer, Settings, Money & Team, and mobile navigation. The checks use a temporary owner account and exercise deal creation plus manual evidence capture. All pages are checked for horizontal overflow at 1440×1000 and 390×844.
