//@ Today: live work from captured evidence and approved facts, never synthetic metrics
      coordinationConfig:{
        state:s, workflow:Workflow, health:PipelineHealth, role:myRole, today,
        reviewers:p=>KlozRules.approvers({
          field:p.field,decision:'accepted',value:p.edited,kind:p.kind,currency:Workflow.dealCurrency(s,p.dealId)
        },{policy:KlozRules.policyOf(s),fieldDefs:s.fieldDefs}).roles,
        act:(dealId,{destination,target})=>{
          if(destination==='resolve') return this.reopenProposal(target);
          if(destination==='review') return this.go('queue',{reviewSelectedId:target,reviewSource:'',reviewQueueTab:'all'});
          this.go('deal',{dealId,dealTab:destination==='sources'?'sources':'overview',emailOpen:false});
          if(!['task','receipt','payment'].includes(destination)) return;
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            if(this.state.screen!=='deal'||this.state.dealId!==dealId) return;
            const attr='data-attention-'+destination;
            const el=destination==='payment'?document.querySelector('.kd-payment-card'):
              Array.from(document.querySelectorAll('['+attr+']')).find(node=>node.getAttribute(attr)===target);
            if(el){el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView({block:'center'});}
          }));
        }
      },
      isDashboard:s.screen === 'dashboard',goToday:() => this.go('dashboard'),todayName:s.user?.name || 'Your workspace',
      ...(() => {
        const owner=myRole==='owner', manager=myRole==='manager', rep=['rep','sales_rep','field_rep','tech_lead'].includes(myRole), finance=myRole==='finance';
        const lead=owner||manager;
        const roles={owner:'Business overview',manager:'Team priorities',rep:'My sales day',finance:'Payment verification'};
        const names=[s.user?.id,s.user?.name,s.user?.email].filter(Boolean).map(x=>x.trim().toLowerCase());
        const mine=x=>names.includes(String(x||'').trim().toLowerCase());
        const active=(s.workspaceDeals||[]).filter(d=>!d.sample&&!d.closedStatus);
        const ownsDeal=d=>d.ownerId?d.ownerId===s.user?.id:mine(Workflow.deal(s,d).owner);
        const owned=rep?active.filter(ownsDeal):[];
        const next=[],scheduled=[],pending=[],verified=[];
        const addNext=(d,title,due,person)=>next.push({company:d.company,title,due,person:person||'Unassigned',go:()=>this.go('deal',{dealId:d.id,dealTab:'overview',emailOpen:false})});
        let overdue=0, dueNow=0;
        if(s.screen==='dashboard') for(const raw of s.workspaceDeals||[]){
          if(raw.sample)continue;
          const d=Workflow.deal(s,raw),book=Workflow.ledger(s,d.id);
          if(!rep){
            for(const m of raw.paymentMilestones||[]){
              if(!m)continue;
              const item={amount:Number(m.amount),currency:d.currency||'NGN'};
              if(m.status==='scheduled')scheduled.push({...item,company:d.company,title:m.label||'Milestone',value:this.money(item.amount,item.currency),go:()=>this.go('deal',{dealId:d.id,dealTab:'overview'})});
              else if(m.status==='verified')verified.push(item);
              else pending.push(item);
            }
            if(book.pending)pending.push({currency:'NGN',amount:book.pending/100});
            if(book.verified)verified.push({currency:'NGN',amount:book.verified/100});
          }
          if(finance||raw.closedStatus)continue;
          const responsible=lead||ownsDeal(raw);
          for(const t of book.tasks){
            if(!responsible && !(t.ownerId?t.ownerId===s.user?.id:mine(t.owner)))continue;
            if(t.due && Workflow.late(t,today))overdue++;
            else if(t.due===today)dueNow++;
            else if(!t.quoteGate && !book.tasks.some(x=>x.id===t.dependsOn))addNext(d,t.value,t.due,t.owner);
          }
          if(d.nextAction && !d.actionDone && (responsible||mine(d.actionOwner))){
            if(d.actionDue && d.actionDue<today)overdue++;
            else if(d.actionDue===today)dueNow++;
            else addNext(d,d.nextAction,d.actionDue,d.actionOwner);
          }
        }
        next.sort((a,b)=>(a.due||'').localeCompare(b.due||''));
        const total=items=>items.length?groupByCurrency(items,x=>x.amount).formatted:'—';
        const pipeline=list=>total(list.map(d=>({currency:Workflow.dealCurrency(s,d.id),amount:Number(Workflow.amount(s.reviewedFields[Workflow.key(d.id,'amount')]||'0'))})));
        const stats=finance?[['To verify',total(pending)],['Verified',total(verified)],['Scheduled',total(scheduled)]]
          :rep?[['My open deals',owned.length],['Due today',dueNow],['Overdue',overdue]]
          :manager?[['Open deals',active.length],['Due today',dueNow],['Overdue',overdue]]
          :owner?[['Open deal value',pipeline(active)],['Verified',total(verified)],['To verify',total(pending)]]:[];
        return {
          todaySubtitle:roles[myRole]||'Workspace',todayLead:lead,todayOwner:owner,todayRep:rep,todayFinance:finance,todayManager:manager,
          todayAction:owner?'Friday MD summary':manager||finance?'Open review':'Capture debrief',
          todayIcon:owner?'hgi-file-02':manager||finance?'hgi-document-validation':'hgi-note-edit',
          doTodayAction:()=>owner?this.setState({mdSummaryOpen:true}):this.go(manager||finance?'queue':'capture'),
          todayStats:stats.map(([label,value])=>({label,value:String(value)})),
          nextRows:next.map(t=>({...t,detail:(rep?'':t.person+' · ')+(t.due?'Due '+t.due:'Date needed')})),hasNextRows:next.length>0,
          nextLabel:(rep?'My upcoming work':'Upcoming work')+' · '+next.length,
          scheduledRows:scheduled,hasScheduled:scheduled.length>0,
        };
      })(),
      ...(() => {
        const todayIso=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'});
        const health=PipelineHealth.calculate(s,todayIso);
        const ownerMatches=[s.user?.name,s.user?.email,...(myRole==='owner'?['Workspace owner','Owner']:[])].filter(Boolean);
        const maxPrio=s.showAllFlagged?Math.max(5,s.workspaceDeals.length):5;
        const rawTriage=typeof KdPillars!=='undefined'?KdPillars.computeExecutiveRiskTriage(s,{todayIso,nowIso:new Date().toISOString(),maxPriorities:maxPrio,signoffAmount:KlozRules.policyOf(s).signoffAmount}):null;
        const isRep=['rep','sales_rep','field_rep','tech_lead'].includes(myRole);
        const ownedIds=new Set(isRep?s.workspaceDeals.filter(d=>!d.sample && (d.ownerId?d.ownerId===s.user?.id:ownerMatches.some(x=>x.trim().toLowerCase()===String(Workflow.deal(s,d).owner||'').trim().toLowerCase()))).map(d=>d.id):[]);
        const scopedTriage=isRep && rawTriage?{...rawTriage,allFlagged:rawTriage.allFlagged.filter(item=>ownedIds.has(item.dealId))}:rawTriage;
        const triage=scopedTriage && typeof KdPillars!=='undefined' && KdPillars.prioritizeTriageForRole ? KdPillars.prioritizeTriageForRole(scopedTriage,myRole,{maxPriorities:maxPrio,ownerMatches}) : rawTriage;
        const filter=isRep?'all':s.healthFilter || 'all',rows=new Map();
        const sources=filter==='audit'?[[health.uncited,'No cited approval on this active deal']]:[[health.overdue,'Follow-up overdue'],[health.missing,'Next action, owner or due date missing'],[health.pending,'Quote changes awaiting review'],[health.stalled,'No activity for more than 10 days'],[health.signoff,'Manager or owner sign-off required']];
        for(const [list,reason] of sources)for(const d of list){if(isRep&&!ownedIds.has(d.id))continue;if(!['all','audit'].includes(filter) && !(health[filter] || []).some(x=>x.id===d.id))continue;const row=rows.get(d.id) || {id:d.id,company:d.company,reasons:[],open:()=>this.go('deal',{dealId:d.id})};row.reasons.push(reason);rows.set(d.id,row);}
        const riskDisplay=triage && triage.currencyExposure && triage.totalFlaggedCount>0 ? triage.currencyExposure.formatted : (health.exposedByCurrency ? health.exposedByCurrency.formatted : this.money(health.exposed));
        const activePipelineVal=health.pipelineByCurrency ? health.pipelineByCurrency.formatted : this.money(health.pipeline);
        const pipelineNote=approvedTotalsByCurrency && approvedTotalsByCurrency.formatted && approvedTotalsByCurrency.formatted !== activePipelineVal ? health.active+' real active deals · Total approved: '+approvedTotalsByCurrency.formatted : health.active+' real active deals';
        const metrics=[{key:'pipeline',filter:'all',label:'Active pipeline',value:activePipelineVal,note:pipelineNote,icon:'hgi-briefcase-01',tone:'blue'},{key:'risk',filter:'all',label:'Value at risk',value:riskDisplay,note:triage && triage.snoozedCount ? 'Approved exposure · '+triage.snoozedCount+' snoozed' : 'Approved exposure with open risks',icon:'hgi-alert-02',tone:'amber'},{key:'stalled',filter:'stalled',label:'Stalled deals',value:health.stalled.length,note:'Idle for more than 10 days',icon:'hgi-time-quarter-pass',tone:'red'},{key:'signoff',filter:'signoff',label:'Sign-off required',value:health.signoff.length,note:'Manager or owner decision',icon:'hgi-shield-01',tone:'violet'}].map(metric=>({...metric,on:(metric.key==='risk' && filter==='all') || (metric.filter!=='all' && filter===metric.filter),pick:()=>metric.key==='pipeline'?this.go('pipeline',{dealScope:'live',dealOwnerFilter:'all',dealQuery:'',dealStage:''}):this.setState({healthFilter:metric.filter,todayRisksOpen:true})}));
        const empty=filter==='audit'?'Every active real deal has at least one cited approval.':filter==='stalled'?'No active real deal has been idle for more than 10 days.':filter==='signoff'?'No active real deal needs manager or owner sign-off.':'No overdue follow-ups, incomplete next steps, stalled deals or pending quote changes on your active deals.';
        const defaultSnoozeDate=new Date(Date.now()+7*864e5).toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'});
        const openSnooze=(dealId,company,signalType,headline)=>this.setState({snoozeOpen:true,snoozeDealId:dealId,snoozeCompany:company,snoozeSignalType:signalType || 'silent_stall',snoozeHeadline:headline || 'Deal risk',snoozeUntil:defaultSnoozeDate,snoozeReason:'',snoozeError:''});
        const cleanHeadline=(company,headline)=>{const c=String(company||'').trim(),h=String(headline||'').trim();if(c && h.toLowerCase().startsWith(c.toLowerCase()+' ')){const rest=h.slice(c.length+1).trim();return rest ? rest[0].toUpperCase()+rest.slice(1) : h;}return h;};
        const prioritizedRows=filter==='all' && triage?.topPriorities ? triage.topPriorities.map(item=>({id:item.dealId,company:item.company,detail:cleanHeadline(item.company,item.headline)+' · '+item.detail,signalType:item.signalType,open:()=>this.go(item.ctaTarget==='queue'?'queue':'deal',{dealId:item.dealId,...(item.ctaTarget==='queue'?{}:{dealTab:'overview'})}),snooze:()=>openSnooze(item.dealId,item.company,item.signalType,item.headline)})) : [...rows.values()].map(r=>({...r,detail:r.reasons.join(' · '),signalType:filter!=='all'?filter:'silent_stall',snooze:()=>openSnooze(r.id,r.company,filter!=='all'?filter:'silent_stall',r.reasons[0] || 'Deal risk')}));
        const roleHint=myRole==='finance'?' · Finance view: unverified payment claims first':myRole==='manager'?' · Manager view: sign-offs & handovers first':['rep','sales_rep','field_rep','tech_lead'].includes(myRole)?' · Rep view: your handovers & follow-ups first':'';
        const snoozedCount=triage && typeof triage.snoozedCount==='number'?triage.snoozedCount:0;
        const totalFlaggedCount=filter==='all' && triage?.allFlagged?.length?new Set(triage.allFlagged.map(r=>r.dealId)).size:prioritizedRows.length;
        const activeSnoozes=(s.riskSnoozes || []).filter(sn=>sn && sn.until>=todayIso && (!isRep||ownedIds.has(sn.dealId))).map(sn=>{
          const dealObj=(s.workspaceDeals || []).find(d=>d.id===sn.dealId);
          return {id:sn.dealId+':'+sn.signalType,company:dealObj?.company || sn.dealId,signal:String(sn.signalType || '').replace(/_/g,' '),until:sn.until,reason:sn.reason,actor:formatAttribution(sn.actor || 'A member') || 'A member',open:()=>this.go('deal',{dealId:sn.dealId})};
        });
        return {
          showRiskPanel:myRole==='manager'||myRole==='owner'||(isRep&&(totalFlaggedCount>0||activeSnoozes.length>0)),hasMySnoozes:isRep&&activeSnoozes.length>0,healthMetrics:metrics,healthRows:prioritizedRows,hasHealthRisks:prioritizedRows.length>0,healthCount:health.active+' active deals · Approved values only'+(myRole==='finance'?roleHint:''),healthFiltered:filter!=='all',clearHealthFilter:()=>this.setState({healthFilter:'all'}),healthEmpty:empty,
          todayRisksOpen:!!s.todayRisksOpen, toggleTodayRisks:()=>this.setState({todayRisksOpen:!s.todayRisksOpen}),
          riskToggleLabel:s.todayRisksOpen?'Hide risk details':(isRep?'My deal risks · ':'Risk details · ')+totalFlaggedCount+' '+(totalFlaggedCount===1?'deal':'deals'),
          hasHiddenFlagged:filter==='all' && totalFlaggedCount>5,
          toggleAllFlaggedLabel:s.showAllFlagged?'Show top 5':'View all '+totalFlaggedCount+' deals',
          toggleAllFlagged:()=>this.setState({showAllFlagged:!s.showAllFlagged}),
          snoozedCount:String(snoozedCount),hasSnoozedCount:snoozedCount>0,
          showSnoozedRisks:!!s.showSnoozedRisks && activeSnoozes.length>0,
          snoozedItems:activeSnoozes,
          toggleSnoozedRisks:()=>this.setState({showSnoozedRisks:!s.showSnoozedRisks}),
          snoozeOpen:!!s.snoozeOpen,snoozeCompany:s.snoozeCompany || '',snoozeHeadline:s.snoozeHeadline || '',snoozeUntil:s.snoozeUntil || defaultSnoozeDate,snoozeReason:s.snoozeReason || '',snoozeError:s.snoozeError || '',
          snoozeCapNote:['rep','sales_rep','field_rep','tech_lead'].includes(myRole)?'Reps can snooze a risk for up to 14 days.':'Managers and owners can set any future wake-up date.',
          onSnoozeUntil:e=>this.setState({snoozeUntil:e.target.value,snoozeError:''}),
          onSnoozeReason:e=>this.setState({snoozeReason:e.target.value,snoozeError:''}),
          closeSnoozeModal:()=>this.setState({snoozeOpen:false,snoozeError:''}),
          submitSnoozeModal:()=>this.snoozeDealRisk(this.state.snoozeDealId,this.state.snoozeSignalType || 'silent_stall',this.state.snoozeUntil || defaultSnoozeDate,this.state.snoozeReason || ''),
        };
      })(),
      todayMetrics:[{label:'Real deals',value:(s.workspaceDeals || []).filter(d => !d.closedStatus).length,icon:'hgi-agreement-01',tone:'blue'},{label:'Fields to review',value:livePending.filter(p => !allDeals.find(d => d.id === p.dealId)?.sample).length,icon:'hgi-inbox',tone:'amber'},{label:'Open next actions',value:liveTasks.filter(t => !t.sample && ['Next action','Overdue'].includes(t.kind)).length,icon:'hgi-task-01',tone:'teal'},{label:'Approved deal value',value:approvedTotalsByCurrency.formatted,icon:'hgi-invoice-03',tone:'green'}],
      todayTasks:liveTasks.map(t => ({...t,company:allDeals.find(d => d.id === t.dealId)?.company || 'Unavailable deal',go:() => t.kind === 'Unresolved' ? this.reopenProposal(t.id) : t.kind === 'Review' ? this.go('queue') : this.go('deal',{dealId:t.dealId})})),
      hasTodayTasks:liveTasks.length > 0,
      recentDecisions:s.reviewHistory.slice(0,6).map(e => ({...e,actor:formatAttribution(e.actor || 'A member') || 'A member',company:allDeals.find(d => d.id === e.dealId)?.company || 'Unavailable deal',open:() => this.go('deal',{dealId:e.dealId})})),
      hasRecentDecisions:s.reviewHistory.length > 0,
      ...(() => {
        const today = new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'});
        const week = new Date(Date.now() + 7*864e5).toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'});
        const real = liveTasks.filter(t => !t.sample && t.due);
        const overdue = real.filter(t => t.kind==="Overdue"||t.due < today).length, dueToday = real.filter(t => t.due === today&&t.kind!=="Overdue").length, dueWeek = real.filter(t => t.due > today && t.due <= week).length;
        const reminder = [overdue && overdue + ' overdue', dueToday && dueToday + ' due today', dueWeek && dueWeek + ' due this week'].filter(Boolean).join(' · ');
        const me = s.user?.id;
        const since = s.lastSeen ? [
          ...s.reviewHistory.filter(e => e.when > s.lastSeen && e.actorId && e.actorId !== me).map(e => ({id:'h'+e.id,text:(formatAttribution(e.actor || 'A teammate') || 'A teammate') + ' ' + (e.kind === 'dispute' ? 'resolved a dispute on' : e.decision === 'completed' ? 'completed' : e.decision) + ' ' + e.field,company:allDeals.find(d => d.id === e.dealId)?.company || 'Unavailable deal',open:() => this.go('deal',{dealId:e.dealId})})),
          ...s.proposals.filter(p => p.status === 'pending' && (p.createdAt || '') > s.lastSeen).map(p => ({id:'p'+p.id,text:(p.kind === 'dispute' ? 'New dispute on ' : 'New proposal for ') + p.field,company:allDeals.find(d => d.id === p.dealId)?.company || 'Unavailable deal',open:() => this.go('queue')}))
        ].slice(0,8) : [];
        return {
          todayReminder:reminder,hasTodayReminder:!!reminder,todayReminderUrgent:overdue > 0,
          sinceItems:since,hasSince:since.length > 0,sinceTitle:since.length + (since.length === 1 ? ' update' : ' updates') + ' since your last visit',
          // Nakko-style Activity Feed + Today at a glance + Most active
          ...(() => {
            const feedTab = s.todayFeedTab || 'all';
            const timeRange = s.todayTimeRange || 'all';
            const runs = typeof Agents !== 'undefined' ? Agents.runs(s, { today: today, dismissed: this.agentDismissed() }) : [];
            const nowMs = Date.now();
            const withinRange = iso => {
              if (timeRange === 'all' || !iso) return true;
              const t = new Date(iso).getTime();
              if (!Number.isFinite(t)) return true;
              const diffDays = (nowMs - t) / 864e5;
              return timeRange === 'today' ? diffDays <= 1.2 : diffDays <= 7;
            };
            const events = [
              ...(s.reviewHistory || []).map(e => ({
                id: 'rev-' + e.id,
                category: 'approvals',
                when: e.when || '',
                timeLabel: e.when ? new Date(e.when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—',
                actor: formatAttribution(e.actor || 'A member') || 'A member',
                text: (e.decision === 'accepted' ? 'approved ' : e.decision === 'rejected' ? 'rejected ' : 'updated ') + e.field + (e.value ? ' → ' + e.value : ''),
                company: allDeals.find(d => d.id === e.dealId)?.company || 'Deal',
                icon: e.decision === 'accepted' ? 'hgi-checkmark-circle-02' : e.decision === 'rejected' ? 'hgi-cancel-circle' : 'hgi-document-validation',
                tone: e.decision === 'accepted' ? 'ok' : e.decision === 'rejected' ? 'danger' : 'neutral',
                open: () => this.go('deal', { dealId: e.dealId })
              })),
              ...(s.captures || []).map(c => ({
                id: 'cap-' + c.id,
                category: 'deals',
                when: c.when || c.createdAt || '',
                timeLabel: (c.when || c.createdAt) ? new Date(c.when || c.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—',
                actor: 'Debrief capture',
                text: 'logged buyer evidence · ' + (c.status || 'captured'),
                company: allDeals.find(d => d.id === c.dealId)?.company || 'Deal',
                icon: 'hgi-note-01',
                tone: 'violet',
                open: () => this.go('deal', { dealId: c.dealId })
              })),
              ...runs.slice(0, 15).map(r => ({
                id: 'run-' + r.id,
                category: 'agents',
                when: r.when || '',
                timeLabel: r.when && !/^\d{4}-\d{2}-\d{2}$/.test(r.when) ? new Date(r.when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : 'Active',
                actor: Agents.byKey[r.agent]?.name || 'Agent',
                text: r.title || r.summary || 'ran workflow check',
                company: r.company || 'Workspace',
                icon: Agents.byKey[r.agent]?.icon || 'hgi-ai-brain-01',
                tone: r.status === 'attention' ? 'danger' : r.status === 'approval' ? 'warn' : 'blue',
                open: () => r.dealId ? this.go('deal', { dealId: r.dealId }) : this.go('agents')
              }))
            ].filter(ev => (feedTab === 'all' || ev.category === feedTab) && withinRange(ev.when))
             .sort((a, b) => String(b.when || '').localeCompare(String(a.when || '')))
             .slice(0, 14);
            const mostActive = (typeof Agents !== 'undefined' ? Agents.DEFS : []).map(a => ({
              key: a.key,
              name: a.name,
              icon: a.icon,
              count: runs.filter(r => r.agent === a.key).length,
              label: runs.filter(r => r.agent === a.key).length + ' actions',
              open: () => this.go('agents', { agentDetailKey: a.key })
            })).sort((a, b) => b.count - a.count).slice(0, 3);
            const liveOpenDeals = (s.workspaceDeals || []).filter(d => !d.sample && !d.closedStatus);
            const repMap = new Map();
            for (const d of liveOpenDeals) {
              const rep = String(d.owner || 'Unassigned').trim() || 'Unassigned';
              if (!repMap.has(rep)) repMap.set(rep, { name: rep, deals: [], overdue: 0, lastLogMs: 0 });
              const entry = repMap.get(rep);
              entry.deals.push(d);
              const rf = s.reviewedFields || {};
              const na = rf[d.id + ':next action'] || '';
              const done = rf[d.id + ':completed action'];
              const due = rf[d.id + ':next action due'] || '';
              if (na && done!==na && due && due < today) entry.overdue += 1;
              entry.overdue+=Workflow.ledger(s,d.id).tasks.filter(t=>Workflow.late(t,today)).length;
              for (const c of (s.captures || [])) {
                if (c.dealId === d.id) {
                  const ms = Date.parse(c.when || c.createdAt || '');
                  if (Number.isFinite(ms) && ms > entry.lastLogMs) entry.lastLogMs = ms;
                }
              }
            }
            const approvedDealAmt = d => typeof KdPillars !== 'undefined' && KdPillars.getApprovedDealAmount
              ? KdPillars.getApprovedDealAmount(s, d)
              : (() => {
                  const raw = Workflow.current(s, d.id, 'amount');
                  const parsed = raw ? Workflow.amount(raw) : NaN;
                  return Number.isFinite(parsed) && parsed >= 0 ? parsed : (Number(d.value) || 0);
                })();
            const repStandupRows = [...repMap.values()].map(r => {
              const pipe = groupByCurrency(r.deals, approvedDealAmt).formatted;
              const daysAgo = r.lastLogMs ? Math.floor((nowMs - r.lastLogMs) / 864e5) : null;
              const lastLogLabel = daysAgo === null ? 'No debriefs' : daysAgo === 0 ? 'Logged today' : daysAgo + 'd since log';
              return {
                name: r.name,
                dealCount: r.deals.length + (r.deals.length === 1 ? ' deal' : ' deals'),
                pipelineLabel: pipe,
                overdueCount: r.overdue,
                overdueLabel: r.overdue ? r.overdue + ' overdue' : 'On track',
                lastLogLabel,
                quietWarn: daysAgo === null || daysAgo >= 4,
                openDeals: () => this.go('pipeline', { dealOwnerFilter: r.name, dealScope: 'live' }),
              };
            }).sort((a, b) => b.overdueCount - a.overdueCount);

            // Friday MD Summary (answers all weekly MD questions with This week vs All time scope)
            const mdRange = s.mdSummaryRange === 'all' ? 'all' : 'week';
            const weekStartMs = Date.parse(today + 'T00:00:00Z') - 6 * 86400000;
            const inMdRange = iso => {
              if (mdRange === 'all') return true;
              const ts = Date.parse(String(iso || ''));
              return Number.isFinite(ts) ? ts >= weekStartMs : false;
            };
            const verifiedEntries = [];
            const pendingReceiptEntries = [];
            for (const d of (s.workspaceDeals || [])) {
              if (d.sample) continue;
              const msList = Array.isArray(d.paymentMilestones) ? d.paymentMilestones : [];
              for (const m of msList) {
                const amt = Number(m.amount) || 0;
                if (amt <= 0) continue;
                if (m.status === 'verified') {
                  if (inMdRange(m.verifiedAt || m.claimedAt)) verifiedEntries.push({ currency: d.currency || 'NGN', amount: amt });
                } else if (m.status !== 'scheduled') {
                  pendingReceiptEntries.push({ currency: d.currency || 'NGN', amount: amt });
                }
              }
              if (msList.length === 0 && d.paymentReported && !d.paymentVerified) {
                const legacyAmt = Number(d.paymentReportedAmount) || approvedDealAmt(d);
                if (legacyAmt > 0) pendingReceiptEntries.push({ currency: d.currency || 'NGN', amount: legacyAmt });
              }
            }
            const verifiedReceiptsLabel = groupByCurrency(verifiedEntries, x => x.amount).formatted;
            const pendingReceiptsLabel = groupByCurrency(pendingReceiptEntries, x => x.amount).formatted;
            const hasPendingReceipts = pendingReceiptEntries.length > 0;
            const closingDeals = liveOpenDeals.filter(d => ['Proposal', 'Committed'].includes(Workflow.current(s, d.id, 'stage') || d.stage));
            const closingValueLabel = groupByCurrency(closingDeals, approvedDealAmt).formatted;
            const wonDeals = (s.workspaceDeals || []).filter(d => !d.sample && d.closedStatus === 'won' && inMdRange(d.closedAt));
            const lostDeals = (s.workspaceDeals || []).filter(d => !d.sample && d.closedStatus === 'lost' && inMdRange(d.closedAt));
            const wonValueLabel = groupByCurrency(wonDeals, approvedDealAmt).formatted;
            const lostValueLabel = groupByCurrency(lostDeals, approvedDealAmt).formatted;
            const lossCounts = new Map();
            for (const d of lostDeals) {
              const reason = d.lossReason === 'Competitor' && d.competitor ? ('Competitor (' + d.competitor + ')') : (d.lossReason || 'Other');
              lossCounts.set(reason, (lossCounts.get(reason) || 0) + 1);
            }
            const lossSummaryRows = [...lossCounts.entries()].map(([reason, count]) => ({ reason, count: String(count) }));
            const mdRangeLabel = mdRange === 'week' ? 'This week (last 7 days)' : 'All time';
            const mdSummaryText = [
              'FRIDAY PIPELINE SUMMARY — ' + (s.workspaceName || 'Workspace') + ' (' + today + ' · ' + mdRangeLabel + ')',
              '',
              '1. Confirmed in bank (Finance-verified): ' + verifiedReceiptsLabel,
              ...(hasPendingReceipts ? ['   Pending Finance verification (cash in transit): ' + pendingReceiptsLabel + ' (' + pendingReceiptEntries.length + (pendingReceiptEntries.length === 1 ? ' milestone' : ' milestones') + ')'] : []),
              '2. Closing soon (Proposal & Committed): ' + closingDeals.length + ' deals (' + closingValueLabel + ')',
              '   Open risks / waiting sign-off: ' + livePending.length + ' pending reviews',
              '3. Team standup snapshot:',
              ...(repStandupRows.length ? repStandupRows.map(r => '   - ' + r.name + ': ' + r.dealCount + ' (' + r.pipelineLabel + '), ' + r.overdueLabel + ', ' + r.lastLogLabel) : ['   - No live deals assigned yet']),
              '4. Closed deals (' + (mdRange === 'week' ? 'this week' : 'all time') + '): ' + wonDeals.length + ' Won (' + wonValueLabel + '), ' + lostDeals.length + ' Lost (' + lostValueLabel + ')' + (lossSummaryRows.length ? ' — ' + lossSummaryRows.map(x => x.reason + ': ' + x.count).join(', ') : ''),
            ].join('\n');

            return {
              todayFeedTabs: [['all','Everything'],['agents','Agents'],['deals','Deals'],['approvals','Approvals']].map(([k, label]) => ({
                key: k, label, on: feedTab === k, pick: () => this.setState({ todayFeedTab: k })
              })),
              todayTimeRange: timeRange,
              onTodayTimeRange: e => this.setState({ todayTimeRange: e.target.value }),
              todayActivityEvents: events,
              hasTodayActivityEvents: events.length > 0,
              todayActivityCount: events.length + (events.length === 1 ? ' event' : ' events'),
              todayGlanceAgentRuns: String(runs.length),
              todayGlanceApprovals: String((s.reviewHistory || []).filter(e => e.decision === 'accepted').length),
              todayGlancePending: String(livePending.length),
              todayGlanceLiveDeals: String(liveOpenDeals.length),
              todayMostActive: mostActive,
              repStandupRows,
              hasRepStandupRows: repStandupRows.length > 0,
              mdSummaryOpen: !!s.mdSummaryOpen,
              openMdSummary: () => this.setState({ mdSummaryOpen: true }),
              closeMdSummary: () => this.setState({ mdSummaryOpen: false }),
              mdRangeTabs: [
                { key: 'week', label: 'This week', on: mdRange === 'week', pick: () => this.setState({ mdSummaryRange: 'week' }) },
                { key: 'all', label: 'All time', on: mdRange === 'all', pick: () => this.setState({ mdSummaryRange: 'all' }) },
              ],
              mdRangeLabel,
              mdVerifiedReceipts: verifiedReceiptsLabel,
              mdPendingReceipts: pendingReceiptsLabel,
              mdPendingReceiptsCount: String(pendingReceiptEntries.length),
              mdHasPendingReceipts: hasPendingReceipts,
              mdClosingCount: String(closingDeals.length),
              mdClosingValue: closingValueLabel,
              mdWonCount: String(wonDeals.length),
              mdWonValue: wonValueLabel,
              mdLostCount: String(lostDeals.length),
              mdLostValue: lostValueLabel,
              mdLossSummaryRows: lossSummaryRows,
              hasMdLossSummary: lossSummaryRows.length > 0,
              mdSummaryText,
              copyMdSummary: async () => {
                try { await navigator.clipboard.writeText(mdSummaryText); this.flash('Friday MD Summary copied to clipboard'); }
                catch { this.flash('Could not copy automatically — open Preview & manual copy below.'); }
              },
            };
          })()
        };
      })(),
