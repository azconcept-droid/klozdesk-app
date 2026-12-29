//@ Pure setup decisions; never replace existing customer fields automatically.
const Onboarding = {
  shouldStart(data, userId, isOwner = data.workspaceId === userId) {
    return isOwner && !data.onboarding && Array.isArray(data.fieldDefs) && data.fieldDefs.length === 0 && !(data.workspaceDeals || []).length && !(data.captures || []).length && !(data.proposals || []).length && !(data.reviewHistory || []).length;
  },
  complete(state, draft) {
    if (!['Other', ...Object.keys(Workflow.templates)].includes(draft.industry)) return {error:'Choose your industry.'};
    const amount = Number(String(draft.amount).replace(/,/g,'').trim());
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(String(draft.amount).trim()) || !Number.isFinite(amount) || amount < 0 || amount > 1e12) return {error:'Enter a sign-off amount from 0 to 1,000,000,000,000.'};
    const validPolicies = ['deposit-before-work', 'invoice-on-credit', 'no-payment-required'];
    if (draft.releasePolicy !== undefined && !validPolicies.includes(draft.releasePolicy)) return {error:'Choose a valid release policy.'};
    const existing = Workflow.defs(state);
    const selected = draft.fields;
    if (!Array.isArray(selected) || selected.length > 40 || new Set(selected.map(f => f.key)).size !== selected.length) return {error:'Choose up to 40 unique fields.'};
    const additions = selected.filter(f => !existing.some(e => e.key === f.key));
    if (existing.length + additions.length > 40) return {error:'Your workspace can hold up to 40 custom fields.'};
    return {fieldDefs:[...existing.map(f => { const choice = selected.find(e => e.key === f.key); return choice ? {...f,archived:!!choice.archived} : f; }),...additions],policy:{...state.policy,signoffAmount:amount,...(draft.releasePolicy ? {releasePolicy:draft.releasePolicy} : {})},onboarding:{industry:draft.industry,status:'completed'}};
  }
};
