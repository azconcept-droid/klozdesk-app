import lottie from 'lottie-web/build/player/lottie_light';
const AgentCharacters = window.KdAgentCharacters;
const CHARACTER_ASSETS = window.KdCharacterAssets;

const cache = new Map();
function load(url) {
  if (!cache.has(url)) cache.set(url,fetch(url).then(response => {
    if (!response.ok) throw new Error('Character unavailable');
    return response.json();
  }).catch(error => { cache.delete(url); throw error; }));
  return cache.get(url);
}

const CHARACTER_SHAPES = {
  arch: { bg: '#EDE9FE', fg: '#6E3FF3', d: 'M8 22V14a8 8 0 0 1 16 0v8H8Z' },
  briefcase: { bg: '#E0F2FE', fg: '#0284C7', d: 'M7 11h18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Zm5-3h8v3h-8V8Z' },
  cat: { bg: '#FEF3C7', fg: '#D97706', d: 'M8 10l4 3h8l4-3v9a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-9Z' },
  circle: { bg: '#EDE9FE', fg: '#7C3AED', d: 'M16 6a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z' },
  cloud: { bg: '#E0F2FE', fg: '#0EA5E9', d: 'M10.5 22h11a4.5 4.5 0 0 0 .7-8.94A6 6 0 0 0 10.6 11a5 5 0 0 0-.1 11Z' },
  clover: { bg: '#DCFCE7', fg: '#16A34A', d: 'M16 7a4 4 0 0 1 4 4 4 4 0 0 1 4 4 4 4 0 0 1-4 4 4 4 0 0 1-4 4 4 4 0 0 1-4-4 4 4 0 0 1-4-4 4 4 0 0 1 4-4 4 4 0 0 1 4-4Z' },
  drop: { bg: '#DBEAFE', fg: '#2563EB', d: 'M16 6c4.2 5.4 7 9.1 7 12.2a7 7 0 1 1-14 0C9 15.1 11.8 11.4 16 6Z' },
  flame: { bg: '#FFEDD5', fg: '#EA580C', d: 'M17 6c1.5 3.6-1 5.4 1.8 7.6 1.9 1.5 2.7 3.2 2.7 5.1a6 6 0 1 1-12 0c0-3.3 2.3-5.8 4.4-8.2 1.2-1.4 2.1-2.8 3.1-4.5Z' },
  flower: { bg: '#FCE7F3', fg: '#DB2777', d: 'M16 7a3.6 3.6 0 0 1 3.5 4.5 3.6 3.6 0 0 1 3.5 4.5 3.6 3.6 0 0 1-3.5 4.5A3.6 3.6 0 0 1 16 25a3.6 3.6 0 0 1-3.5-4.5A3.6 3.6 0 0 1 9 16a3.6 3.6 0 0 1 3.5-4.5A3.6 3.6 0 0 1 16 7Z' },
  ghost: { bg: '#F3E8FF', fg: '#9333EA', d: 'M9 15a7 7 0 0 1 14 0v9l-2.5-2-2.2 2-2.3-2-2.3 2-2.2-2L9 24v-9Z' },
  heart: { bg: '#FFE4E6', fg: '#E11D48', d: 'M16 24.5S7 19.2 7 13a4.8 4.8 0 0 1 9-2.2A4.8 4.8 0 0 1 25 13c0 6.2-9 11.5-9 11.5Z' },
  hexagon: { bg: '#CCFBF1', fg: '#0D9488', d: 'M16 6l8.5 5v10L16 26l-8.5-5V11L16 6Z' },
  oval: { bg: '#E0E7FF', fg: '#4F46E5', d: 'M16 7c5.8 0 9.5 4 9.5 9s-3.7 9-9.5 9-9.5-4-9.5-9 3.7-9 9.5-9Z' },
  pill: { bg: '#ECFCCB', fg: '#65A30D', d: 'M11.5 9h9a7 7 0 1 1 0 14h-9a7 7 0 1 1 0-14Z' },
  scallop: { bg: '#EDE9FE', fg: '#6E3FF3', d: 'M16 6.5l2.7 1.8 3.2-.2 1.5 2.8 2.8 1.5-.2 3.2 1.8 2.7-1.8 2.7.2 3.2-2.8 1.5-1.5 2.8-3.2-.2-2.7 1.8-2.7-1.8-3.2.2-1.5-2.8-2.8-1.5.2-3.2-1.8-2.7 1.8-2.7-.2-3.2 2.8-1.5 1.5-2.8 3.2.2L16 6.5Z' },
  square: { bg: '#F1F5F9', fg: '#334155', d: 'M8 8h16v16H8V8Z' },
  star: { bg: '#FEF9C3', fg: '#CA8A04', d: 'M16 6l3 6.2 6.8.9-4.9 4.7 1.2 6.7-6.1-3.3-6.1 3.3 1.2-6.7-4.9-4.7 6.8-.9L16 6Z' },
  triangle: { bg: '#FCE7F3', fg: '#BE185D', d: 'M16 7l10 17H6L16 7Z' },
};

