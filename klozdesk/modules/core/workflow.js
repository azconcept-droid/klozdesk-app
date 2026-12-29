//@ Pure core-loop rules; shared by browser screens and executable tests
const Workflow = (() => {
  const core = ['requirement','next action','amount','decision date','stage','next action owner','next action due'];
  const coreTypes = {amount:'currency','decision date':'date','next action due':'date'};
  // Workspaces saved before configurable fields keep their original solar fields.
  const legacyDefs = [['solar capacity','Solar capacity'],['battery capacity','Battery capacity'],['roof assessment','Roof assessment'],['quote revision','Quote revision']].map(([key,label]) => ({key,label,type:'text'}));
  const templates = {
    'Software & Agencies':[{key:'project scope',label:'Project scope',type:'text'},{key:'delivery timeline',label:'Delivery timeline',type:'text'},{key:'monthly retainer',label:'Monthly retainer',type:'currency'},{key:'kick-off date',label:'Kick-off date',type:'date'}],
    'B2B SaaS':[{key:'seat count',label:'Seat count',type:'number'},{key:'annual contract',label:'Annual contract',type:'currency'},{key:'security review',label:'Security review',type:'text'},{key:'go-live date',label:'Go-live date',type:'date'}],
    'Professional services':[{key:'scope',label:'Scope',type:'text'},{key:'retainer',label:'Retainer',type:'currency'},{key:'kick-off date',label:'Kick-off date',type:'date'}],
    'Real estate':[{key:'property type',label:'Property type',type:'text'},{key:'unit count',label:'Unit count',type:'number'},{key:'site visit date',label:'Site visit date',type:'date'}],
    'Logistics':[{key:'route',label:'Route',type:'text'},{key:'monthly volume',label:'Monthly volume',type:'number'},{key:'contract start',label:'Contract start',type:'date'}],
    'Equipment supply':[{key:'sku',label:'SKU / Model',type:'text'},{key:'quantity',label:'Quantity',type:'number'},{key:'lead time',label:'Lead time',type:'text'},{key:'stock confirmation',label:'Stock confirmation',type:'text'},{key:'dispatch date',label:'Dispatch date',type:'date'}],
    'Manufacturing':[{key:'sku',label:'SKU / Part',type:'text'},{key:'batch size',label:'Batch size',type:'number'},{key:'tooling',label:'Tooling',type:'text'},{key:'quality spec',label:'Quality spec',type:'text'},{key:'lead time',label:'Lead time',type:'text'},{key:'dispatch date',label:'Dispatch date',type:'date'}],
    'Solar & EPC':[...legacyDefs],
  };
  const defs = state => state && Array.isArray(state.fieldDefs) ? state.fieldDefs : legacyDefs;
  const fieldsOf = state => [...core,...defs(state).filter(d => !d.archived).map(d => d.key)];
  const known = (state,field) => core.includes(field) || defs(state).some(d => d.key === field);
  const typeOf = (state,field) => coreTypes[field] || defs(state).find(d => d.key === field)?.type || 'text';
  const fields = [...core,...legacyDefs.map(d => d.key)];
  const reserved = [...core,'completed action'];
  function defineField(state,{label,type}) {
    const clean = String(label || '').trim().replace(/\s+/g,' ');
    const key = clean.toLowerCase();
    if (!clean) return {error:'Name the field.'};
    if (clean.length > 60) return {error:'Keep field names under 60 characters.'};
    if (!/^[a-z0-9][a-z0-9 ()/&.-]*$/.test(key)) return {error:'Use letters, numbers, spaces and ( ) / & . - only.'};
    if (!['text','number','currency','date'].includes(type)) return {error:'Choose text, number, amount or date.'};
    if (reserved.includes(key)) return {error:'"'+clean+'" is a built-in field.'};
    const list = defs(state);
    const existing = list.find(d => d.key === key);
    if (existing && !existing.archived) return {error:'This field already exists.'};
    if (!existing && list.length >= 40) return {error:'A workspace can have up to 40 custom fields.'};
    return {fieldDefs:existing ? list.map(d => d.key === key ? {key,label:clean,type} : d) : [...list,{key,label:clean,type}]};
  }
  function archiveField(state,key) {
    if (!defs(state).some(d => d.key === key && !d.archived)) return {error:'Field not found.'};
    return {fieldDefs:defs(state).map(d => d.key === key ? {...d,archived:true} : d)};
  }
  function applyTemplate(state,name) {
    const extra = templates[name];
    if (!extra) return {error:'Template not found.'};
    const list = defs(state).map(d => extra.some(e => e.key === d.key) ? {...d,archived:false} : d);
    const add = extra.filter(e => !list.some(d => d.key === e.key));
    if (list.length + add.length > 40) return {error:'A workspace can have up to 40 custom fields.'};
    return {fieldDefs:[...list,...add]};
  }
  const stages = ['Discovery','Qualified','Evaluation','Proposal','Committed'];
  const key = (id, field) => id + ':' + field;
  const current = (state, id, field) => {
    if (Object.prototype.hasOwnProperty.call(state.reviewedFields, key(id,field))) return state.reviewedFields[key(id,field)];
    const deal = [...DEALS,...(state.workspaceDeals || [])].find(d => d.id === id);
    if (!deal) return '';
    return field === 'stage' ? deal.stage : field === 'amount' ? String(deal.value || '') : '';
  };
  const normCurrency = raw => {
    if (typeof KdPillars !== 'undefined' && KdPillars.normalizeCurrency) return KdPillars.normalizeCurrency(raw);
    const code = String(raw || 'NGN').trim().toUpperCase();
    return ['NGN','USD','GBP','EUR'].includes(code) ? code : 'NGN';
  };
  const dealCurrency = (state, dealId) => {
    const d = [...DEALS, ...(state?.workspaceDeals || [])].find(x => x.id === dealId);
    return normCurrency(d && d.currency);
  };
  const isMoneyField = (state, field) => field === 'amount' || typeOf(state, field) === 'currency';
  const currencyRe = code => {
    const c = normCurrency(code);
    if (c === 'USD') return /^(?:USD\s*|\$\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?$/i;
    if (c === 'GBP') return /^(?:GBP\s*|£\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?$/i;
    if (c === 'EUR') return /^(?:EUR\s*|€\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?$/i;
    return /^(?:NGN\s*|₦\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?$/i;
  };
  const validate = (field,value,state,currency='NGN') => {
    if (!known(state,field)) return 'This field is not supported.';
    if (!value.trim()) return 'Enter a value or leave this proposal unresolved.';
    if (value.length > 2000) return 'Keep each value under 2,000 characters.';
    const cur = normCurrency(currency);
    if (field === 'amount' && (!currencyRe(cur).test(value.trim()) || !Number.isFinite(amount(value)) || amount(value) > 1000000000000)) return 'Enter an amount in ' + cur + ', such as 12500000. No currency conversion is performed.';
    if (field === 'stage' && !stages.includes(value.trim())) return 'Choose Discovery, Qualified, Evaluation, Proposal, or Committed.';
    if (field === 'decision date' || field === 'next action due') {
      const d = new Date(value + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== value) return 'Use a real date in YYYY-MM-DD format.';
    }
    if (!core.includes(field)) {
      const type = typeOf(state,field);
      if (type === 'number' && !/^-?\d+(?:\.\d+)?$/.test(value.trim())) return 'Enter a number, such as 120.';
      if (type === 'currency' && (!currencyRe(cur).test(value.trim()) || !Number.isFinite(amount(value)) || amount(value) > 1000000000000)) return 'Enter an amount in ' + cur + ', such as 12500000. No currency conversion is performed.';
      if (type === 'date') { const d = new Date(value + 'T00:00:00Z'); if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== value) return 'Use a real date in YYYY-MM-DD format.'; }
    }
    return '';
  };
  const amount = value => Number(String(value).replace(/NGN|USD|GBP|EUR|₦|\$|£|€|,/gi,'').trim());
  function capture(state,{text,dealId,consent,values={},suggestions={},allowTranscript=true},id,now) {
    if (!text.trim() || !consent) return {error:'Add a debrief and confirm permission to capture it.'};
    if (text.length > 20000) return {error:'Keep a debrief under 20,000 characters.'};
    if (![...DEALS,...(state.workspaceDeals || [])].some(d => d.id === dealId)) return {error:'Choose an existing deal first.'};
    if (state.captures.some(c => c.dealId === dealId && c.text.trim() === text.trim())) return {error:'This debrief is already captured for this deal. Open its review instead.'};
    const source = {id,text:text.trim(),dealId,consent:true,when:now,createdAt:now};
    const parsed = [];
    source.text.split('\n').forEach((line,index) => {
      const colon = line.indexOf(':');
      const field = line.slice(0,colon).trim().toLowerCase();
      if (colon > 0 && fieldsOf(state).includes(field) && line.slice(colon+1).trim()) parsed.push({field,value:line.slice(colon+1).trim(),quote:line,line:index+1});
    });
    Object.entries(values).forEach(([field,value]) => {
      const ai = suggestions[field];
      const fromAi = !!ai && ai.value.trim() === value.trim();
      if (value.trim() && !parsed.some(p => p.field === field)) parsed.push({field,value:value.trim(),quote:fromAi ? ai.quote : source.text,line:0,...(fromAi ? {origin:'ai',confidence:ai.confidence} : {})});
    });
    if(allowTranscript&&!parsed.length)parsed.push(...transcriptFacts(text,now,state));
    if (!parsed.length) parsed.push({field:'next action',value:'',quote:source.text,line:0});
    const action=parsed.find(p=>p.field==='next action');
    const changed=action && (!action.value || action.value!==current(state,dealId,'next action'));
    if(changed)for(const field of trio.slice(1)){
      if(!parsed.some(p=>p.field===field))parsed.push({field,value:'',quote:source.text,line:0});
    }
    const dc = dealCurrency(state, dealId);
    const normalized = parsed.map(p => {
      if (p.value && isMoneyField(state, p.field) && !validate(p.field, p.value, state, dc)) {
        return {...p, value: String(amount(p.value))};
      }
      return p;
    });
    const proposals = normalized.filter(p => (changed && trio.includes(p.field)) || !p.value || p.value !== current(state,dealId,p.field)).map((p,index) => ({id:id+'-'+index,sourceId:id,dealId,field:p.field,previous:current(state,dealId,p.field),edited:p.value,quote:p.quote,line:p.line,sourceText:source.text,status:'pending',createdAt:now,groundingStatus:typeof KdPillars !== 'undefined' ? KdPillars.verifyQuoteGrounding(source.text, p.quote, !p.origin) : 'manual',...(p.origin ? {origin:p.origin,confidence:p.confidence} : {})}));
    source.status = proposals.length ? proposals.length + ' fields awaiting review' : 'Source captured · no new field changes';
    return {captures:[source,...state.captures],proposals:[...state.proposals,...proposals]};
  }
  const trio=['next action','next action owner','next action due'];
  function operation(state,dealId,kind,details,id,now,role){
    const event={...details,id,dealId,kind,field:kind,decision:'completed',actor:state.user?.name || 'Team member',when:now};
    const reviewHistory=[event,...state.reviewHistory];
    const error=KlozRules.checkSave(role,state,{...state,reviewHistory});
    return error ? {error} : {reviewHistory};
  }
  function late(t,today){return t.due<today||!!(t.due===today&&t.dueTime&&Date.parse(t.due+'T'+t.dueTime+':00+01:00')<Date.now())}
  function ledger(state,dealId){
    const rows=(state.reviewHistory||[]).filter(e=>e.dealId===dealId);
    const ends=new Map(rows.filter(e=>['task.close','payment.verify','payment.reject'].includes(e.kind)).map(e=>[e.target,e]));
    const deal=(state.workspaceDeals||[]).find(d=>d.id===dealId);
    const tasks=rows.filter(e=>e.kind==='task.add'&&!ends.has(e.id)).map(t=>({...t,...deal?.taskOwners?.[t.id]}));
    const payments=rows.filter(e=>e.kind==='payment.report').map(e=>({...e,result:ends.get(e.id)}));
    const total=kind=>payments.filter(e=>e.result?.kind===kind).reduce((n,e)=>n+e.kobo,0);
    const verified=total('payment.verify'), pending=total(undefined);
    return {tasks,payments,verified,pending,balance:Math.round(amount(current(state,dealId,'amount'))*100)-verified};
  }
  function review(state,id,decision,actor,now,role){
    const p=state.proposals.find(x=>x.id===id);
    if(!p||!trio.includes(p.field))return reviewOne(state,id,decision,actor,now,role);
    const group=state.proposals.filter(x=>x.dealId===p.dealId&&x.sourceId===p.sourceId&&x.status==='pending'&&trio.includes(x.field));
    if(!group.includes(p))return {error:'Already reviewed.'};
    if(new Set(group.map(x=>x.field)).size!==group.length && decision==='accepted')return {error:'Resolve duplicate task fields before approving.'};
    let next=state;
    if(decision==='accepted'){
      const task=group.find(x=>x.field==='next action');
      const old=current(state,p.dealId,'next action');
      if(task && group.length!==3)return {error:'Capture the task, owner and due date together. Reject incomplete legacy proposals and recapture all three fields.'};
      if(!task && !old)return {error:'Capture a task with its owner and due date first.'};
      if(task && old && old!==task.edited.trim() && old!==current(state,p.dealId,'completed action')){
        const owner=current(state,p.dealId,'next action owner'),due=current(state,p.dealId,'next action due');
        if(!owner||!due)return {error:'Complete the previous task or assign its missing owner and due date first.'};
        next={...state,reviewHistory:[{id:'carry-'+task.id,dealId:p.dealId,field:'task.add',kind:'task.add',decision:'completed',value:old,owner,due,actor,when:now},...state.reviewHistory]};
      }
    }
    for(const item of group){
      const change=reviewOne(next,item.id,decision,actor,now,role);
      if(change.error)return {error:item.field+' · '+change.error};
      next={...next,...change};
    }
    return {reviewHistory:next.reviewHistory,proposals:next.proposals,reviewedFields:next.reviewedFields};
  }
  // Conservative transcript fallback. Never infer payment, clearance or an approval.
  function transcriptFacts(text,now,state){
    const facts=[];
    const activeFields=state?fieldsOf(state):null;
    const allowField=f=>!activeFields||activeFields.includes(f);
    function add(field,value,quote,confidence){facts.push({field,value,quote,line:0,origin:'transcript',...(typeof confidence==='number'?{confidence}:{})});}
    const capacities=[...text.matchAll(/\b(\d+(?:\.\d+)?)\s*(kwp?)\b/gi)];
    const capacity=capacities.at(-1);
    if(capacity && (capacities.length===1 || /\b(?:to|now)\s*$/i.test(text.slice(0,capacity.index))) && !/\b(?:not|maybe|either|or|might)\b/i.test(text))
      add('requirement',capacity[1]+(/p$/i.test(capacity[2])?' kWp':' kW'),capacity[0]);
    const budget=text.match(/(?:\bbudget(?: is| of)?\s*(?:₦|NGN)?\s*(\d+(?:\.\d+)?)\s*(?:million|m)|(?:₦|NGN)\s*(\d+(?:\.\d+)?)\s*(?:million|m)\s*budget)\b/i);
    if(budget&&!/\b(?:not|maybe|or|might|unapproved)\b/i.test(text)&& (text.match(/\bbudget\b/gi)||[]).length===1)
      add('amount',String(Math.round(Number(budget[1]||budget[2])*1e6)),budget[0]);
    const action=text.match(/\b([A-Z][a-z]+) (?:needs to|will|should|must) (confirm|check|inspect|send|prepare) ([^.!?\n]{2,180})/);
    if(action&&!/\b(?:not|might|maybe|unless|if|instead)\b/i.test(text)&&!/^(She|He|They|We|You|It|Someone|Team)$/.test(action[1])){
      add('next action',action[2]+' '+action[3],action[0]);
      add('next action owner',action[1],action[0]);
      const days=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
      const due=action[3].match(/\bby (Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/i);
      const date=new Date(Date.parse(now)+3600000);
      if(due&&Number.isFinite(date.getTime())){
        date.setUTCDate(date.getUTCDate()+(days.indexOf(due[1].toLowerCase())-date.getUTCDay()+7)%7);
        add('next action due',date.toISOString().slice(0,10),due[0]);
      }
    }
    const uncertain=/\b(?:not|maybe|might|either|unless|tbd|unconfirmed|roughly|approx|approximately|or)\b/i.test(text);
    if(!uncertain&&state){
      const skuMatch=text.match(/\bSKU[:\s#-]+([A-Z0-9][A-Z0-9._/-]{1,39})\b/i);
      if(skuMatch&&allowField('sku'))add('sku',skuMatch[1].toUpperCase(),skuMatch[0],0.78);
      const qtyMatches=[...text.matchAll(/\b(?:(?:quantity|qty)[:\s]+(\d+)|(\d+)\s+(?:units?|pcs|pieces))\b/gi)];
      if(qtyMatches.length===1){
        const q=qtyMatches[0][1]||qtyMatches[0][2];
        if(allowField('quantity'))add('quantity',q,qtyMatches[0][0],0.74);
        else if(allowField('unit count'))add('unit count',q,qtyMatches[0][0],0.74);
      }
      const seatMatches=[...text.matchAll(/\b(\d+)\s+seats?\b/gi)];
      if(seatMatches.length===1&&allowField('seat count'))add('seat count',seatMatches[0][1],seatMatches[0][0],0.76);
      const batchMatches=[...text.matchAll(/\bbatch(?:\s+size)?[:\s]+(\d+)\b/gi)];
      if(batchMatches.length===1&&allowField('batch size'))add('batch size',batchMatches[0][1],batchMatches[0][0],0.76);
      const leadMatch=text.match(/\blead\s+time(?:\s+is|\s+of)?[:\s]+(\d+\s+(?:days?|weeks?|months?))\b/i);
      if(leadMatch&&allowField('lead time'))add('lead time',leadMatch[1],leadMatch[0],0.75);
      const retMatch=text.match(/\b(?:monthly\s+)?retainer(?:\s+is|\s+of)?[:\s]+(?:₦|NGN|\$|USD|£|GBP|€|EUR)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(million|m|k)?\b/i);
      if(retMatch){
        const rawNum=Number(retMatch[1].replace(/,/g,''));
        const mult=/^m/i.test(retMatch[2]||'')?1e6:/^k$/i.test(retMatch[2]||'')?1e3:1;
        const val=Number.isFinite(rawNum)?String(Math.round(rawNum*mult)):'';
        if(val){
          if(allowField('monthly retainer'))add('monthly retainer',val,retMatch[0],0.74);
          else if(allowField('retainer'))add('retainer',val,retMatch[0],0.74);
        }
      }
    }
    return facts;
  }
  function reviewOne(state,id,decision,actor,now,role) {
    const p = state.proposals.find(x => x.id === id);
    if (!p || p.status !== 'pending') return {error:'This proposal has already been reviewed.'};
    if (!['accepted','rejected','unknown'].includes(decision)) return {error:'Choose a valid review decision.'};
    const value = p.edited.trim();
    const restoresUnknown = p.kind === 'dispute' && !value;
    if (decision === 'accepted') {
      if (current(state,p.dealId,p.field) !== p.previous) return {error:'Conflict: the approved value has changed. Compare the latest value before accepting.'};
      const error = restoresUnknown ? '' : validate(p.field,value,state,dealCurrency(state,p.dealId)); if (error) return {error};
    }
    if (role !== undefined && typeof KlozRules !== 'undefined') {
      const problem = KlozRules.canDecide(role,{field:p.field,decision,value,kind:p.kind,currency:dealCurrency(state,p.dealId)},{policy:KlozRules.policyOf(state),fieldDefs:state.fieldDefs});
      if (problem) return {error:problem};
    }
    const stored = (decision === 'accepted' && !restoresUnknown && isMoneyField(state, p.field)) ? String(amount(value)) : value;
    const reviewedFields = {...state.reviewedFields};
    if (decision === 'accepted') {
      if (restoresUnknown) delete reviewedFields[key(p.dealId,p.field)]; else reviewedFields[key(p.dealId,p.field)] = stored;
      if (p.field === 'next action') delete reviewedFields[key(p.dealId,'completed action')];
    }
    return {proposals:state.proposals.map(x => x.id === id ? {...x,status:decision} : x),reviewedFields,reviewHistory:[{...p,decision,value:decision === 'accepted' ? stored : '',proposedValue:value,actor,when:now},...state.reviewHistory]};
  }
  // A dispute asks to undo an approved value; it becomes a normal proposal that restores the earlier value.
  function dispute(state,historyId,reason,id,now) {
    const e = state.reviewHistory.find(x => x.id === historyId);
    if (!e || e.decision !== 'accepted') return {error:'Only approved changes can be disputed.'};
    const why = String(reason || '').trim();
    if (!why) return {error:'Say what is wrong with this value.'};
    if (why.length > 1000) return {error:'Keep the reason under 1,000 characters.'};
    if (current(state,e.dealId,e.field) !== e.value) return {error:'This value has changed since. Dispute the latest change instead.'};
    if (state.proposals.some(p => p.disputes === historyId && p.status === 'pending')) return {error:'This change is already disputed and waiting for review.'};
    const restore = typeof e.previous === 'string' ? e.previous : '';
    return {proposals:[...state.proposals,{id,sourceId:historyId,dealId:e.dealId,field:e.field,previous:e.value,edited:restore,quote:why,line:0,sourceText:'Dispute: '+why+'\nApproved value: '+e.value+' (by '+(e.actor || 'a member')+', '+e.when+')',status:'pending',kind:'dispute',disputes:historyId,createdAt:now}]};
  }
  function explain(state,p) {
    const lines = [];
    if (p.kind === 'dispute') lines.push('A teammate disputed an approved value: "'+p.quote+'"');
    else if (p.origin === 'ai') lines.push('Suggested by AI from the source text'+(typeof p.confidence === 'number' ? ' ('+Math.round(p.confidence*100)+'% confident)' : '')+'. Check the quoted words below.');
    else if (p.line) lines.push('Written in line '+p.line+' of the debrief.');
    else lines.push('Entered by the person who captured the debrief.');
    const was = current(state,p.dealId,p.field);
    lines.push((p.edited ? 'Changes '+p.field+' from "'+(was || 'Unknown')+'" to "'+p.edited+'".' : 'Sets '+p.field+' back to Unknown.'));
    lines.push('Nothing changes on the deal and nothing is sent to anyone until a person accepts.');
    return lines;
  }
  function deal(state,d) {
    const get = field => current(state,d.id,field);
    return {...d,currency:d && d.currency ? normCurrency(d.currency) : dealCurrency(state,d.id),stage:get('stage') || d.stage,value:get('amount') ? amount(get('amount')) : d.value,product:get('requirement') || d.product,closeDate:get('decision date') || 'Unknown',nextAction:get('next action'),actionOwner:get('next action owner'),actionDue:get('next action due'),actionDone:!!get('next action') && get('completed action') === get('next action')};
  }
  function tasks(state,today) {
    const all = [...DEALS,...(state.workspaceDeals || [])];
    const items = state.proposals.filter(p => p.status === 'pending' || p.status === 'unknown').map(p => ({id:p.id,dealId:p.dealId,title:(p.status === 'unknown' ? 'Resolve ' : 'Review ')+p.field,detail:p.edited || 'Needs your input',kind:p.status === 'unknown' ? 'Unresolved' : 'Review',priority:0,sample:!!all.find(d => d.id === p.dealId)?.sample}));
    all.forEach(d => {
      const x = deal(state,d);
      for(const e of ledger(state,d.id).tasks)items.push({id:e.id,dealId:d.id,title:e.value,detail:e.owner+' · '+e.due+(e.dueTime?' '+e.dueTime+' WAT':'')+(e.ownerId&&e.ownerId===state.user?.id&&!d.taskAcks?.[e.id]?' · Acknowledge in deal':''),kind:late(e,today)?'Overdue':'Next action',priority:late(e,today)?-1:1,due:e.due,sample:!!d.sample});
      if (x.nextAction && !x.actionDone) items.push({id:d.id+'-action',dealId:d.id,title:x.nextAction,detail:(x.actionOwner || 'Owner not set')+' · '+(x.actionDue || 'Due date not set'),kind:x.actionDue && x.actionDue < today ? 'Overdue' : 'Next action',priority:x.actionDue && x.actionDue < today ? -1 : 1,due:x.actionDue,sample:!!d.sample});
    });
    return items.sort((a,b) => a.priority-b.priority || (a.due || '9999').localeCompare(b.due || '9999'));
  }

  // Deal room: everything decided about one deal, newest first, plus what is still open.
  const isQuoteField = (state,field) => field === 'amount' || (/\b(?:quote|quotation)\b/i.test(field) && !/deposit|payment|receipt|balance|paid/i.test(field));
  function room(state,dealId) {
    const events = state.reviewHistory.filter(e => e.dealId === dealId);
    const accepted = events.filter(e => e.decision === 'accepted');
    const asc = list => [...list].reverse();
    return {
      timeline:events,
      stages:asc(accepted.filter(e => e.field === 'stage')).map(e => ({from:e.previous || 'Not set',to:e.value,actor:e.actor,when:e.when,undo:e.kind === 'dispute'})),
      quotes:asc(accepted.filter(e => isQuoteField(state,e.field))).map((e,i) => ({revision:i+1,field:e.field,from:e.previous || 'Not set',to:e.value || 'Unknown',actor:e.actor,when:e.when,undo:e.kind === 'dispute'})),
      decisions:state.proposals.filter(p => p.dealId === dealId && (p.status === 'pending' || p.status === 'unknown')).map(p => ({id:p.id,field:p.field,value:p.edited,status:p.status,dispute:p.kind === 'dispute',conflict:current(state,dealId,p.field) !== p.previous})),
    };
  }
  // Outbound email: built only from approved facts; a person copies it and records that.
  const emailOk = to => /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(String(to || '').trim());
  const emailFacts = ['requirement','amount','next action','next action due','decision date'];
  function approvedFacts(state,dealId) {
    return [...emailFacts,...defs(state).filter(d => !d.archived && isQuoteField(state,d.key)).map(d => d.key)]
      .filter(f => Object.prototype.hasOwnProperty.call(state.reviewedFields,key(dealId,f)) && state.reviewedFields[key(dealId,f)])
      .map(f => ({field:f,value:state.reviewedFields[key(dealId,f)]}));
  }
  function draftEmail(state,dealId,{to,name,sender}) {
    const d = [...DEALS,...(state.workspaceDeals || [])].find(x => x.id === dealId);
    if (!d) return {error:'Choose an existing deal first.'};
    const facts = approvedFacts(state,dealId);
    const currency = dealCurrency(state, dealId);
    const latestQuote = room(state, dealId).quotes.at(-1);
    const label = f => f === 'amount' ? 'Amount' : f.charAt(0).toUpperCase() + f.slice(1);
    const show = x => isMoneyField(state, x.field)
      ? currency + ' ' + amount(x.value).toLocaleString(currency === 'NGN' ? 'en-NG' : 'en-US', {maximumFractionDigits: 2})
      : x.value;
    const greet = String(name || '').trim() ? 'Hello ' + String(name).trim() + ',' : 'Hello,';
    const done = current(state,dealId,'completed action');
    const completed = done && done===current(state,dealId,'next action');
    const lines = facts.filter(x=>!completed || x.field!=='next action due').map(x => '- ' + (completed && x.field==='next action'?'Completed':label(x.field)) + ': ' + show(x));
    if (lines.length && latestQuote) {
      lines.push('- Approved quote version: Rev ' + latestQuote.revision + (latestQuote.actor ? ' (approved by ' + latestQuote.actor + ')' : ''));
    }
    const body = [greet,'',"Thank you for your time. Please review this summary for " + d.company + ':','',...(lines.length ? lines : ['- (No approved facts yet)']),'','Please reply if anything here is not right.','',String(sender || '').trim() || 'The team'].join('\n');
    return {subject:d.company + ' · summary and next step',body,facts,to:String(to || '').trim(),recipientOk:emailOk(to),empty:!facts.length,...(latestQuote ? {quoteRevision:latestQuote.revision} : {})};
  }
  // What changed in approved facts since an email was copied.
  function outboundDiff(state,record) {
    const now = approvedFacts(state,record.dealId), before = record.facts || [];
    const fields = [...new Set([...before.map(x => x.field),...now.map(x => x.field)])];
    return fields.map(f => ({field:f,was:before.find(x => x.field === f)?.value || '',now:now.find(x => x.field === f)?.value || ''})).filter(x => x.was !== x.now);
  }
  function recordOutbound(state,dealId,draft,id,actor,now) {
    if (!emailOk(draft.to)) return {error:'Check the recipient email address.'};
    if (draft.empty) return {error:'Approve at least one fact in Review before drafting an email.'};
    const fresh = draftEmail(state,dealId,{to:draft.to});
    if (JSON.stringify(fresh.facts) !== JSON.stringify(draft.facts)) return {error:'Approved facts changed. Check the refreshed draft before copying.'};
    return {outbound:[{id,dealId,to:draft.to,subject:draft.subject,body:draft.body,facts:draft.facts,status:'copied',actor,when:now,...(draft.quoteRevision ? {quoteRevision:draft.quoteRevision} : {})},...(state.outbound || [])]};
  }
  return {late,operation,ledger,trio,transcriptFacts,dealCurrency,isQuoteFieldForHealth:isQuoteField,room,emailOk,approvedFacts,draftEmail,outboundDiff,recordOutbound,dispute,explain,fields,core,templates,defs,fieldsOf,typeOf,defineField,archiveField,applyTemplate,key,current,validate,amount,capture,review,deal,tasks};
})();