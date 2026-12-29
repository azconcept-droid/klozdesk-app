// Builds the Klozdesk single-page interface into public/app/ (served at /app/index.html).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const here = fileURLToPath(new URL('.', import.meta.url));
let buildSync;
try { ({ buildSync } = await import('esbuild')); }
catch {
  // fallback: use esbuild binary from workspace root if package wrapper missing
  const { execFileSync } = await import('node:child_process');
  const { resolve } = await import('node:path');
  const bin = resolve(here, '../../node_modules/@esbuild/linux-x64/bin/esbuild');
  buildSync = (opts) => {
    const args = [opts.entryPoints[0], '--bundle', `--format=${opts.format}`, `--target=${opts.target||'es2019'}`];
    for (const p of (opts.nodePaths||[])) args.push(`--node-path=${p}`);
    if (opts.globalName) args.push(`--global-name=${opts.globalName}`);
    if (opts.jsx) args.push(`--jsx=${opts.jsx}`);
    if (opts.jsxFactory) args.push(`--jsx-factory=${opts.jsxFactory}`);
    if (opts.minify) args.push('--minify');
    const text = execFileSync(bin, args, {encoding:'utf8', maxBuffer:20*1024*1024});
    return {outputFiles:[{text}]};
  };
}
const out = fileURLToPath(new URL('../public/app/', import.meta.url));
const r = f => fs.readFileSync(here + f, 'utf8');
fs.mkdirSync(out, {recursive:true});
fs.cpSync(here + 'assets', out + 'assets', {recursive:true});
const brand = JSON.parse(r('brand.json'));
const integrationDir = fs.readdirSync(here + 'assets/integrations');
const integrationLogos = Object.fromEntries([
  ...integrationDir
    .filter(file => file.endsWith('-logo.svg'))
    .map(file => [file.replace('-logo.svg', ''), 'assets/integrations/' + file]),
  ...integrationDir
    .filter(file => file.endsWith('-logo.svg.asset.json'))
    .map(file => [file.replace('-logo.svg.asset.json', ''), JSON.parse(r('assets/integrations/' + file)).url]),
]);
const characterAssets = {};
for (const file of fs.readdirSync(here + 'assets/characters').filter(file => file.endsWith('.json.asset.json'))) {
  const [character,state] = file.replace(/\.json(?:\.json)?\.asset\.json$/,'').split('-');
  (characterAssets[character] ||= {})[state] = JSON.parse(r('assets/characters/' + file)).url;
}
const tokens = ':root{' + Object.entries(brand).map(([k,v]) => `--kd-${k}:${v}`).join(';') + '}';
// Generate one named class per transparent WebP. Only visible states load artwork.
const artFiles = fs.readdirSync(here + 'assets/illustrations').filter(f => f.endsWith('.webp')).sort();
const artStyles = artFiles.map(file => '.kd-art-' + file.slice(0,-5) + '{--art-image:url("/app/assets/illustrations/' + file + '")}').join('\n');
const styles = tokens + r('scouts/tokens.css') + r('interactions.css') + r('scouts.css') + r('loader.css') + r('scouts/states.css') + r('onboarding.css') + r('modules/integrations/styles.css') + r('modules/settings/styles.css') + r('modules/agents/characters.css') + r('modules/shell/navigation.css') + r('modules/deals/styles.css') + r('modules/shell/spacing.css') + r('modules/money/styles.css') + r('modules/today/styles.css') + r('scouts/motion.css') + r('modules/shell/responsive.css') + artStyles + r('illustrations.css') + r('modules/onboarding/journey.css') + r('modules/auth/styles.css');
const loader = r('loader.js');
new vm.Script(loader, {filename:'loader.js'});
const splash = `${r('loader.html')}<script>${loader}</script>`;
// Normalize static legacy presentation at build time, leaving dynamic values and workflow bindings intact.
const neutralColours = {
  '#ECEAE6':'var(--scouts-line-subtle)', '#F1EFEA':'var(--scouts-line-subtle)',
  '#E3E0DA':'var(--scouts-line-field)', '#DDD8CF':'var(--scouts-line-strong)',
  '#FBFAF8':'var(--scouts-surface-canvas)', '#F5F3EF':'var(--scouts-surface-sunken)',
  '#F7F6F4':'var(--scouts-surface-canvas)', '#9C978E':'var(--scouts-text-tertiary)',
  '#B4AEA4':'var(--scouts-text-tertiary)', '#6E6A63':'var(--scouts-text-secondary)',
};
const presentation = r('template.html').replace(/\bstyle(?:-hover)?="[^"]*"/g, attribute => {
  let updated = attribute.replace(/font-family:[^;"}]+/g, "font-family:'SuisseIntl',system-ui,sans-serif")
    .replace(/letter-spacing:[^;"}]+/g, 'letter-spacing:0')
    .replace(/border-radius:(\d+)(px)/g, (match, size) => Number(size) > 8 && Number(size) < 99 ? 'border-radius:8px' : match);
  for (const [colour, role] of Object.entries(neutralColours)) updated = updated.replaceAll(colour, role);
  return updated;
});
const dropdownPresentation = presentation
  .replace(/<(?:select|sc-raw-select)\b/g, '<x-import component-from-global-scope="KdSelect"')
  .replace(/<\/(?:select|sc-raw-select)>/g, '</x-import>');
const template = dropdownPresentation.replace('</head>', `<style>${styles}</style><link rel="icon" href="assets/klozdesk-icon-brand.png"><link rel="manifest" href="assets/manifest.webmanifest"></head>`).replace('<body>', `<body>${splash}`);
// Feature modules are stitched in the order listed in modules/order.json. They share one scope,
// so view fragments (files under */view.js etc.) are pieces of the renderVals() object literal.
const order = JSON.parse(r('modules/order.json'));
const appJs = order.map(f => r('modules/' + f).replace(/^\/\/@[^\n]*\n/, '')).join('');
// Approval rules are shared with the server (src/lib/klozdesk-rules.ts), bundled as the KlozRules global.
const nodePaths = [here + '../../node_modules', here + '../../../node_modules'];
const b = (opts) => buildSync({nodePaths, ...opts});
const rules = b({entryPoints:[here + '../src/lib/klozdesk-rules.ts'],bundle:true,format:'iife',globalName:'KlozRules',write:false,target:'es2019'}).outputFiles[0].text;
const pillars = b({entryPoints:[here + '../src/lib/klozdesk-pillars.ts'],bundle:true,format:'iife',globalName:'KdPillars',write:false,target:'es2019'}).outputFiles[0].text + '\nif (typeof window !== "undefined") window.KdPillars = KdPillars;\n';
const settings = b({entryPoints:[here + '../src/lib/klozdesk-settings.ts'],bundle:true,format:'iife',globalName:'KdSettings',write:false,target:'es2019'}).outputFiles[0].text;
const billing = b({entryPoints:[here + '../src/lib/klozdesk-billing.ts'],bundle:true,format:'iife',globalName:'KdBilling',write:false,target:'es2019'}).outputFiles[0].text;
const team = b({entryPoints:[here + '../src/lib/klozdesk-team-data.ts'],bundle:true,format:'iife',globalName:'KdTeam',write:false,target:'es2019',minify:true}).outputFiles[0].text;
const whatsapp = b({entryPoints:[here + '../src/lib/klozdesk-whatsapp.ts'],bundle:true,format:'iife',globalName:'KdWhatsApp',write:false,target:'es2019'}).outputFiles[0].text + '\nif (typeof window !== "undefined") window.KdWhatsApp = KdWhatsApp;\n';
const erp = b({entryPoints:[here + '../src/lib/klozdesk-erp.ts'],bundle:true,format:'iife',globalName:'KdErp',write:false,target:'es2019'}).outputFiles[0].text + '\nif (typeof window !== "undefined") window.KdErp = KdErp;\n';
const player = b({entryPoints:[here + 'modules/agents/characters-player.js'],bundle:true,format:'iife',write:false,target:'es2019',minify:true}).outputFiles[0].text;
fs.writeFileSync(out + 'characters-player.js',r('modules/agents/characters.js').replace('const AgentCharacters =','window.KdAgentCharacters =') + `\nwindow.KdCharacterAssets = ${JSON.stringify(characterAssets)};\n` + player);
const coordination = b({entryPoints:[here+'modules/deals/coordination.jsx'],bundle:true,format:'iife',jsx:'transform',tsconfigRaw:{compilerOptions:{jsx:'react'}},jsxFactory:'React.createElement',write:false,target:'es2019'}).outputFiles[0].text;
const journey = b({entryPoints:[here+'modules/onboarding/journey.jsx'],bundle:true,format:'iife',jsx:'transform',tsconfigRaw:{compilerOptions:{jsx:'react'}},jsxFactory:'React.createElement',write:false,target:'es2019'}).outputFiles[0].text;
const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || '').replace(/\/$/, ''); // '' = same-origin Next BFF adapter
const logic = `window.__KLOZDESK_API_BASE__ = ${JSON.stringify(apiBase)};\n` + journey + coordination + r('modules/shell/select.js') + r('modules/shell/confirm.js') + r('modules/deals/receipt-modal.js') + r('modules/shell/scout.js') + r('modules/onboarding/guide.js') + r('modules/settings/billing.js') + r('modules/settings/panel.js') + `\nconst BRAND = ${JSON.stringify(brand)};\nconst INTEGRATION_LOGOS = ${JSON.stringify(integrationLogos)};\n` + rules + pillars + settings + billing + team + whatsapp + erp + appJs;
new vm.Script(logic, {filename:'app.js'});
if (!template.includes('/* KLOZDESK_APP_LOGIC */')) throw new Error('Missing logic insertion marker');
fs.writeFileSync(out + 'index.html', template.replace('/* KLOZDESK_APP_LOGIC */', () => logic).replace('</body>','<script src="characters-player.js"></script></body>'));
console.log('Built Klozdesk interface in public/app/');

// Isolate the startup sequence for design review without delaying real sessions.
const loaderPreview = out + 'loader-preview.html';
if (process.env.VERCEL_ENV === 'preview') {
  fs.writeFileSync(loaderPreview, `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex"><title>Klozdesk · Startup preview</title>
    <style>${tokens}${r('scouts/tokens.css')}${r('loader.css')}</style></head>
    <body>${splash}<script>window.KlozdeskLoader.show('Opening Today…')</script></body></html>`);
} else {
  fs.rmSync(loaderPreview, {force:true});
}

// Isolate the first-run journey for design review without touching real workspace data.
const journeyPreview = out + 'onboarding-preview.html';
if (process.env.VERCEL_ENV === 'preview') {
  const preview = b({entryPoints:[here+'modules/onboarding/preview.jsx'],bundle:true,format:'iife',minify:true,define:{'process.env.NODE_ENV':'"production"'},write:false,target:'es2019'}).outputFiles[0].text;
  const templates = vm.runInNewContext(r('modules/core/workflow.js')+'\nObject.keys(Workflow.templates)',{DEALS:[]});
  fs.writeFileSync(journeyPreview,`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Klozdesk · Onboarding preview</title>
  <style>${artStyles}${r('illustrations.css')}${r('modules/onboarding/journey.css')}
  body{margin:0;font:15px system-ui;color:#211d32}nav{height:52px;background:#f5f2ff;display:flex;align-items:center;justify-content:center;gap:12px;font-size:13px}nav select,nav button{font:inherit;padding:7px;border:1px solid #ddd6ed;background:white;color:#3b2973;border-radius:8px}.kj-shell{top:52px}.preview-end{max-width:520px;margin:15vh auto;padding:20px}.preview-end .kj-first button{display:none}
  </style></head><body><div id="demo"></div><script>${preview.replaceAll('</script','<\\/script')}</script><script>${journey}
  const DEALS=[];
  ${r("modules/core/workflow.js")}
  window.previewCapture=Workflow.capture;
  window.sampleTemplates=Object.fromEntries(${JSON.stringify(templates)}.map(t=>[t,[]]));window.startJourneyPreview()</script></body></html>`);
} else fs.rmSync(journeyPreview,{force:true});
