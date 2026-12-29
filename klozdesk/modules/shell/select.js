// Workspace actions use a dialog, not a listbox containing unrelated controls.
window.KdWorkspaceMenu = function KdWorkspaceMenu(props) {
  const R=window.React,h=R.createElement,d=props.details;
  const [open,setOpen]=R.useState(false),[position,setPosition]=R.useState(null);
  const trigger=R.useRef(null),panel=R.useRef(null),uid=R.useId();
  const options=[];
  const collect=children=>R.Children.forEach(children,child=>{if(!R.isValidElement(child))return;if(child.type==='option')options.push({value:String(child.props.value),label:child.props.children,role:child.props['data-role']});else collect(child.props.children);});
  collect(props.children);
  const close=()=>{setOpen(false);trigger.current?.focus();};
  const action=fn=>()=>{close();fn?.();};
  R.useLayoutEffect(()=>{
    if(!open)return;
    const place=()=>{const box=trigger.current?.getBoundingClientRect();if(!box)return;const drawer=trigger.current.closest('.kd-mobile-drawer');
      const width=Math.min(drawer?box.width:328,window.innerWidth-24);
      const top=Math.max(12,Math.min(box.bottom+8,window.innerHeight-240));
      setPosition({left:Math.max(12,Math.min(box.left,window.innerWidth-width-12)),top,width,maxHeight:window.innerHeight-top-16});};
    place();
    const outside=e=>{if(!trigger.current?.contains(e.target)&&!panel.current?.contains(e.target))setOpen(false);};
    const key=e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const items=Array.from(panel.current?.querySelectorAll('button:not(:disabled)') || []);const first=items[0],last=items[items.length-1];if(e.shiftKey && document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first?.focus();}}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);window.addEventListener('resize',place);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);window.removeEventListener('resize',place);};
  },[open]);
  R.useEffect(()=>{if(open&&position)panel.current?.querySelector('button:not(:disabled)')?.focus();},[open,!!position]);
  const icon=name=>h('i',{className:'hgi-stroke '+name,'aria-hidden':true});
  const avatarNode = d.logo
    ? h('span',{className:'kd-workspace-avatar','aria-hidden':true,style:{overflow:'hidden',padding:0}},h('img',{src:d.logo,alt:'',style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}))
    : h('span',{className:'kd-workspace-avatar','aria-hidden':true},(d.name || 'W').slice(0,1).toUpperCase());
  const identity=h('span',{className:'kd-workspace-identity'},avatarNode,h('span',{className:'kd-workspace-copy'},h('span',{className:'kd-workspace-name'},d.name),h('span',{className:'kd-workspace-member-role'},d.role+' · '+d.members+' member'+(d.members===1?'':'s'))));
  const btn=(label,ic,fn,disabled=false)=>h('button',{type:'button',className:'kd-secondary kd-evidence-button',disabled,onClick:action(fn)},icon(ic),label);
  return h(R.Fragment,null,h('button',{type:'button',ref:trigger,className:'kd-select-trigger kd-workspace-trigger'+(props.compact?' kd-select-compact':'')+(props.className?' '+props.className:''),'aria-label':props['aria-label'],'aria-haspopup':'dialog','aria-expanded':open,'aria-controls':open?uid:undefined,disabled:props.disabled,onClick:()=>setOpen(!open)},identity,icon('hgi-arrow-down-01')),
    open&&position?window.ReactDOM.createPortal(h('div',{ref:panel,id:uid,role:'dialog','aria-modal':true,'aria-label':'Workspace menu',className:'kd-workspace-popover',style:position},
      h('header',null,identity),h('div',{className:'kd-workspace-quick'},btn('Invite members','hgi-user-add-01',d.invite,d.role!=='owner'),btn('Workspace settings','hgi-settings-02',d.settings)),
      h('section',{className:'kd-workspace-usage'},h('div',null,h('span',null,'Workspace usage'),h('span',null,d.deals+' live deals')),btn('Billing & plans','hgi-credit-card',d.billing)),
      h('section',{className:'kd-workspace-options','aria-label':'Switch workspace'},h('small',null,'Your workspaces'),options.map(option=>h('button',{key:option.value,type:'button',className:'kd-workspace-option','aria-pressed':option.value===String(props.value),onClick:action(()=>props.onChange?.({target:{value:option.value}}))},h('span',null,option.label),option.value===String(props.value)?icon('hgi-tick-02'):null))),
      !d.isOwn?h('footer',null,btn('My workspace','hgi-building-03',d.own)):null),document.body):null);
};
// One accessible select for all imported fields; options and change bindings stay unchanged.
window.KdSelect = function KdSelect(props) {
  const R = window.React, h = R.createElement;
  if ((props.workspace === true || props.workspace === 'true') && props.details) return h(window.KdWorkspaceMenu,props);
  const options = [];
  const collect = children => R.Children.forEach(children, child => {
    if (!R.isValidElement(child)) return;
    if (child.type === 'option') options.push({value:String(child.props.value ?? ''), label:child.props.children, disabled:!!child.props.disabled, role:child.props['data-role']});
    else collect(child.props.children);
  });
  collect(props.children);
  const workspace = props.workspace === true || props.workspace === 'true';
  const labelText = label => typeof label === 'string' || typeof label === 'number' ? String(label) : R.Children.toArray(label).map(node => R.isValidElement(node) ? labelText(node.props.children) : '').join('');
  const identity = option => h('span', {className:'kd-workspace-identity'}, h('span', {className:'kd-workspace-avatar', 'aria-hidden':true}, (labelText(option?.label).trim() || 'W').slice(0,1).toUpperCase()), h('span', {className:'kd-workspace-copy'}, h('span', {className:'kd-workspace-name'}, option?.label ?? 'Select workspace'), (option?.role || (option?.value === String(props.value) ? props.memberRole : '')) ? h('span', {className:'kd-workspace-member-role'}, option?.role || props.memberRole) : null));
  const value = String(props.value ?? '');
  const selected = options.findIndex(option => option.value === value);
  const [open, setOpen] = R.useState(false);
  const [active, setActive] = R.useState(0);
  const [query, setQuery] = R.useState('');
  const [position, setPosition] = R.useState(null);
  const trigger = R.useRef(null), panel = R.useRef(null), searchRef = R.useRef(null), typed = R.useRef({text:'', time:0});
  const uid = R.useId(), listId = uid + '-options';
  const searchable = !workspace && props.searchable !== false && props.searchable !== 'false' && (props.searchable === true || props.searchable === 'true' || options.length >= 12);
  const close = restore => { setOpen(false); setQuery(''); if (restore) trigger.current?.focus(); };
  const qNorm = searchable ? query.trim().toLowerCase() : '';
  const visibleEntries = options.map((option, index) => ({ option, index })).filter(({ option }) => !qNorm || labelText(option.label).toLowerCase().includes(qNorm));
  const enabled = visibleEntries.filter(({ option }) => !option.disabled).map(({ index }) => index);
  const choose = index => {
    const option = options[index];
    if (!option || option.disabled || props.disabled) return;
    close(true);
    if (option.value !== value) props.onChange?.({target:{value:option.value},currentTarget:{value:option.value}});
  };
  const show = last => {
    const allEnabled = options.map((option, index) => option.disabled ? -1 : index).filter(index => index >= 0);
    if (props.disabled || !allEnabled.length) return;
    document.dispatchEvent(new CustomEvent('kd-select-open', {detail:uid}));
    setQuery('');
    setActive(selected >= 0 && !options[selected]?.disabled ? selected : (last ? allEnabled[allEnabled.length - 1] : allEnabled[0]));
    setOpen(true);
  };
  R.useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const box = trigger.current?.getBoundingClientRect();
      if (!box) return;
      const menuWidth = workspace ? Math.min(296,window.innerWidth - 16) : Math.max(box.width, searchable ? 220 : box.width);
      const below = window.innerHeight - box.bottom - 12, above = box.top - 12;
      const estHeight = Math.min(options.length * 36 + (searchable ? 52 : 10), 280);
      const up = below < estHeight && above > below;
      const height = Math.max(36, Math.min(320, up ? above : below));
      setPosition({left:Math.max(8, Math.min(box.left, window.innerWidth - menuWidth - 8)), width:Math.min(menuWidth,window.innerWidth - 16), maxHeight:height, ...(up ? {bottom:window.innerHeight - box.top + 6} : {top:box.bottom + 6})});
    };
    place();
    const outside = event => { if (!trigger.current?.contains(event.target) && !panel.current?.contains(event.target)) close(false); };
    const other = event => { if (event.detail !== uid) close(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('kd-select-open', other);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('kd-select-open', other);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, uid, options.length, searchable]);
  R.useEffect(() => { if (props.disabled) { setOpen(false); setQuery(''); } }, [props.disabled]);
  R.useEffect(() => { if (open && searchable && position) searchRef.current?.focus(); }, [open, searchable, !!position]);
  R.useEffect(() => { if (open && enabled.length && !enabled.includes(active)) setActive(enabled[0]); }, [open, qNorm]);
  R.useEffect(() => { if (open) document.getElementById(listId + '-' + active)?.scrollIntoView({block:'nearest'}); }, [open,active,listId]);
  const keydown = event => {
    const key = event.key;
    if (key === 'Tab') { close(false); return; }
    if (key === 'Escape') { event.preventDefault(); close(true); return; }
    if (['ArrowDown','ArrowUp','Home','End','Enter',' '].includes(key)) {
      if (event.target === searchRef.current && key === ' ') return;
      event.preventDefault();
      if (!open) { show(key === 'ArrowUp' || key === 'End'); return; }
      if (key === 'Enter' || key === ' ') { if (enabled.length) choose(active); return; }
      if (!enabled.length) return;
      const current = enabled.indexOf(active);
      setActive(key === 'Home' ? enabled[0] : key === 'End' ? enabled[enabled.length - 1] : enabled[(current + (key === 'ArrowDown' ? 1 : -1) + enabled.length) % enabled.length]);
    } else if (!searchable && key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      typed.current = {text:(now - typed.current.time < 700 ? typed.current.text : '') + key.toLowerCase(), time:now};
      const found = options.findIndex(option => !option.disabled && String(option.label).toLowerCase().startsWith(typed.current.text));
      if (found >= 0) { if (!open) show(false); setActive(found); }
    }
  };
  return h(R.Fragment, null,
    h('button', {type:'button', ref:trigger, id:props.id, className:'kd-select-trigger' + (workspace ? ' kd-workspace-trigger' : '') + (props.compact ? ' kd-select-compact' : '') + (props.className ? ' ' + props.className : ''), role:'combobox', 'aria-label':props['aria-label'], 'aria-labelledby':props['aria-labelledby'], 'aria-describedby':props['aria-describedby'], 'aria-invalid':props['aria-invalid'], 'aria-expanded':open, 'aria-haspopup':'listbox', 'aria-controls':open ? listId : undefined, 'aria-activedescendant':open ? listId + '-' + active : undefined, disabled:props.disabled || !options.length, onClick:() => open ? close(false) : show(false), onKeyDown:keydown, onBlur:event => { if (!panel.current?.contains(event.relatedTarget)) close(false); }},
      h('span', {className:'kd-select-value'}, workspace ? identity(options[selected]) : options[selected]?.label ?? 'Select…'),
      h('i', {className:'hgi-stroke hgi-arrow-down-01 kd-select-chevron', 'aria-hidden':true})),
    open && position ? window.ReactDOM.createPortal(h('div', {ref:panel, id:listId, role:'listbox', 'aria-label':props['aria-label'] || 'Options', className:'kd-select-menu' + (workspace ? ' kd-workspace-menu' : '') + (searchable ? ' kd-select-searchable' : ''), style:position, onMouseDown:event => { if (event.target.tagName !== 'INPUT') event.preventDefault(); }},
      workspace ? h('div', {className:'kd-workspace-menu-heading', 'aria-hidden':true}, 'Your workspaces') : null,
      searchable ? h('div', {className:'kd-select-search'}, h('div', {className:'kd-select-search-box'}, h('i', {className:'hgi-stroke hgi-search-01', 'aria-hidden':true}), h('input', {ref:searchRef, type:'search', className:'kd-select-search-input', 'aria-label':'Search options', placeholder:'Search…', value:query, onChange:e => setQuery(e.target.value), onKeyDown:keydown, onBlur:event => { if (!panel.current?.contains(event.relatedTarget) && event.relatedTarget !== trigger.current) close(false); }}))) : null,
      h('div', {className:'kd-select-options-scroll'},
        visibleEntries.length
          ? visibleEntries.map(({option, index}) => h('div', {key:option.value, id:listId + '-' + index, role:'option', 'aria-selected':index === selected, 'aria-disabled':option.disabled || undefined, className:'kd-select-option' + (index === active ? ' kd-select-option-active' : ''), onPointerMove:() => { if (!option.disabled) setActive(index); }, onClick:() => choose(index)},
              workspace ? identity(option) : h('span', null, option.label), index === selected ? h('i', {className:'hgi-stroke hgi-tick-02', 'aria-hidden':true}) : null))
          : h('div', {className:'kd-select-empty'}, 'No matches'))), document.body) : null);
};