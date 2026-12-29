//@ Agents: specialised workers whose activity is derived from workspace records; anything sent to a customer waits for a person
  const Agents = (() => {
    const DEFS = [
      {key:'intake',name:'Intake agent',icon:'hgi-inbox-download',role:'Collects debriefs, call notes, chats and forwarded email into one evidence log for each deal.',autonomy:'Works on its own'},
      {key:'extract',name:'Extraction agent',icon:'hgi-file-search',role:'Reads every source and proposes deal facts, each with the exact words it came from.',autonomy:'Works on its own · people approve facts'},
      {key:'followup',name:'Follow-up agent',icon:'hgi-calendar-03',role:'Turns agreed next steps into dated reminders on Today and flags anything overdue.',autonomy:'Works on its own · notifies you'},
      {key:'outreach',name:'Outreach agent',icon:'hgi-mail-send-01',role:'Drafts customer emails from approved facts only, then waits for your approval.',autonomy:'Drafts on its own · you approve before anything goes out'},
      {key:'sync',name:'CRM sync agent',icon:'hgi-exchange-01',role:'Will push approved deal updates to HubSpot, Salesforce or Zoho.',autonomy:'Waiting for a CRM connection'}
    ];
    const byKey = Object.fromEntries(DEFS.map(d => [d.key,d]));
    const clip = (t,n) => { const x = String(t || '').replace(/\s+/g,' ').trim(); return x.length > n ? x.slice(0,n-1) + '…' : x; };
    const sig = facts => JSON.stringify(facts || []);
    function runs(state,{today,dismissed = {}} = {}) {
      const all = [...DEALS,...(state.workspaceDeals || [])];
      const dealOf = id => all.find(d => d.id === id) || {company:'Unknown deal'};
      const out = [];
      (state.captures || []).forEach(c => {
        const d = dealOf(c.dealId);
        out.push({id:'in-'+c.id,agent:'intake',dealId:c.dealId,company:d.company,sample:!!d.sample,status:'done',when:c.when || c.createdAt,
          title:'Logged a debrief',detail:clip(c.text,90),input:c.text,
          steps:['Received a debrief for '+d.company+'.','Confirmed the person capturing it had permission to record it.','Linked it to the deal and kept the original words unchanged.']});
        const ps = (state.proposals || []).filter(p => p.sourceId === c.id);
        if (!ps.length) return;
        const waiting = ps.filter(p => p.status === 'pending').length;
        out.push({id:'ex-'+c.id,agent:'extract',dealId:c.dealId,company:d.company,sample:!!d.sample,status:waiting ? 'review' : 'done',when:c.when || c.createdAt,
          title:'Proposed '+ps.length+' fact'+(ps.length === 1 ? '' : 's'),detail:waiting ? waiting+' waiting in Review' : 'All reviewed',input:c.text,
          steps:ps.map(p => p.field+': '+(p.edited || 'Unknown')+(p.origin === 'ai' && typeof p.confidence === 'number' ? ' ('+Math.round(p.confidence*100)+'% confident)' : '')+' · '+(p.status === 'pending' ? 'waiting for review' : p.status)),
          quotes:ps.filter(p => p.quote).map(p => ({field:p.field,text:p.quote}))});
      });
      Workflow.tasks(state,today || new Date().toISOString().slice(0,10)).filter(t => state.workspaceSettings?.agents?.followup !== false && (t.kind === 'Overdue' || t.kind === 'Next action')).forEach(t => {
        const d = dealOf(t.dealId);
        out.push({id:'fu-'+t.id,agent:'followup',dealId:t.dealId,company:d.company,sample:!!d.sample,status:t.kind === 'Overdue' ? 'attention' : 'scheduled',when:t.due || '',
          title:(t.kind === 'Overdue' ? 'Flagged overdue: ' : 'Scheduled: ')+t.title,detail:t.detail,
          steps:['Read the approved next action for '+d.company+'.','Placed it on Today'+(t.due ? ' for '+t.due : ' without a due date')+'.',t.kind === 'Overdue' ? 'The due date has passed, so it is flagged for you.' : 'You will be reminded when it is due.']});
      });
      (state.outbound || []).forEach(o => {
        const d = dealOf(o.dealId);
        out.push({id:'ob-'+o.id,agent:'outreach',dealId:o.dealId,company:d.company,sample:!!d.sample,status:'done',when:o.when,
          title:'Email approved by '+(o.actor || 'a member'),detail:'To '+o.to+' · copied, not confirmed sent',input:o.body,
          steps:['Drafted from '+(o.facts || []).length+' approved facts.','A person checked the recipient and approved it.','Copied for sending. Delivery is not confirmed until an email service is connected.']});
      });
      all.filter(d => !d.sample && state.workspaceSettings?.agents?.outreach !== false).forEach(d => {
        const facts = Workflow.approvedFacts(state,d.id);
        if (!facts.length) return;
        const last = (state.outbound || []).find(o => o.dealId === d.id);
        if (last && !Workflow.outboundDiff(state,last).length) return;
        const signature = d.id+':'+sig(facts);
        if (dismissed[signature]) return;
        const changed = last ? Workflow.outboundDiff(state,last) : [];
        out.push({id:'dr-'+d.id,agent:'outreach',dealId:d.id,company:d.company,status:'approval',signature,lastTo:last ? last.to : '',when:new Date().toISOString(),
          title:last ? 'Drafted an updated summary email' : 'Drafted a summary email',detail:'Ready for your approval · '+facts.length+' approved fact'+(facts.length === 1 ? '' : 's'),
          steps:[last ? 'Approved facts changed since the last email: '+changed.map(x => x.field).join(', ')+'.' : 'Facts were approved for '+d.company+' and no summary has gone out yet.','Wrote the email using approved facts only. Pending proposals are left out.','Paused: an email to a customer needs your approval.']});
      });
      return out.sort((a,b) => String(b.when).localeCompare(String(a.when)));
    }
    const statusLabel = {done:'Done',review:'Waiting in Review',attention:'Needs attention',scheduled:'Scheduled',approval:'Needs your approval'};
    return {DEFS,byKey,runs,statusLabel};
  })();