function renderVectorAvatar(h, character, state) {
  const spec = CHARACTER_SHAPES[character] || CHARACTER_SHAPES.scallop;
  const eyes = state === 'sleeping'
    ? [h('path', { key: 'e1', d: 'M11.8 15.8c.7.6 1.5.6 2.2 0', stroke: '#fff', strokeWidth: 1.5, strokeLinecap: 'round', fill: 'none' }),
       h('path', { key: 'e2', d: 'M18 15.8c.7.6 1.5.6 2.2 0', stroke: '#fff', strokeWidth: 1.5, strokeLinecap: 'round', fill: 'none' })]
    : state === 'done'
      ? [h('path', { key: 'ok', d: 'M12.5 16.2l2.3 2.3 4.7-4.7', stroke: '#fff', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' })]
      : [h('circle', { key: 'e1', cx: 13.2, cy: 15.4, r: 1.35, fill: '#fff' }),
         h('circle', { key: 'e2', cx: 18.8, cy: 15.4, r: 1.35, fill: '#fff' })];
  return h('svg', { viewBox: '0 0 32 32', width: '100%', height: '100%', style: { display: 'block' } },
    h('rect', { width: 32, height: 32, rx: 10, fill: spec.bg }),
    h('path', { d: spec.d, fill: spec.fg }),
    ...eyes
  );
}

window.KdAgentAvatar = function KdAgentAvatar(props) {
  const R = window.React, h = R.createElement;
  const {agent='extract',status='idle',identity='',preview='',compact=false} = props;
  const host = R.useRef(null);
  const [preferences,setPreferences] = R.useState({});
  const [fallback,setFallback] = R.useState(false);
  R.useEffect(() => {
    const refresh = () => setPreferences(AgentCharacters.read(identity));
    refresh(); window.addEventListener('kd-character-change',refresh); window.addEventListener('storage',refresh);
    return () => { window.removeEventListener('kd-character-change',refresh); window.removeEventListener('storage',refresh); };
  },[identity]);
  const character = AgentCharacters.valid(preview) ? preview : AgentCharacters.character(preferences,agent);
  const state = AgentCharacters.animation(status);
  const url = CHARACTER_ASSETS[character]?.[state];
  const isUnportedLovableAsset = typeof url === 'string' && url.startsWith('/__l5e/');
  R.useEffect(() => {
    let disposed=false, animation, observer, visible=false;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { if (!animation) return; if (motion.matches || !visible) animation.pause(); else animation.play(); };
    setFallback(false);
    const container=host.current;
    if (!container || !url || isUnportedLovableAsset) { setFallback(true); return; }
    observer=new IntersectionObserver(entries => { visible=!!entries[0]?.isIntersecting; update(); });
    observer.observe(container); motion.addEventListener('change',update);
    load(url).then(data => {
      if (disposed) return;
      animation=lottie.loadAnimation({container,renderer:'svg',loop:state !== 'done' && state !== 'error',autoplay:false,animationData:structuredClone(data),rendererSettings:{progressiveLoad:true}});
      animation.addEventListener('DOMLoaded',() => { animation.goToAndStop(0,true); update(); });
      update();
    }).catch(() => { if (!disposed) setFallback(true); });
    return () => { disposed=true; observer.disconnect(); motion.removeEventListener('change',update); animation?.destroy(); };
  },[url,state,isUnportedLovableAsset]);
  return h('span',{className:'kd-character-avatar'+(compact?' kd-character-compact':''),'aria-hidden':true,'data-character':character,'data-animation':state},
    h('span',{ref:host,className:'kd-character-stage'}),fallback ? renderVectorAvatar(h,character,state) : null);
};

window.KdCharacterPicker = function KdCharacterPicker({config}) {
  const R=window.React,h=R.createElement;
  const [preferences,setPreferences]=R.useState({});
  const [error,setError]=R.useState('');
  const panel=R.useRef(null);
  const {identity,agent,name,close}=config;
  R.useEffect(() => {
    setPreferences(AgentCharacters.read(identity));
    const trigger=document.activeElement;
    const key=event => {
      if(event.key==='Escape'){event.preventDefault();close();}
      if(event.key==='Tab'){
        const controls=[...panel.current.querySelectorAll('button')];
        const first=controls[0],last=controls[controls.length-1];
        if(event.shiftKey && document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus();}
      }
    };
    panel.current.querySelector('[aria-pressed="true"]')?.focus();
    document.addEventListener('keydown',key);
    return () => {document.removeEventListener('keydown',key); if(trigger?.isConnected) trigger.focus();};
  },[identity,agent]);
  const selected=AgentCharacters.character(preferences,agent);
  return h('div',{className:'kd-character-picker',ref:panel,role:'dialog','aria-modal':true,'aria-label':'Choose a character for '+name},
    h('header',{className:'kd-character-picker-head'},h('div',null,h('h3',null,'Choose a character'),h('p',null,name+' · just for you on this device')),h('button',{className:'kd-icon-button','aria-label':'Close character chooser',onClick:close},h('i',{className:'hgi-stroke hgi-cancel-01','aria-hidden':true}))),
    h('div',{className:'kd-character-grid'},AgentCharacters.names.map(label => { const value=label.toLowerCase(); return h('button',{key:value,className:'kd-character-option','aria-pressed':selected===value,onClick:() => {
      if(AgentCharacters.write(identity,agent,value)){setPreferences(AgentCharacters.read(identity));setError('');}else setError('Your browser could not save this choice. Allow device storage and try again.');
    }},h(window.KdAgentAvatar,{preview:value,status:'idle',identity}),h('span',null,label),selected===value ? h('i',{className:'hgi-stroke hgi-checkmark-circle-02','aria-hidden':true}) : null); })),
    error ? h('p',{className:'kd-error',role:'alert'},error) : null,
    h('footer',null,h('button',{className:'kd-secondary',onClick:() => {const value=AgentCharacters.defaults[agent];if(AgentCharacters.write(identity,agent,value)){setPreferences(AgentCharacters.read(identity));setError('');}else setError('Your browser could not save this choice.');}},'Reset to default'),h('button',{className:'kd-primary',onClick:close},'Done')));
};
