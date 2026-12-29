//@ Pure deal presentation model; approved values remain owned by Workflow
const DealExperience = (() => {
  const stages = ['Discovery','Qualified','Evaluation','Proposal','Committed'];
  const CURRENCIES = ['NGN','USD','GBP','EUR'];
  const SYMBOLS = {NGN:'₦',USD:'$',GBP:'£',EUR:'€'};
  const normCurrency = code => {
    if (typeof KdPillars !== 'undefined' && KdPillars.normalizeCurrency) return KdPillars.normalizeCurrency(code);
    const upper = String(code || 'NGN').trim().toUpperCase();
    return CURRENCIES.includes(upper) ? upper : 'NGN';
  };
  const groupByCurrency = (items, getAmount) => {
    if (typeof KdPillars !== 'undefined' && KdPillars.groupTotalsByCurrency) return KdPillars.groupTotalsByCurrency(items, getAmount);
    const totals = {};
    for (const item of items) {
      const code = normCurrency(item && item.currency);
      const val = getAmount(item);
      if (!Number.isFinite(val) || val <= 0) continue;
      totals[code] = (totals[code] || 0) + val;
    }
    const parts = CURRENCIES.filter(c => (totals[c] || 0) > 0).map(c => SYMBOLS[c] + totals[c].toLocaleString('en-US',{maximumFractionDigits:2}));
    return { totals, formatted: parts.length ? parts.join(' · ') : SYMBOLS.NGN + '0' };
  };
  function pipeline(deals,state) {
    const live=deals.filter(d=>!d.sample && !d.closedStatus);
    const grouped=groupByCurrency(live,d=>Number(d.value)||0);
    const query=(state.dealQuery || '').trim().toLowerCase();
    const visible=deals.filter(d=>(state.dealScope==='live'?!d.sample:state.dealScope==='sample'?!!d.sample:true) && (!state.dealStage || d.stage===state.dealStage) && (!query || [d.company,d.owner,d.contact,d.contactName,d.product].some(v=>String(v || '').toLowerCase().includes(query))));
    return {visible,value:live.reduce((n,d)=>n+(Number(d.value)||0),0),totalsByCurrency:grouped.totals,formattedValue:grouped.formatted,active:live.filter(d=>d.stage!=='Committed').length,liveCount:live.length,stages:stages.map(stage=>({stage,count:live.filter(d=>d.stage===stage).length,share:live.length?live.filter(d=>d.stage===stage).length/live.length:0}))};
  }
  function nextStage(stage) {const i=stages.indexOf(stage);return i>=0?stages[i+1] || '':'';}
  const CUR_TOKEN_RE = /NGN|USD|GBP|EUR|₦|\$|£|€/gi;
  const CUR_TOKEN_MAP = {NGN:'NGN','₦':'NGN',USD:'USD','$':'USD',GBP:'GBP','£':'GBP',EUR:'EUR','€':'EUR'};
  function formatFact(value,type,currency='NGN') {
    if(value===undefined || value===null || String(value).trim()==='' || value==='Unknown') return 'Not recorded';
    const str=String(value).trim();
    if(type==='currency' || type==='number') {
      if(type==='currency') {
        const tokens=str.match(CUR_TOKEN_RE) || [];
        const target=normCurrency(currency);
        if(tokens.length>1 || (tokens.length===1 && CUR_TOKEN_MAP[tokens[0].toUpperCase()]!==target)) return str;
      }
      const cleaned=str.replace(/NGN|USD|GBP|EUR|₦|\$|£|€|,|\s/gi,'');
      if(cleaned && /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) {
        const n=Number(cleaned);
        if(Number.isFinite(n)) return (type==='currency'?SYMBOLS[normCurrency(currency)]:'')+(n===0?0:n).toLocaleString('en-US',{maximumFractionDigits:2});
      }
    }
    if(type==='date' && /^\d{4}-\d{2}-\d{2}/.test(str)) {
      const date=new Date(str.slice(0,10)+'T12:00:00Z');
      if(Number.isFinite(date.getTime())) return date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
    }
    return String(value);
  }
  function topics(state,dealId,limit=3) {
    const found=[];
    const add=label=>{const clean=String(label || '').trim();if(clean && !found.includes(clean) && found.length<limit)found.push(clean);};
    const requirement=Workflow.current(state,dealId,'requirement');
    if(requirement)add(requirement.split(/\s+[+/]\s+/)[0].slice(0,32));
    const dealObj=[...(typeof DEALS!=='undefined'?DEALS:[]),...(state.workspaceDeals || [])].find(d=>d.id===dealId);
    const sym=SYMBOLS[normCurrency(dealObj && dealObj.currency)];
    const amountKey=Workflow.key(dealId,'amount');
    if(Object.prototype.hasOwnProperty.call(state.reviewedFields,amountKey)) {
      const amount=Workflow.amount(state.reviewedFields[amountKey]);
      if(Number.isFinite(amount) && amount>0)add(sym+(amount>=1e9 ? String(Number((amount/1e9).toFixed(1)))+'bn' : amount>=1e6 ? String(Number((amount/1e6).toFixed(1)))+'m' : amount>=1e3 ? String(Number((amount/1e3).toFixed(1)))+'k' : amount.toLocaleString('en-US')));
    }
    const evidence=(state.captures || []).filter(c=>c.dealId===dealId).map(c=>c.text).join('\n');
    const signals=[['Pricing',/\b(pricing|price|quote|cost|budget)\b/i],['Scope',/\b(scope|requirement|deliverable)\b/i],['Procurement',/\b(procurement|vendor|purchase)\b/i],['Contract',/\b(contract|agreement|terms)\b/i],['Timeline',/\b(timeline|deadline|schedule|kick.?off)\b/i],['Integration',/\b(integration|api|implementation)\b/i],['Delivery',/\b(delivery|deployment|installation)\b/i],['Support',/\b(support|training|maintenance)\b/i],['Security',/\b(security|compliance|privacy)\b/i]];
    for(const [label,pattern] of signals)if(pattern.test(evidence))add(label);
    return found;
  }
  function activity(state,deal,today) {
    if(deal.sample)return {label:'Illustrative record',tone:'neutral',idleDays:null};
    if(deal.nextAction && !deal.actionDone && deal.actionDue && deal.actionDue<today)return {label:'Follow-up overdue',tone:'red',idleDays:null};
    const stamps=[...(state.reviewHistory || []),...(state.captures || [])].filter(e=>e.dealId===deal.id).map(e=>Date.parse(e.when || e.createdAt || '')).filter(Number.isFinite);
    const latest=stamps.length?Math.max(...stamps):0;
    const start=Date.parse(today+'T00:00:00Z');
    const idleDays=latest && Number.isFinite(start)?Math.max(0,Math.floor((start-Date.parse(new Date(latest).toISOString().slice(0,10)+'T00:00:00Z'))/86400000)):null;
    if(idleDays===0)return {label:'Active today',tone:'green',idleDays};
    if(idleDays!==null && idleDays>10)return {label:'Idle '+idleDays+'d',tone:'red',idleDays};
    if(deal.nextAction && !deal.actionDone && deal.actionDue===today)return {label:'Follow-up due',tone:'amber',idleDays};
    if(idleDays!==null)return {label:idleDays===1?'Active yesterday':'Active '+idleDays+'d ago',tone:'neutral',idleDays};
    return {label:'No activity yet',tone:'neutral',idleDays};
  }
  function committee(deal) {
    const name=String(deal?.contactName || deal?.contact || '').trim();
    if(!name)return [];
    const email=String(deal.contactEmail || '').trim(),phone=String(deal.contactPhone || '').trim();
    return [{name,initial:name.slice(0,1).toUpperCase(),role:String(deal.contactRole || deal.contactTitle || 'Recorded contact'),email:Workflow.emailOk(email)?email:'',phone:/^\+?[\d\s()/-]{7,}$/.test(phone)?phone:''}];
  }
  return {pipeline,nextStage,stages,formatFact,topics,activity,committee};
})();
