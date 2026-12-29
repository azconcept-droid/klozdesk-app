//@ Pure approved-fact pipeline signals; samples and proposed amounts never enter live totals
const PipelineHealth = (() => {
  const CURRENCIES = ['NGN','USD','GBP','EUR'];
  const SYMBOLS = {NGN:'₦',USD:'$',GBP:'£',EUR:'€'};
  const groupByCurrency = (items, getAmount) => {
    if (typeof KdPillars !== 'undefined' && KdPillars.groupTotalsByCurrency) return KdPillars.groupTotalsByCurrency(items, getAmount);
    const totals = {};
    for (const item of items) {
      const raw = String((item && item.currency) || 'NGN').trim().toUpperCase();
      const code = CURRENCIES.includes(raw) ? raw : 'NGN';
      const val = getAmount(item);
      if (!Number.isFinite(val) || val <= 0) continue;
      totals[code] = (totals[code] || 0) + val;
    }
    const parts = CURRENCIES.filter(c => (totals[c] || 0) > 0).map(c => SYMBOLS[c] + totals[c].toLocaleString('en-US', { maximumFractionDigits: 2 }));
    return { totals, formatted: parts.length ? parts.join(' · ') : SYMBOLS.NGN + '0' };
  };
  function idleDays(state,dealId,today) {
    const stamps=[...(state.reviewHistory || []),...(state.captures || [])].filter(e=>e.dealId===dealId).map(e=>Date.parse(e.when || e.createdAt || '')).filter(Number.isFinite);
    if(!stamps.length)return null;
    const latest=new Date(Math.max(...stamps)).toISOString().slice(0,10);
    return Math.max(0,Math.floor((Date.parse(today+'T00:00:00Z')-Date.parse(latest+'T00:00:00Z'))/86400000));
  }
  function calculate(state,today) {
    const live=(state.workspaceDeals || []).filter(d=>!d.sample && !d.closedStatus);
    const value=d=>{const raw=state.reviewedFields[Workflow.key(d.id,'amount')];return raw && Number.isFinite(Workflow.amount(raw)) ? Workflow.amount(raw) : 0;};
    const active=live.map(d=>Workflow.deal(state,d)).filter(d=>d.stage!=='Committed');
    const overdue=active.filter(d=>(d.nextAction && !d.actionDone && d.actionDue && d.actionDue<today)||Workflow.ledger(state,d.id).tasks.some(t=>Workflow.late(t,today)));
    const missing=active.filter(d=>(!d.nextAction && !Workflow.ledger(state,d.id).tasks.length) || (!d.actionDone && (!d.actionDue || !d.actionOwner)));
    const pending=active.filter(d=>state.proposals.some(p=>p.dealId===d.id && p.status==='pending' && Workflow.isQuoteFieldForHealth(state,p.field)));
    const signoff=active.filter(d=>state.proposals.some(p=>p.dealId===d.id && p.status==='pending' && KlozRules.riskOf({field:p.field,decision:'accepted',value:p.edited || '',kind:p.kind,currency:d.currency},{policy:KlozRules.policyOf(state),fieldDefs:state.fieldDefs})==='high'));
    const stalled=active.filter(d=>(idleDays(state,d.id,today) || 0)>10);
    const uncited=active.filter(d=>!state.reviewHistory.some(e=>e.dealId===d.id && e.decision==='accepted' && e.kind!=='dispute' && e.quote && e.sourceText));
    const risks=new Set([...overdue,...missing,...pending,...signoff,...stalled].map(d=>d.id));
    const exposedDeals=active.filter(d=>risks.has(d.id));
    return {
      active:active.length,
      pipeline:active.reduce((n,d)=>n+value(d),0),
      pipelineByCurrency:groupByCurrency(active,value),
      overdue,missing,pending,signoff,stalled,uncited,
      auditRate:active.length?Math.round((active.length-uncited.length)/active.length*100):null,
      exposed:exposedDeals.reduce((n,d)=>n+value(d),0),
      exposedByCurrency:groupByCurrency(exposedDeals,value),
      awaiting:pending.reduce((n,d)=>n+value(d),0),
      awaitingByCurrency:groupByCurrency(pending,value)
    };
  }
  return {calculate,idleDays};
})();
