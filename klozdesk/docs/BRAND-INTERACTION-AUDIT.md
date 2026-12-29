# Brand interaction audit

The adapted `src/` interface uses `brand.json` as its shared brand palette. The build supplies CSS variables and the application BRAND object. `interactions.css` defines focus, primary hover/pressed, disabled, busy, selection and reduced-motion styles. Semantic status colours remain separate.

Changes: replaced remaining orange CTA hovers, shadows, selected tints, funnel accents and avatar tints; added attached Klozdesk icon to all three brand slots and favicon; corrected email placeholder; added keyboard focus for buttons, links, fields and focusable controls.

Verified in local browser:

- Hover sweep across Today (43 controls), Deals (31), Contacts (30), Sequences (23), Agent roster (33), Review (33), Activity log (26), Reports (29), Settings (40). Counts include repeated shell controls, not unique controls.
- Primary default #6844E9, hover #5132B8 and pressed #40258F.
- Keyboard Tab focus: 2px #6844E9 outline. Pointer focus is intentionally distinct from keyboard focus-visible.
- Disabled primary styling: opacity 0.5 and not-allowed cursor, checked by temporarily disabling a control in the browser. This is a style check, not a production disabled-workflow test.
- Mobile settings viewport: 390px page width at 390px viewport. Settings table retains internal horizontal overflow; not every mobile screen has been visually checked.
- Mobile navigation icon uses the supplied PNG at 30×30 with contain sizing.
- Application syntax checked during build.

Limits: hover sweep is not exhaustive verification of every modal, nested screen or business interaction. Shared busy/disabled styles are ready, but real asynchronous workflows are still simulated. Full screen-reader and contrast certification were not performed. Semantic green/amber/red and category blue/teal remain intentional. Original root/HTML exports are unchanged; use the local dist build to review these changes.
