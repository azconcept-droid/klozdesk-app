# Klozdesk modules

`build.mjs` joins the files listed in `order.json` (in that order) into one script, then injects it into `template.html`.
The first line of each file (`//@ ...`) describes it and is removed at build time.

The visual foundation lives beside these modules: `calmy/tokens.css` is the source token set, `calmy.css` maps the imported interface to Calmy components, and `brand.json` plus `data/theme.js` supply matching values to inline template bindings. Keep layout and styling changes in those source files, then rebuild.

| Folder | What lives there |
| --- | --- |
| data/ | Colour tokens, sample fixtures, personas (rep, manager, finance, owner), media |
| core/ | Component state & lifecycle, API/session/workspace saving, helpers, router, renderVals() start/end |
| shell/ | App frame, menus, profile, notifications, search |
| auth/ | Sign-in / sign-up view |
| today/ | Live Today work items and metrics |
| deals/ | Pipeline, deal detail, contacts and companies |
| capture/ | Capture and evidence review bindings |
| review/ | Review actions and queue |
| settings/ | Settings, connections, data controls |
| money/ | Money & Team view, invitations, membership, workspace switching and shared refresh |
| legacy/ | Template screens outside the first release (routes redirect away) |

View files are fragments of the object returned by `renderVals()`: they share its local variables
(`s`, `deals`, `persona`, ...) defined in `core/render-context.js`. Keep each fragment ending with a comma-separated property list.
After editing, run `node klozdesk/build.mjs`.

`core/workflow.js` owns pure capture/review/projection/task rules. User-created deals persist in workspace JSON alongside evidence. Sample deals never enter live Today totals.
