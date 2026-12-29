//@ renderVals() start: shared locals (state, deals, nav, KPIs, crumbs) and opening of the view object
  renderVals() {
    const p = this.props;
    const s = p.pin ? Object.assign({}, this.state, {
      signedIn: p.pin !== 'signin' && p.pin !== 'signup' && p.pin !== 'forgot',
      authScreen: p.pin === 'signup' ? 'signup' : p.pin === 'forgot' ? 'forgot' : 'signin',
      screen: p.pinScreen || p.pin,
      menu: p.pinMenu || '', create: p.pinCreate || '',
      navOpen: !!p.pinNavOpen, railOpen: !!p.pinNavOpen,
      persona: p.startPersona || this.state.persona,
      pipeView: p.pinPipeView || this.state.pipeView,
      dirTab: p.pinDirTab || this.state.dirTab,
      settingsTab: p.pinSettingsTab || this.state.settingsTab,
      w: p.frameW || this.state.w
    }) : this.state;
    const w = s.w;
    const isMobile = w <= 768, isTablet = w > 768 && w <= 1024, narrow = w <= 1024;
    const today = new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'});
    const persona = PERSONAS[s.persona] || PERSONAS.rep;
    const wsDealIds = new Set((s.workspaceDeals || []).map(d => d.id));
    const allDeals = [...(s.workspaceDeals || []), ...DEALS.filter(d => !wsDealIds.has(d.id))];
    const livePending = s.proposals.filter(p => p.status === 'pending');
    const focusSource=s.screen==='queue' && s.captures.find(c=>c.id===s.reviewSource);
    const focusDeal=focusSource && allDeals.find(d=>d.id===focusSource.dealId);
    const reviewItems=focusDeal?livePending.filter(p=>p.sourceId===focusSource.id && p.dealId===focusDeal.id):livePending;
    const focusAction=focusDeal && Workflow.deal(s,focusDeal);
    const liveTasks = Workflow.tasks(s,today);
    const pending = APPROVALS.filter(a => !s.decided[a.id]);
    const decidedList = APPROVALS.filter(a => s.decided[a.id]).map(a => Object.assign({}, a, {
      verdict: s.decided[a.id],
      vbg: s.decided[a.id] === 'approved' ? T.greenSoft : T.redSoft,
      vfg: s.decided[a.id] === 'approved' ? T.greenFg : T.redFg
    }));

    const avOf = (i) => AV[i % AV.length];
    const probColor = (p) => p >= 70 ? T.green : p >= 45 ? T.amber : '#C9C3B9';
    const stageTone = { Discovery:'neutral', Qualified:'blue', Evaluation:'purple', Proposal:'amber', Committed:'green' };

    const groupByCurrency = (items, getAmount) => {
      if (typeof KdPillars !== 'undefined' && KdPillars.groupTotalsByCurrency) return KdPillars.groupTotalsByCurrency(items, getAmount);
      const order = ['NGN','USD','GBP','EUR'], totals = {};
      for (const item of items) {
        const raw = String((item && item.currency) || 'NGN').trim().toUpperCase();
        const code = order.includes(raw) ? raw : 'NGN';
        const val = getAmount(item);
        if (!Number.isFinite(val) || val <= 0) continue;
        totals[code] = (totals[code] || 0) + val;
      }
      const parts = order.filter(c => (totals[c] || 0) > 0).map(c => this.money(totals[c], c));
      return { totals, formatted: parts.length ? parts.join(' · ') : this.money(0, 'NGN') };
    };

    const deals = allDeals.map((base, i) => {
      const d = Workflow.deal(s,base);
      const activity=DealExperience.activity(s,d,today),topics=DealExperience.topics(s,d.id,3);
      const av = avOf(i), st = this.tone(stageTone[d.stage]);
      const approvedAmtRaw = (s.reviewedFields || {})[Workflow.key(d.id, 'amount')];
      const hasApprovedAmount = approvedAmtRaw !== undefined && approvedAmtRaw !== '';
      return Object.assign({}, d, {
        valueLabel: (d.value || hasApprovedAmount) ? this.money(d.value, d.currency) : 'Unknown', avBg: av.bg, avFg: av.fg,
        probW: d.prob + '%', probColor: probColor(d.prob),
        stageBg: st.bg, stageFg: st.fg,
        signalFg: this.tone(d.signalTone).fg,
        pendingCount:livePending.filter(p=>p.dealId===d.id).length,
        pendingLabel:(() => { const n = livePending.filter(p=>p.dealId===d.id).length; return n === 1 ? '1 pending review' : n + ' pending reviews'; })(),
        hasPending:livePending.some(p=>p.dealId===d.id),
        lastActivity:(s.reviewHistory.find(e=>e.dealId===d.id)?.when || s.captures.find(e=>e.dealId===d.id)?.when || ''),
        activityLabel:activity.label+(Workflow.ledger(s,d.id).tasks.some(t=>Workflow.late(t,new Date().toLocaleDateString("en-CA",{timeZone:"Africa/Lagos"})))?" · Overdue task":""),activityTone:activity.tone,topics,hasTopics:topics.length>0,
        open: () => this.go('deal', { dealId: d.id, dealTab:'overview', emailOpen:false, emailTo:'', emailName:'', roomReassignOpen:false, roomReassignTo:'', roomReassignReason:'Team handover', roomReassignError:'', paymentClaimDraft:'', paymentVerifyDraft:'', paymentError:'', receiptPreview:null, receiptError:'' })
      });
    });

    const dealPipeline=DealExperience.pipeline(deals,s);
    const columns = STAGES.filter(st=>!s.dealStage || st.name===s.dealStage).map(st => {
      const ds = dealPipeline.visible.filter(d => d.stage === st.name);
      const liveColDeals = ds.filter(d => !d.sample);
      const colTotals = groupByCurrency(liveColDeals, d => Number(d.value) || 0);
      return { stage: st.name, color: st.color, count: ds.length,
        value: colTotals.formatted, totalsByCurrency: colTotals.totals, deals: ds };
    });

    const liveDeals = deals.filter(d => !d.sample && !d.closedStatus);
    const totalVal = liveDeals.reduce((a,b) => a+b.value,0);
    const approvedTotalsByCurrency = groupByCurrency(liveDeals, d => Number(d.value) || 0);
    const stageBars = STAGES.map(st => {
      const v = DEALS.filter(d => d.stage === st.name).reduce((a, b) => a + b.value, 0);
      return { stage: st.name, value: this.money(v), w: Math.round(v / totalVal * 100) + '%', color: st.color };
    });

    // Count deals once, even when a legacy report and milestones coexist.
    const pendingPayments = [];
    const verifiedMilestones = [];
    for (const deal of s.workspaceDeals || []) {
      if (deal.sample) continue;
      const milestones = (deal.paymentMilestones || []).filter(Boolean);
      verifiedMilestones.push(...milestones.filter(m => m.status === 'verified')
        .map(m => ({ amount: Number(m.amount), currency: deal.currency || 'NGN' })));
      const waiting = milestones.filter(m => !['verified','scheduled'].includes(m.status));
      if (!waiting.length && !(deal.paymentReported && !deal.paymentVerified)) continue;
      pendingPayments.push({
        company: deal.company,
        summary: waiting.length ? waiting.map(m => (m.label || 'Payment') + ' · ' + this.money(m.amount, deal.currency)).join(' / ') : 'Reported payment',
        open: () => {
          this.go('deal', { dealId: deal.id, dealTab: 'overview', emailOpen: false });
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const card = document.querySelector('.kd-payment-card');
            if (card && this.state.dealId === deal.id) {
              card.focus({preventScroll:true});
              card.scrollIntoView({block:'center'});
            }
          }));
        }
      });
    }
    const canCheckPayments = typeof KdPillars !== 'undefined' && KdPillars.canVerifyPayment
      ? KdPillars.canVerifyPayment(this.myRole())
      : ['finance','owner'].includes(this.myRole());
    const paymentQueueVisible = canCheckPayments && pendingPayments.length > 0 && !s.reviewSource;
    const myRoleNow = this.myRole();
    const hideAgentsNav = ['rep','sales_rep','field_rep','tech_lead','finance'].includes(myRoleNow);
    const hideIntegrationsNav = ['rep','sales_rep','field_rep','tech_lead'].includes(myRoleNow);
    const navDef = [
      { label:'Workspace', items:[
        { id:'dashboard', label:'Today', icon:'hgi-sun-03', go:() => this.go('dashboard') },
        { id:'pipeline', label:'Deals', icon:'hgi-briefcase-01', go:() => this.go('pipeline') },
        { id:'capture', label:'Capture', icon:'hgi-mic-01', go:() => this.go('capture') },
        { id:'queue', label:'Review', icon:'hgi-document-validation', badge:String(livePending.length + (canCheckPayments ? pendingPayments.length : 0)), go:() => this.go('queue') },
        ...(!hideAgentsNav ? [{ id:'agents', label:'Agents', icon:'hgi-ai-brain-01', go:() => this.go('agents', { agentDetailKey: '' }) }] : []),
        { id:'knowledge', label:'Knowledge', icon:'hgi-book-open-01', go:() => this.go('knowledge') }
      ]},
      { label:'Operations', items:[
        ...(!hideIntegrationsNav ? [{ id:'integrations', label:'Integrations', icon:'hgi-plug-socket', go:() => this.go('integrations') }] : []),
        { id:'settings', label:'Settings', icon:'hgi-settings-02', go:() => this.go('settings', { settingsTab:'account' }) }
      ]}
    ];
    const activeNav = s.screen === 'deal' ? 'pipeline'
      : ['contacts','record'].includes(s.screen) ? 'pipeline'
      : s.screen === 'settings' ? 'settings'
      : s.screen === 'builder' ? 'sequences' : s.screen;
    const navGroups = navDef.map(g => ({ label: g.label, items: g.items.map(it => {
      const on = it.id === activeNav;
      return Object.assign({}, it, {
        on,
        current: on ? 'page' : undefined,
        bg: 'transparent',
        fg: on ? 'var(--scouts-text-primary)' : 'var(--scouts-text-secondary)',
        fw: on ? '500' : '400',
        ic: on ? 'var(--scouts-text-primary)' : 'var(--scouts-text-tertiary)',
        badge: it.badge === '0' ? '' : it.badge || '',
        badgeBg: on ? '#141416' : 'var(--scouts-surface-track)',
        badgeFg: on ? '#FFFFFF' : 'var(--scouts-text-primary)'
      });
    })}));

    const personaChips = Object.keys(PERSONAS).map(k => {
      const p = PERSONAS[k], on = k === s.persona;
      return { short: p.short, bd: on ? T.accent : '#E3E0DA', bg: on ? T.accentSoft : '#fff',
        fg: on ? T.accentFg : T.ink2, pick: () => this.setState({ persona: k }) };
    });

    const oldest = pending.length ? pending[pending.length - 1].wait : '—';
    const kpis = persona.kpis.map((k, i) => {
      const t = this.tone(k.tone);
      const live = (persona.key === 'rep' || persona.key === 'sales_rep') && i === 1
        ? { value: String(pending.length), delta: 'live', foot: pending.length ? 'Oldest waiting ' + oldest : 'Nothing waiting' }
        : persona.key === 'mgr' && i === 1
        ? { value: String(pending.length) }
        : {};
      return Object.assign({}, k, live, { tbg: t.bg, tfg: t.fg });
    });
    const focusTargets = { queue:() => this.go('queue'), pipeline:() => this.go('pipeline',{pipeView:'kanban'}),
      forecast:() => this.go('pipeline',{pipeView:'forecast'}), settings:() => this.go('settings',{settingsTab:'guardrails'}),
      roster:() => this.go('roster'), money:() => this.go('money'), sources:() => this.go('settings',{settingsTab:'sources'}) };
    const focus = Object.assign({}, persona.focus, {
      go: focusTargets[persona.focus.target] || (() => this.go('pipeline')),
      rows: persona.focus.rows.map((r, i) => {
        const t = this.tone(r.tone), av = avOf(i + 2);
        const face = FACES[r.to] || REP_FACES[r.initials] || '';
        return Object.assign({}, r, { tagBg: t.bg, tagFg: t.fg, avBg: av.bg, avFg: av.fg,
          photo: face, hasPhoto: !!face, noPhoto: !face,
          radius: face ? '50%' : '9px',
          go: () => {
            if (/^d\d/.test(r.to)) this.go('deal', { dealId: r.to });
            else if (/^c\d/.test(r.to)) this.go('record', { contactId: r.to, dirTab:'contacts' });
            else if (r.to === 'forecast') this.go('pipeline', { pipeView:'forecast' });
            else if (r.to === 'roster') this.go('roster');
            else if (r.to === 'pipeline') this.go('pipeline');
            else if (r.to === 'money') this.go('money');
            else if (r.to === 'sources') this.go('settings', { settingsTab:'sources' });
            else this.go('queue');
          }});
      })
    });

    const crumbMap = {
      dashboard:{ parent:'Workspace', current:'Today' },
      pipeline:{ parent:'Workspace', current:'Deals' },
      capture:{ parent:'Workspace', current:'Capture' },
      integrations:{ parent:'Workspace', current:'Integrations' },
      contacts:{ parent:'Deals', current: s.dirTab === 'contacts' ? 'People' : 'Companies', back:true, goBack:() => this.go('pipeline') },
      sequences:{ parent:'Workspace', current:'Sequences' },
      builder:{ parent:'Sequences', current:'Fintech infra · Q3', back:true, goBack:() => this.go('sequences') },
      deal:{ parent:'Deals', current:(allDeals.find(d => d.id === s.dealId) || {}).company || 'Deal', back:true, goBack:() => this.go('pipeline') },
      record:{ parent:'Contacts', current:(CONTACTS.find(c => c.id === s.contactId) || {}).name || 'Record', back:true, goBack:() => this.go('contacts') },
      roster:{ parent:'Agents', current:'Agent roster' },
      queue:{ parent:'Workspace', current:'Review' },
      log:{ parent:'Agents', current:'Activity log' },
      profile:{ parent:'Account', current:'Profile & preferences' },
      notifsettings:{ parent:'Account', current:'Notification settings' },
      reports:{ parent:'Insights', current:'Reports & forecast' },
      settings:{parent:'Settings',current:{team:'Team & access',account:'Account',workspace:'Workspace',billing:'Billing & plans',agents:'Agents & approvals',guardrails:'Approval rules',fields:'Deal fields',notifications:'Notifications',data:'Data & privacy',help:'Help'}[s.settingsTab] || 'Account'}
    };

    const seg = (list, cur, set) => list.map(l => {
      const on = l === cur;
      return { label: l, on, bg: on ? '#fff' : 'transparent', fg: on ? T.ink : T.ink2,
        sh: 'none', bd: 'transparent', pick: () => set(l) };
    });

    const forecastReps = [
      { name:'Alex Reyes', initials:'AR', total:'$300.5K', attain:'104%', tone:'green', commit:52, best:26, pipe:22 },
      { name:'Dana Whitlock', initials:'DW', total:'$249.5K', attain:'71%', tone:'red', commit:28, best:22, pipe:50 },
      { name:'Sam Okafor', initials:'SO', total:'$142.0K', attain:'88%', tone:'blue', commit:40, best:30, pipe:30 },
      { name:'Jo Lindqvist', initials:'JL', total:'$96.0K', attain:'54%', tone:'amber', commit:18, best:24, pipe:58 }
    ].map(r => { const t = this.tone(r.tone); return Object.assign({}, r, { tbg:t.bg, tfg:t.fg,
      commitW:r.commit+'%', bestW:r.best+'%', pipeW:r.pipe+'%' }); });

    const riskFlags = [
      { company:'Ironvale Lending · $112K', reason:'Single stakeholder for 19 days at Proposal', to:'d7' },
      { company:'Northwind Payments · $86K', reason:'Champion has not replied in 11 days', to:'d1' },
      { company:'Sable Treasury · $73.5K', reason:'Legal review stalled 8 days, no owner named', to:'d6' },
      { company:'Terrace Capital · $54K', reason:'No activity for 16 days — re-qualification queued', to:'d3' }
    ].map(f => Object.assign({}, f, { go: () => this.go('deal', { dealId: f.to }) }));

    const myRole = this.myRole();
    const teamLoaded = !!(s.team && s.team.workspaceId === s.workspaceId && Array.isArray(s.team.members));
    const attrCtx = { teamLoaded, members: s.team?.members || [], currentUser: s.user || null };
    const formatAttribution = (name) => (typeof KdPillars !== 'undefined' && KdPillars.formatMemberAttribution ? KdPillars.formatMemberAttribution(name, attrCtx) : String(name || ''));
    const ownerDisplayLabel = s.user?.name || s.user?.email || 'Workspace owner';
    const allOwnerCandidates = (() => {
      const list = [];
      const seen = new Set();
      const push = (val, label) => {
        const v = String(val || '').trim();
        if (!v) return;
        const low = v.toLowerCase();
        if (seen.has(low)) return;
        seen.add(low);
        list.push({ value: v, label: label || v });
      };
      push(ownerDisplayLabel, ownerDisplayLabel + (myRole === 'owner' ? ' (Owner · You)' : ' (Owner)'));
      for (const m of (s.team?.members || [])) {
        if (myRole === 'owner' && s.user?.email && m.email && m.email.toLowerCase() === s.user.email.toLowerCase()) continue;
        const v = m.name || m.email;
        if (v) push(v, m.name ? `${m.name} (${m.role})` : `${v} (${m.role})`);
      }
      return list;
    })();

    return {
      pendingPayments,
      paymentQueueVisible,
      paymentSummary: pendingPayments.length + (pendingPayments.length === 1 ? ' deal awaiting verification' : ' deals awaiting verification'),
      verifiedSummary: verifiedMilestones.length ? groupByCurrency(verifiedMilestones, m => m.amount).formatted : 'No verified milestones',
      showWorkload: ['manager','owner'].includes(myRole),
      showCollections: canCheckPayments || myRole === 'manager',
      openCollections: () => this.go(canCheckPayments ? 'queue' : 'pipeline'),
      collectionAction: canCheckPayments ? 'Review payments' : 'Open deals',
      openTeamSettings: () => this.go('settings',{settingsTab:'team',teamTab:'members'}),
