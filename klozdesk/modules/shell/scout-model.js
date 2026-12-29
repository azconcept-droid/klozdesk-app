//@ Kloza / Scout workspace search, briefing & grounded AI context engine
const ScoutSearch = (() => {
  const allDeals = state => { const ws = state.workspaceDeals || []; const ids = new Set(ws.map(d => d.id)); return [...ws, ...DEALS.filter(d => !ids.has(d.id))]; };
  const company = (state, id) => allDeals(state).find(d => d.id === id)?.company || 'Unavailable deal';
  const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR'];
  const SYMBOLS = { NGN: '₦', USD: '$', GBP: '£', EUR: '€' };
  const normCurrency = code => {
    if (typeof KdPillars !== 'undefined' && KdPillars.normalizeCurrency) return KdPillars.normalizeCurrency(code);
    const upper = String(code || 'NGN').trim().toUpperCase();
    return CURRENCIES.includes(upper) ? upper : 'NGN';
  };
  const dealCurrency = (state, id) => normCurrency(allDeals(state).find(d => d.id === id)?.currency);
  const approvedAmount = (state, id) => {
    const key = Workflow.key(id, 'amount');
    return Object.prototype.hasOwnProperty.call(state.reviewedFields || {}, key) ? Workflow.amount(state.reviewedFields[key]) : 0;
  };
  const formatMoney = (amount, currency = 'NGN') => {
    const cur = normCurrency(currency);
    if (!amount || !Number.isFinite(amount)) return (SYMBOLS[cur] || '₦') + '0';
    if (typeof DealExperience !== 'undefined' && DealExperience.formatFact) return DealExperience.formatFact(amount, 'currency', cur);
    if (typeof KdPillars !== 'undefined' && KdPillars.formatMoney) return KdPillars.formatMoney(amount, cur);
    return (SYMBOLS[cur] || '₦') + (amount === 0 ? 0 : amount).toLocaleString('en-US', { maximumFractionDigits: 2 });
  };
  const groupTotals = (items, getAmount) => {
    if (typeof KdPillars !== 'undefined' && KdPillars.groupTotalsByCurrency) return KdPillars.groupTotalsByCurrency(items, getAmount);
    const totals = {};
    for (const item of items) {
      const code = normCurrency(item && item.currency);
      const val = getAmount(item);
      if (!Number.isFinite(val) || val <= 0) continue;
      totals[code] = (totals[code] || 0) + val;
    }
    const parts = CURRENCIES.filter(c => (totals[c] || 0) > 0).map(c => formatMoney(totals[c], c));
    return { totals, formatted: parts.length ? parts.join(' · ') : formatMoney(0, 'NGN') };
  };
  const CUR_TOKEN_MAP = { NGN: 'NGN', '₦': 'NGN', USD: 'USD', '$': 'USD', GBP: 'GBP', '£': 'GBP', EUR: 'EUR', '€': 'EUR' };
  const formatProposedValue = (state, field, raw, dealId) => {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (KlozRules.isMoneyField(field, state.fieldDefs)) {
      const target = dealCurrency(state, dealId);
      const tokens = val.match(/NGN|USD|GBP|EUR|₦|\$|£|€/gi) || [];
      if (tokens.length > 1 || (tokens.length === 1 && CUR_TOKEN_MAP[tokens[0].toUpperCase()] !== target)) {
        return val;
      }
      const num = KlozRules.toAmount(val);
      if (Number.isFinite(num) && num > 0) return formatMoney(num, target);
    }
    return val;
  };
  const dealResult = (state, deal, target = 'deal') => {
    const live = Workflow.deal(state, deal);
    const cur = normCurrency(live.currency || deal.currency);
    const amt = approvedAmount(state, deal.id);
    const meta = [live.stage || deal.stage, amt ? formatMoney(amt, cur) + ' approved' : ''].filter(Boolean).join(' · ');
    return {
      id: 'deal-' + deal.id + '-' + target,
      dealId: deal.id,
      target,
      kind: target === 'outreach' ? 'Email draft' : 'Deal',
      title: deal.company,
      stage: live.stage || deal.stage || '',
      amountLabel: amt ? formatMoney(amt, cur) : '',
      detail: (deal.sample ? 'Demonstration record · ' : '') + (deal.product || 'No requirement recorded') + (meta ? ' · ' + meta : '')
    };
  };
  const proposalResult = (state, p, kind = 'Review') => {
    const formatted = formatProposedValue(state, p.field, p.edited, p.dealId);
    return {
      id: 'proposal-' + p.id,
      dealId: p.dealId,
      proposalId: p.id,
      target: 'review',
      kind,
      title: company(state, p.dealId) + ' · ' + p.field,
      detail: formatted ? 'Proposed: ' + formatted : 'Needs a reviewer to resolve this field',
      quote: p.quote || ''
    };
  };
  function signoff(state) {
    const deals = allDeals(state);
    return (state.proposals || []).filter(p => {
      if (p.status !== 'pending') return false;
      const deal = deals.find(d => d.id === p.dealId && !d.sample);
      if (!deal) return false;
      return KlozRules.riskOf({ field: p.field, decision: 'accepted', value: p.edited || '', kind: p.kind, currency: deal.currency }, { policy: KlozRules.policyOf(state), fieldDefs: state.fieldDefs }) === 'high';
    });
  }
  function summary(state, today) {
    const realDeals = allDeals(state).filter(d => !d.sample);
    const health = PipelineHealth.calculate(state, today);
    const liveIds = new Set(realDeals.map(d => d.id));
    const pendingProposals = (state.proposals || []).filter(p => liveIds.has(p.dealId) && p.status === 'pending');
    const signoffItems = signoff(state);
    const captures = state.captures || [];
    const grouped = health.pipelineByCurrency || groupTotals(realDeals.map(d => Workflow.deal(state, d)).filter(d => d.stage !== 'Committed'), d => approvedAmount(state, d.id));
    return {
      dealCount: health.active,
      realDealCount: health.active,
      approvedTotal: health.pipeline,
      approvedByCurrency: grouped.totals,
      missing: health.missing,
      approvedLabel: grouped.formatted,
      pendingCount: pendingProposals.length,
      signoffCount: signoffItems.length,
      overdueCount: health.overdue.length,
      captureCount: captures.length
    };
  }
  function briefing(state, today) {
    const items = [];
    const seen = new Set();
    const realDeals = allDeals(state).filter(d => !d.sample);
    const pool = realDeals.length ? realDeals : allDeals(state);

    signoff(state).forEach(p => {
      if (items.length >= 3 || seen.has('p:' + p.id)) return;
      seen.add('p:' + p.id);
      const co = company(state, p.dealId);
      const formatted = formatProposedValue(state, p.field, p.edited, p.dealId);
      const prevFormatted = p.previous ? formatProposedValue(state, p.field, p.previous, p.dealId) : '';
      items.push({
        id: 'brief-signoff-' + p.id,
        rank: items.length + 1,
        tone: 'rose',
        title: co,
        subtitle: (formatted ? formatted + ' proposed' : 'Sign-off needed') + (prevFormatted ? ' (was ' + prevFormatted + ')' : ' · Manager sign-off'),
        actionLabel: 'Review',
        result: proposalResult(state, p, 'Sign-off')
      });
    });

    Workflow.tasks(state, today).filter(t => t.kind === 'Overdue' && !t.sample).forEach(t => {
      if (items.length >= 3 || seen.has('d:' + t.dealId)) return;
      seen.add('d:' + t.dealId);
      const co = company(state, t.dealId);
      items.push({
        id: 'brief-overdue-' + t.id,
        rank: items.length + 1,
        tone: 'amber',
        title: co,
        subtitle: 'Overdue: ' + t.title,
        actionLabel: 'Open',
        result: { id: 'task-' + t.id, dealId: t.dealId, target: 'deal', kind: 'Overdue', title: co, detail: t.title }
      });
    });

    pool.forEach(d => {
      if (items.length >= 3 || seen.has('d:' + d.id)) return;
      const live = Workflow.deal(state, d);
      const cur = normCurrency(live.currency || d.currency);
      const nextAction = Workflow.current(state, d.id, 'next action');
      const nextOwner = Workflow.current(state, d.id, 'next action owner');
      const amt = approvedAmount(state, d.id);
      const readyDraft = !d.sample && Workflow.approvedFacts(state, d.id).length > 0;
      seen.add('d:' + d.id);
      if (!nextAction || !nextOwner) {
        items.push({
          id: 'brief-gap-' + d.id,
          rank: items.length + 1,
          tone: 'amber',
          title: d.company,
          subtitle: 'Missing next step · ' + (live.stage || d.stage || 'Discovery') + (amt ? ' · ' + formatMoney(amt, cur) : ''),
          actionLabel: 'Open',
          result: dealResult(state, d, 'deal')
        });
      } else {
        items.push({
          id: 'brief-ready-' + d.id,
          rank: items.length + 1,
          tone: 'emerald',
          title: d.company,
          subtitle: nextAction + (amt ? ' · ' + formatMoney(amt, cur) : ''),
          actionLabel: readyDraft ? 'Draft' : 'Open',
          result: dealResult(state, d, readyDraft ? 'outreach' : 'deal')
        });
      }
    });

    return items.slice(0, 3);
  }
  function aiContext(state, today) {
    const s = summary(state, today);
    const deals = allDeals(state).slice(0, 30).map(d => {
      const live = Workflow.deal(state, d);
      const cur = normCurrency(live.currency || d.currency);
      const amt = approvedAmount(state, d.id);
      const facts = Workflow.approvedFacts(state, d.id).map(f => `${f.field}: ${f.value}`).join('; ');
      return `- ${d.company}${d.sample ? ' [SAMPLE]' : ''} | Currency: ${cur} | Stage: ${live.stage || d.stage} | Approved amount: ${amt ? formatMoney(amt, cur) : 'Not approved yet'} | Owner: ${live.owner || d.owner || 'Unassigned'} | Product: ${d.product || 'None'}${facts ? ' | Approved facts: ' + facts : ''}`;
    });
    const allDealsList = allDeals(state);
    const pending = (state.proposals || []).filter(p => p.status === 'pending').slice(0, 25).map(p => {
      const deal = allDealsList.find(d => d.id === p.dealId);
      const risk = KlozRules.riskOf({ field: p.field, decision: 'accepted', value: p.edited || '', kind: p.kind, currency: deal?.currency }, { policy: KlozRules.policyOf(state), fieldDefs: state.fieldDefs });
      return `- [${risk.toUpperCase()}] ${company(state, p.dealId)} · ${p.field}: "${formatProposedValue(state, p.field, p.edited, p.dealId) || 'Unresolved'}" (prev: "${p.previous || 'None'}") | Quote: "${(p.quote || '').slice(0, 140)}"`;
    });
    const captures = (state.captures || []).slice(0, 12).map(c => `- ${company(state, c.dealId)} (${c.when || ''}): ${c.text.slice(0, 260).replace(/\s+/g, ' ')}`);
    const pb = typeof KdPillars !== 'undefined' ? KdPillars.normalizePlaybook(state.playbook) : { positioning: '', pricingRules: '', objections: '', tone: '' };
    const pbLines = [
      pb.positioning ? `- Positioning & ICP: ${pb.positioning}` : '',
      pb.pricingRules ? `- Pricing & terms guardrails: ${pb.pricingRules}` : '',
      pb.objections ? `- Objection playbook: ${pb.objections}` : '',
      pb.tone ? `- Brand tone: ${pb.tone}` : ''
    ].filter(Boolean);
    return [
      `Today: ${today}`,
      `Summary: ${s.realDealCount} active real deals, ${s.approvedLabel} total approved pipeline, ${s.pendingCount} pending reviews (${s.signoffCount} need manager/owner sign-off), ${s.overdueCount} overdue follow-ups, ${s.captureCount} captured debriefs.`,
      ...(pbLines.length ? [`Workspace Sales Playbook (use these rules and tone when answering or drafting):\n${pbLines.join('\n')}`] : []),
      `Deals:\n${deals.length ? deals.join('\n') : '(none)'}`,
      `Pending proposals awaiting human approval:\n${pending.length ? pending.join('\n') : '(none)'}`,
      `Recent captured debriefs:\n${captures.length ? captures.join('\n') : '(none)'}`
    ].join('\n\n');
  }
  function matchesTokens(haystack, normalized, tokens) {
    const text = haystack.toLowerCase();
    if (text.includes(normalized)) return true;
    if (tokens.length <= 1) return false;
    return tokens.every(tok => text.includes(tok));
  }
  function search(state, input, today, previous = []) {
    const query = String(input || '').trim();
    const normalized = query.toLowerCase();
    if (!query) {
      const recent = [...(state.workspaceDeals || [])].reverse().concat(DEALS).slice(0, 5);
      return { intent: 'recent', answer: 'Jump back into your workspace', results: recent.map(d => dealResult(state, d)) };
    }
    if (/first|prioriti[sz]e|most urgent|highest priority/.test(normalized) && previous.some(r => r.proposalId)) {
      const ids = new Set(previous.map(r => r.proposalId));
      const pending = signoff(state).filter(p => ids.has(p.id));
      const overdue = new Set(PipelineHealth.calculate(state, today).overdue.map(d => d.id));
      pending.sort((a, b) => Number(overdue.has(b.dealId)) - Number(overdue.has(a.dealId)));
      const first = pending[0];
      if (!first) return { intent: 'priority', answer: 'Those changes no longer need sign-off.', results: [] };
      const tied = pending.filter(p => overdue.has(p.dealId) === overdue.has(first.dealId)).length;
      const reason = overdue.has(first.dealId) ? 'This deal has an overdue follow-up.' : 'This change needs manager or owner sign-off.';
      return { intent: 'priority', answer: 'Review ' + company(state, first.dealId) + ' first. ' + reason + (tied > 1 ? ' ' + tied + ' changes share that priority, so I kept their original order.' : '') + ' Compare the proposed value with its source before deciding.', results: [proposalResult(state, first, 'Sign-off')] };
    }
    if (/missing|incomplete/.test(normalized) && /step|action|owner|date/.test(normalized)) {
      const missing = PipelineHealth.calculate(state, today).missing;
      return { intent: 'gaps', answer: missing.length + ' active deals have an incomplete next step.', results: missing.map(d => ({ ...dealResult(state, d), detail: 'Missing ' + [!d.nextAction && 'next action', !d.actionOwner && 'owner', !d.actionDue && 'due date'].filter(Boolean).join(', ') })) };
    }
    if (/sign.?off|approval|approve|manager/.test(normalized)) {
      const pending = signoff(state);
      return {
        intent: 'signoff',
        answer: pending.length ? pending.length + ' proposed change' + (pending.length === 1 ? '' : 's') + ' need manager or owner sign-off' : 'No proposed changes need manager or owner sign-off',
        results: pending.map(p => proposalResult(state, p, 'Sign-off')).slice(0, 10)
      };
    }
    if (/draft|email|outreach|write|follow.?up/.test(normalized) && !/^which\s+email\s+drafts/i.test(normalized) && !/overdue/.test(normalized)) {
      const targetDeal = allDeals(state).find(d => !d.sample && normalized.includes(String(d.company || '').toLowerCase()));
      if (targetDeal) {
        const inlineDraft = buildInlineDraft(state, targetDeal.id);
        return {
          intent: 'inline_draft',
          answer: inlineDraft.rationale,
          results: [dealResult(state, targetDeal, 'outreach')],
          inlineDraft
        };
      }
    }
    if (/overdue|late|follow.?up/.test(normalized)) {
      const tasks = Workflow.tasks(state, today).filter(t => t.kind === 'Overdue' && !t.sample);
      return {
        intent: 'overdue',
        answer: tasks.length ? tasks.length + ' overdue follow-up' + (tasks.length === 1 ? '' : 's') : 'No overdue follow-ups',
        results: tasks.slice(0, 10).map(t => ({ id: 'task-' + t.id, dealId: t.dealId, target: 'deal', kind: 'Overdue', title: company(state, t.dealId), detail: t.title + ' · ' + t.detail }))
      };
    }
    if (/draft|email|outreach/.test(normalized)) {
      const ready = allDeals(state).filter(d => !d.sample && Workflow.approvedFacts(state, d.id).length > 0);
      return {
        intent: 'drafts',
        answer: ready.length ? ready.length + ' deal' + (ready.length === 1 ? '' : 's') + ' have approved facts for an email draft' : 'No deals have approved facts ready for an email draft',
        results: ready.slice(0, 10).map(d => dealResult(state, d, 'outreach'))
      };
    }
    if (/stalled|idle/.test(normalized)) {
      const stalled = allDeals(state).filter(d => !d.sample && d.stage !== 'Committed' && DealExperience.activity(state, Workflow.deal(state, d), today).tone === 'red' && /^Idle/.test(DealExperience.activity(state, Workflow.deal(state, d), today).label));
      return {
        intent: 'stalled',
        answer: stalled.length ? stalled.length + ' stalled deal' + (stalled.length === 1 ? '' : 's') : 'No deals have been idle for more than 10 days',
        results: stalled.slice(0, 10).map(d => dealResult(state, d))
      };
    }
    if (/pipeline|summary|overview|briefing|status|health/.test(normalized)) {
      const s = summary(state, today);
      const active = allDeals(state).filter(d => !d.sample && Workflow.deal(state, d).stage !== 'Committed');
      return {
        intent: 'summary',
        answer: `You have ${s.realDealCount} active deal${s.realDealCount === 1 ? '' : 's'}${s.approvedTotal > 0 ? ' totaling ' + s.approvedLabel + ' approved' : ''}, ${s.pendingCount} pending review${s.pendingCount === 1 ? '' : 's'}${s.signoffCount ? ' (' + s.signoffCount + ' needing sign-off)' : ''}, and ${s.overdueCount} overdue follow-up${s.overdueCount === 1 ? '' : 's'}. ${s.missing.length} active deals lack a next action, owner or due date.`,
        results: active.map(d => dealResult(state, d))
      };
    }
    const amountMatch = normalized.match(/(?:over|above|exceed(?:ing)?|greater than|more than)\s*((?:ngn|usd|gbp|eur)(?![a-z])|₦|\$|£|€)?\s*([\d,.]+)\s*(billion|bn|million|m|thousand|k)?(?:\s*(?:in\s+)?((?:ngn|usd|gbp|eur)(?![a-z])|₦|\$|£|€))?/i);
    if (amountMatch) {
      const curMap = { ngn: 'NGN', '₦': 'NGN', usd: 'USD', '$': 'USD', gbp: 'GBP', '£': 'GBP', eur: 'EUR', '€': 'EUR' };
      const rawCur = amountMatch[1] || amountMatch[4] || '';
      const reqCur = rawCur ? (curMap[rawCur.toLowerCase()] || '') : '';
      const base = Number(amountMatch[2].replace(/,/g, ''));
      const unit = amountMatch[3] || '';
      const threshold = base * (['billion', 'bn'].includes(unit) ? 1e9 : ['million', 'm'].includes(unit) ? 1e6 : ['thousand', 'k'].includes(unit) ? 1e3 : 1);
      const matches = allDeals(state).filter(d => !d.sample && (!reqCur || dealCurrency(state, d.id) === reqCur) && approvedAmount(state, d.id) > threshold);
      return {
        intent: 'amount',
        answer: matches.length ? matches.length + ' deal' + (matches.length === 1 ? '' : 's') + ' above the requested approved amount' : 'No deals exceed that approved amount',
        results: matches.slice(0, 10).map(d => ({ ...dealResult(state, d), detail: formatMoney(approvedAmount(state, d.id), dealCurrency(state, d.id)) + ' approved' }))
      };
    }
    const stop = new Set(['the', 'a', 'an', 'is', 'are', 'of', 'for', 'to', 'in', 'on', 'about', 'what', 'which', 'show', 'me', 'my', 'deals', 'deal', 'kloza', 'tell']);
    const tokens = normalized.split(/[^a-z0-9₦$£€]+/i).filter(t => t.length >= 2 && !stop.has(t));
    const deals = allDeals(state).filter(d => {
      const cur = dealCurrency(state, d.id);
      const blob = [d.company, d.product, d.hq, d.owner, d.contact, d.contactName, d.stage, cur, formatMoney(approvedAmount(state, d.id), cur)].filter(Boolean).join(' ');
      return matchesTokens(blob, normalized, tokens);
    });
    const proposals = (state.proposals || []).filter(p => {
      if (p.status !== 'pending' && p.status !== 'unknown') return false;
      const blob = [company(state, p.dealId), p.field, p.edited, p.sourceText, p.quote].filter(Boolean).join(' ');
      return matchesTokens(blob, normalized, tokens);
    });
    const evidence = (state.captures || []).filter(c => {
      const blob = [company(state, c.dealId), c.text].filter(Boolean).join(' ');
      return matchesTokens(blob, normalized, tokens);
    }).map(c => ({
      id: 'evidence-' + c.id,
      dealId: c.dealId,
      target: 'evidence',
      kind: 'Captured evidence',
      title: company(state, c.dealId),
      detail: 'Open the captured debrief in Deal Room',
      quote: c.text.split('\n').find(line => {
        const low = line.toLowerCase();
        return low.includes(normalized) || (tokens.length > 0 && tokens.some(t => low.includes(t)));
      }) || c.text.slice(0, 240)
    }));
    const results = [...deals.map(d => dealResult(state, d)), ...proposals.map(p => proposalResult(state, p)), ...evidence].slice(0, 12);
    return {
      intent: 'search',
      answer: results.length ? results.length + ' matching workspace record' + (results.length === 1 ? '' : 's') : 'No matching workspace records',
      results
    };
  }
  function buildInlineDraft(state, dealId, opts = {}) {
    const deal = allDeals(state).find(d => d.id === dealId);
    const co = deal ? deal.company : company(state, dealId);
    const defaultTo = (opts.to !== undefined ? opts.to : (deal && (deal.contactEmail || (deal.contact && String(deal.contact).includes('@') ? deal.contact : ''))) || '');
    const sender = (state.user && (state.user.name || state.user.email)) || 'Workspace member';
    const draft = Workflow.draftEmail(state, dealId, { to: defaultTo, name: opts.name || '', sender });
    const amt = approvedAmount(state, dealId);
    const cur = dealCurrency(state, dealId);
    const stage = Workflow.current(state, dealId, 'stage') || (deal && deal.stage) || 'Proposal';
    const bp = typeof KdPillars !== 'undefined' && KdPillars.deriveOutboundBlueprintState
      ? KdPillars.deriveOutboundBlueprintState({ empty: draft.empty, recipientOk: draft.recipientOk })
      : { state: draft.empty ? 'MISSING_APPROVAL' : draft.recipientOk ? 'READY_FOR_APPROVAL' : 'PREVIEW', label: draft.empty ? 'MISSING_APPROVAL' : draft.recipientOk ? 'READY_FOR_APPROVAL' : 'PREVIEW', tone: draft.empty ? 'warn' : draft.recipientOk ? 'ok' : 'muted' };
    const rationale = draft.empty
      ? `${co} has no approved facts yet. Approve at least one requirement, amount, or next action in Review before drafting an email.`
      : `I prepared a follow-up for ${co} (${stage}${amt ? ' · ' + formatMoney(amt, cur) + ' approved' : ''}) strictly from approved facts. Nothing has been sent yet.`;
    return {
      dealId,
      company: co,
      to: draft.to || '',
      subject: draft.subject || '',
      body: draft.body || '',
      facts: draft.facts || [],
      empty: !!draft.empty,
      recipientOk: !!draft.recipientOk,
      blueprintState: bp.state,
      blueprintTone: bp.tone,
      rationale
    };
  }

  function proactiveNudges(state, today, role = 'owner') {
    const nudges = [];
    const ownerMatches = [state.user && state.user.name, state.user && state.user.email, ...(role === 'owner' ? ['Workspace owner', 'Owner'] : [])].filter(Boolean);
    const rawTriage = typeof KdPillars !== 'undefined' && KdPillars.computeExecutiveRiskTriage
      ? KdPillars.computeExecutiveRiskTriage(state, { todayIso: today, nowIso: new Date().toISOString(), maxPriorities: 4, signoffAmount: KlozRules.policyOf(state).signoffAmount, fxRates: KlozRules.policyOf(state).fxRates })
      : null;
    const triage = rawTriage && typeof KdPillars !== 'undefined' && KdPillars.prioritizeTriageForRole
      ? KdPillars.prioritizeTriageForRole(rawTriage, role, { maxPriorities: 4, ownerMatches })
      : rawTriage;
    const list = (triage && triage.topPriorities) ? triage.topPriorities.slice(0, 2) : [];

    for (const item of list) {
      const deal = allDeals(state).find(d => d.id === item.dealId);
      if (!deal || deal.sample) continue;
      const latestQuote = (state.reviewHistory || []).find(e => e.dealId === item.dealId && e.decision === 'accepted' && e.quote);
      const citation = latestQuote ? { label: latestQuote.field, quote: latestQuote.quote } : null;
      const canDraft = Workflow.approvedFacts(state, item.dealId).length > 0;

      if (item.signalType === 'handoff_gap') {
        nudges.push({
          id: 'nudge-' + item.dealId + '-' + item.signalType,
          dealId: item.dealId,
          company: item.company,
          signalType: item.signalType,
          message: `${item.company} has a reported payment claim${deal.paymentReported ? ' (“' + deal.paymentReported + '”)' : ''}, but Finance hasn't verified receipt yet.`,
          citation,
          primaryAction: { kind: 'open_deal', label: role === 'finance' || role === 'owner' ? 'Verify payment in Deal Room' : 'Open payment status', dealId: item.dealId },
          secondaryAction: { kind: 'dismiss', label: 'Leave for now' }
        });
      } else if (item.signalType === 'handover_sla') {
        nudges.push({
          id: 'nudge-' + item.dealId + '-' + item.signalType,
          dealId: item.dealId,
          company: item.company,
          signalType: item.signalType,
          message: `${item.company} was handed over${deal.handover && deal.handover.fromName ? ' from ' + deal.handover.fromName : ''} and still needs acknowledgement within 48h.`,
          citation,
          primaryAction: { kind: 'ack_handover', label: 'Acknowledge handover', dealId: item.dealId },
          secondaryAction: { kind: 'open_deal', label: 'Inspect handover brief', dealId: item.dealId }
        });
      } else if (item.signalType === 'unapproved_high_value') {
        nudges.push({
          id: 'nudge-' + item.dealId + '-' + item.signalType,
          dealId: item.dealId,
          company: item.company,
          signalType: item.signalType,
          message: `${item.company} has a high-value proposed change waiting for ${['rep','sales_rep','field_rep','tech_lead'].includes(role) ? 'manager or owner sign-off' : 'your sign-off'}.`,
          citation,
          primaryAction: { kind: 'open_review', label: 'Open in Review', dealId: item.dealId },
          secondaryAction: { kind: 'dismiss', label: 'Leave for now' }
        });
      } else {
        nudges.push({
          id: 'nudge-' + item.dealId + '-' + item.signalType,
          dealId: item.dealId,
          company: item.company,
          signalType: item.signalType,
          message: `${item.headline}. ${canDraft ? 'Want me to draft a check-in email from approved facts?' : 'Want to review the deal or snooze this signal?'}`,
          citation,
          primaryAction: canDraft
            ? { kind: 'draft_inline', label: 'Draft follow-up email', dealId: item.dealId }
            : { kind: 'open_deal', label: 'Open deal room', dealId: item.dealId },
          secondaryAction: { kind: 'snooze_7d', label: 'Snooze 7 days', dealId: item.dealId, signalType: item.signalType }
        });
      }
    }
    return nudges;
  }

  return { search, signoff, summary, briefing, aiContext, buildInlineDraft, proactiveNudges };
})();
