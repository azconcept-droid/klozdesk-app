//@ View: Review queue and activity log
      // ---- agents ----
      isAgents: false, // Legacy agent views are not part of the evidence review workflow.
      isRoster: s.screen === 'roster', isQueue: s.screen === 'queue', isLog: s.screen === 'log',
      agentHeroStats: (() => {
        const cleared = APPROVALS.length - pending.length;
        if (s.screen === 'roster') return [
          { label:'Active', value: String(AGENTS.filter(a => !s.paused[a.id]).length) + '/4', fg:'#F7F4EF', foot:'agents running' },
          { label:'Runs today', value:'1,592', fg:'#F7F4EF', foot:'+18% w/w' },
          { label:'Accepted', value:'90%', fg:'#7FD3A8', foot:'of agent proposals' },
          { label:'Manual gates', value: String(Object.keys(s.policies).filter(k => s.policies[k] === 'manual').length), fg:BRAND.lavender, foot:'of 4 agents' }
        ];
        if (s.screen === 'queue') return [
          { label:'Waiting', value: String(pending.length), fg:BRAND.lavender, foot:'needs a human' },
          { label:'Cleared', value: String(cleared), fg:'#7FD3A8', foot:'this session' },
          { label:'Oldest', value: oldest, fg:'#F7F4EF', foot:'in the queue' },
          { label:'Median', value:'2m 40s', fg:'#F7F4EF', foot:'time to decide' }
        ];
        return [
          { label:'Runs logged', value: String(RUNS.length), fg:'#F7F4EF', foot:'last 3 hours' },
          { label:'Auto-approved', value: String(RUNS.filter(r => r.st === 'green').length), fg:'#7FD3A8', foot:'no human step' },
          { label:'Pending', value: String(RUNS.filter(r => r.st === 'amber').length), fg:BRAND.lavender, foot:'awaiting review' },
          { label:'Blocked', value: String(RUNS.filter(r => r.st === 'red').length), fg:'#F09A92', foot:'by guardrails' }
        ];
      })(),
      agentPage: s.screen === 'roster'
        ? { title:'Agent roster', sub:'Four agents working your book. Set how much rope each one gets.' }
        : s.screen === 'queue'
        ? { title:'Approval queue', sub:'Everything an agent wants to do that needs a human first.' }
        : { title:'Activity log', sub:'Every agent write, traceable to a run id, source and timestamp.' },
      agents: AGENTS.map(a => {
        const t = this.tone(a.tone), paused = !!s.paused[a.id], cur = s.policies[a.id];
        const st = this.tone(paused ? 'neutral' : 'green');
        return Object.assign({}, a, {
          bg:t.bg, fg:t.fg, stBg:st.bg, stFg:st.fg, stDot:st.solid,
          statusLabel: paused ? 'Paused' : 'Active',
          pauseIcon: paused ? 'hgi-play-circle' : 'hgi-pause', pauseFg: paused ? T.accent : '#B4AEA4',
          togglePause: () => { const p = Object.assign({}, s.paused); p[a.id] = !paused; this.setState({ paused: p });
            this.flash((paused ? 'Resumed ' : 'Paused ') + a.name + ' org-wide'); },
          spark: (() => {
            const shapes = { sdr:[54,72,48,88,66,100,79], enrich:[70,64,88,76,92,84,100],
              meeting:[40,62,55,78,48,86,70], forecast:[58,44,70,52,80,64,92] };
            const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
            return (shapes[a.id] || shapes.sdr).map((h, i) => ({ h: h + '%',
              c: i === 6 ? t.solid : t.bg, t: days[i] }));
          })(),
          policyDesc: (POLICIES.find(p => p.id === cur) || POLICIES[0]).desc,
          policyOpts: POLICIES.map(p => { const on = p.id === cur;
            return { label:p.label, icon:p.icon, bd: on ? T.accent : '#E3E0DA', bg: on ? T.accentSoft : '#fff', fg: on ? T.accentFg : T.ink2,
              pick: () => { const pol = Object.assign({}, s.policies); pol[a.id] = p.id; this.setState({ policies: pol });
                this.flash(a.name + ' → ' + p.label); } }; })
        });
      }),
      queueFilters: (() => {
        const counts = { All: pending.length };
        ['SDR Agent','Meeting Agent','Enrichment Agent','Forecast Agent'].forEach(n => { counts[n] = pending.filter(a => a.agent === n).length; });
        return ['All','SDR Agent','Meeting Agent','Enrichment Agent','Forecast Agent'].map(l => {
          const on = l === s.queueFilter;
          return { label: l === 'All' ? 'All' : l.replace(' Agent',''), count: String(counts[l] || 0),
            bd: on ? T.accent : '#E3E0DA', bg: on ? T.accentSoft : '#fff', fg: on ? T.accentFg : T.ink2,
            pick: () => this.setState({ queueFilter: l }) };
        });
      })(),
      queue: pending.filter(a => s.queueFilter === 'All' || a.agent === s.queueFilter).map(a => {
        const t = this.tone(a.tone), p = this.tone(a.policy === 'manual' ? 'amber' : a.policy === 'notify' ? 'blue' : 'green');
        const on = a.id === s.selApproval;
        return Object.assign({}, a, { abg:t.bg, afg:t.fg,
          icon: a.kind === 'email' ? 'hgi-mail-01' : a.kind === 'fields' ? 'hgi-edit-02' : a.kind === 'disqualify' ? 'hgi-blocked' : a.kind === 'batch' ? 'hgi-database' : 'hgi-message-question',
          pbg:p.bg, pfg:p.fg, policyLabel: a.policy === 'manual' ? 'Manual approve' : a.policy === 'notify' ? 'Notify + timeout' : 'Auto (review)',
          selBd: on ? T.accent : 'transparent', selBg: on ? BRAND.surface : '#fff',
          select: () => this.setState({ selApproval: a.id }) });
      }),
      decidedList, hasDecided: decidedList.length > 0, queueEmpty: livePending.length === 0,
      sel: (() => {
        const a = pending.find(x => x.id === s.selApproval) || pending[0];
        if (!a) return null;
        const t = this.tone(a.tone), p = this.tone(a.policy === 'manual' ? 'amber' : a.policy === 'notify' ? 'blue' : 'green');
        return Object.assign({}, a, {
          abg:t.bg, afg:t.fg, pbg:p.bg, pfg:p.fg,
          icon: a.kind === 'email' ? 'hgi-mail-01' : a.kind === 'fields' ? 'hgi-edit-02' : a.kind === 'disqualify' ? 'hgi-blocked' : a.kind === 'batch' ? 'hgi-database' : 'hgi-message-question',
          policyLabel: a.policy === 'manual' ? 'Manual approve only' : a.policy === 'notify' ? 'Notify + auto after 4h' : 'Auto-approve',
          why: a.why.map(w => ({ text: w })),
          isEmail: !!a.email, isFields: !!a.diffs, isEvidence: !!a.evidence,
          approveLabel: a.kind === 'email' ? 'Approve & send' : a.kind === 'fields' ? 'Approve changes' : a.kind === 'disqualify' ? 'Approve disqualification' : 'Approve batch',
          guardrail: 'Contract value and personal notes are masked from this agent\'s context. Approving writes to the record and logs run ' + a.id.replace('a','run_8f21') + ' with your user id.',
          timeoutNote: a.policy === 'notify' ? 'Auto-approves in 3h 26m if untouched' : a.policy === 'manual' ? 'Nothing sends without your approval' : 'Policy allows auto — shown for review',
          approve: () => this.decide(a.id, 'approved'),
          reject: () => this.decide(a.id, 'rejected'),
          edit: () => this.flash('Opening draft for edit')
        });
      })(),
      clearedLabel: (APPROVALS.length - pending.length) + ' of ' + APPROVALS.length + ' cleared this session',
      clearedW: Math.round((APPROVALS.length - pending.length) / APPROVALS.length * 100) + '%',
      approveSafe: () => {
        const safe = pending.filter(a => Number(a.confidence) >= 0.88);
        if (!safe.length) { this.flash('Nothing low-risk enough to batch-approve'); return; }
        const d = Object.assign({}, s.decided); safe.forEach(a => { d[a.id] = 'approved'; });
        const next = APPROVALS.filter(x => !d[x.id])[0];
        this.setState({ decided: d, selApproval: next ? next.id : '' });
        this.flash('Approved ' + safe.length + ' low-risk items');
      },
      logAgentChips: ['All','SDR Agent','Enrichment Agent','Meeting Agent','Forecast Agent'].map(l => {
        const on = l === s.logAgent;
        return { label: l === 'All' ? 'All agents' : l.replace(' Agent',''),
          bd: on ? T.accent : '#E3E0DA', bg: on ? T.accentSoft : '#fff', fg: on ? T.accentFg : T.ink2,
          pick: () => this.setState({ logAgent: l }) };
      }),
      logStatusChips: [['All','#C9C3B9'],['Auto-approved','#2E9E6B'],['Pending approval','#E8A33D'],['Blocked','#C93B31']].map(([l, dot]) => {
        const on = l === s.logStatus;
        return { label: l, dot: dot, bd: on ? T.accent : '#E3E0DA', bg: on ? T.accentSoft : '#fff',
          fg: on ? T.accentFg : T.ink2, pick: () => this.setState({ logStatus: l }) };
      }),
      runs: RUNS.filter(r => (s.logAgent === 'All' || r.agent === s.logAgent)
          && (s.logStatus === 'All'
            || (s.logStatus === 'Auto-approved' && r.st === 'green')
            || (s.logStatus === 'Pending approval' && r.st === 'amber')
            || (s.logStatus === 'Blocked' && r.st === 'red')))
        .map(r => { const st = this.tone(r.st);
          return Object.assign({}, r, { agentFg: this.tone(r.tone).fg, sbg:st.bg, sfg:st.fg }); }),

