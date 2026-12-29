//@ View: sequences (out of first release; route redirects)
      // ---- sequences ----
      isSequences: s.screen === 'sequences',
      openBuilder: () => this.go('builder'),
      seqKpis: [
        { label:'Contacts in sequence', value:'344', delta:'+38', tone:'green', foot:'Across 3 live sequences' },
        { label:'Reply rate', value:'11.1%', delta:'+2.4pt', tone:'green', foot:'Blended, last 30 days' },
        { label:'Meetings booked', value:'31', delta:'goal 40', tone:'amber', foot:'This quarter' },
        { label:'Drafts sent unedited', value:'71%', delta:'+8pt', tone:'green', foot:'Proxy for draft quality' }
      ].map(k => { const t = this.tone(k.tone); return Object.assign({}, k, { tbg:t.bg, tfg:t.fg }); }),
      sequences: SEQUENCES.map(q => { const t = this.tone(q.status === 'Live' ? 'green' : q.status === 'Draft' ? 'amber' : 'neutral');
        return Object.assign({}, q, { sbg:t.bg, sfg:t.fg, replyFg: q.reply === '—' ? '#B4AEA4' : T.ink }); }),

      // ---- sequence builder ----
      isBuilder: s.screen === 'builder',
      regenAll: () => this.flash('Re-drafting 4 email steps'),
      pauseSeq: () => this.flash('Sequence paused · 184 contacts held'),
      addStep: () => this.flash('Step added · agent will draft copy'),
      builderSteps: STEPS.map(st => {
        const t = this.tone(st.tone), on = s.expStep === st.n;
        return Object.assign({}, st, {
          bg:t.bg, fg:t.fg, bd: on ? BRAND.border : T.line, hdrBd: on ? '1px solid #F1EFEA' : 'none',
          expanded: on && st.draft, chev: on ? 'hgi-arrow-up-01' : 'hgi-arrow-down-01',
          toggle: () => this.setState({ expStep: on ? 0 : st.n }),
          regen: () => this.flash('Step ' + st.n + ' re-drafted'),
          edit: () => this.flash('Editing step ' + st.n + ' copy'),
          approve: () => this.flash('Step ' + st.n + ' approved for 184 contacts'),
          branch: st.n === 3,
          branches: [
            { label:'Replied → exit', bg:T.greenSoft, fg:T.greenFg },
            { label:'Opened 2× → call task', bg:T.blueSoft, fg:T.blueFg },
            { label:'No open → break-up', bg:'#F5F3EF', fg:T.ink2 }
          ]
        });
      }),
      seqFunnel: [
        { label:'Entered', count:'184', w:'100%', color:'#C9C3B9' },
        { label:'Opened', count:'114', w:'62%', color:'#4B7BEC' },
        { label:'Replied', count:'21', w:'11%', color:'#8B6DE0' },
        { label:'Meeting booked', count:'14', w:'8%', color:BRAND.primary },
        { label:'Opportunity created', count:'6', w:'3%', color:'#2E9E6B' }
      ],
      exitRules: [
        { icon:'hgi-mail-reply-01', label:'Exit on reply', on:true }, { icon:'hgi-calendar-check-in-01', label:'Exit on meeting booked', on:true },
        { icon:'hgi-agreement-01', label:'Exit when opportunity created', on:true }, { icon:'hgi-unavailable', label:'Exit on unsubscribe', on:true },
        { icon:'hgi-pause', label:'Hold while deal is in legal review', on:false }
      ].map(r => ({ icon:r.icon, label:r.label, fg: r.on ? T.green : '#B4AEA4', tbg: r.on ? T.green : '#DEDAD3', knob: r.on ? '16px' : '2px' })),

