//@ View: workspace links, profile, preferences, notifications, create/add, search, crumbs
      goPeople: () => this.go('contacts', {dirTab:'contacts'}),
      goCompanies: () => this.go('contacts', {dirTab:'companies'}),
      workspaceLinks: [
        {label:'Roles & permissions', detail:'Review access across your workspace.', go:() => this.go('settings',{settingsTab:'roles'})},
        {label:'Integrations', detail:'Manage sources and channel coverage.', go:() => this.go('integrations')},
        {label:'Approval rules', detail:'Review approval and field visibility rules.', go:() => this.go('settings',{settingsTab:'guardrails'})},
        {label:'Review history', detail:'Inspect source-linked decisions.', go:() => this.go('queue')},
        
      ],
      persona: Object.assign({}, persona, { kpis, focus,
        name:s.user?.name || persona.name,role:(s.user?.jobTitle ? s.user.jobTitle + ' · ' : '') + (s.team?.role || 'member') + ' · ' + s.workspaceName,
        summary: persona.summary,
        photo: s.user?.avatar || PHOTOS[persona.key], email:s.user?.email || 'preview@example.com' }),

      menuOpen: !!s.menu, closeMenus: () => this.setState({ menu: '' }),
      profileOpen: s.menu === 'profile',
      profileLeft: isTablet ? '78px' : '14px', profileBottom: '70px',
      toggleProfile: () => this.setState({ menu: s.menu === 'profile' ? '' : 'profile' }),
      profileMenu: [
        { label:'Profile & preferences', icon:'hgi-user-add-01', act:'profile' },
        { label:'Notification settings', icon:'hgi-notification-03', act:'notifs' },
        { label:'Guardrails & policies', icon:'hgi-shield-01', act:'settings' },
        { label:'Sign out', icon:'hgi-logout-03', act:'signout', danger:true }
      ].map((mi, i) => ({ label:mi.label, icon:mi.icon, fg: mi.danger ? T.redFg : T.ink,
        iconFg: mi.danger ? T.redFg : '#B4AEA4', bt: i === 3 ? '1px solid #F1EFEA' : 'none',
        go: () => { this.setState({ menu: '' });
          if (mi.act === 'settings') this.go('settings', { settingsTab: 'guardrails' });
          else if (mi.act === 'profile') this.go('settings',{settingsTab:'account'});
          else if (mi.act === 'notifs') this.go('settings',{settingsTab:'notifications'});
          else this.logout(); } })),

      rootRef: (el) => { if (el && el !== this._el) { this._el = el; this._observe(); if (this._r) this._r(); } },
      createOpen: !!s.create,
      create:s.create ? {title:'New deal',sub:'Start a deal room to track conversations, scope, and approvals.',icon:'hgi-agreement-01',bg:T.accentSoft,fg:T.accentFg,cta:'Create deal',hasFields:true,isImport:false,
        fields:[
          {id:'company',label:'Company name',placeholder:'e.g. Acme Ltd',isText:true,isSelect:false,isArea:false,span:'auto'},
          {id:'scope',label:'Deal title or scope (optional)',placeholder:'e.g. Annual retainer',isText:true,isSelect:false,isArea:false,span:'auto'},
          {id:'contact',label:'Primary contact (optional)',placeholder:'Name or email address',isText:true,isSelect:false,isArea:false,span:'auto'},
          {id:'site',label:'Location or region (optional)',placeholder:'Remote, Lagos, London…',isText:true,isSelect:false,isArea:false,span:'auto'},
          ...(s.create === 'deal' ? [{id:'currency',label:'Currency',placeholder:'',isText:false,isSelect:true,isArea:false,span:'1 / -1',defaultValue:s.brand?.defaultCurrency||'NGN',options:['NGN','USD','GBP','EUR']}] : [])
        ].map(f => ({...f,options:f.options || [],value:s.form[f.id] || f.defaultValue || '',set:e => this.setState({form:{...this.state.form,[f.id]:e.target.value},createError:''})})),
        hint:'New values stay unknown until reviewed against a captured source.',submit:() => this.createDeal(),close:() => this.setState({create:'',form:{},createError:''})} : null,
      addOpen:s.menu === 'add',addChev:s.menu === 'add' ? 'hgi-arrow-up-01' : 'hgi-arrow-down-01',toggleAdd:() => this.setState({menu:s.menu === 'add' ? '' : 'add'}),
      addItems:[{label:'Deal',sub:'New sales opportunity',icon:'hgi-agreement-01',bg:T.accentSoft,fg:T.accentFg,go:() => this.setState({menu:'',form:{},create:'deal',createError:''})},{label:'Debrief',sub:'Authorized conversation evidence',icon:'hgi-note-edit',bg:T.blueSoft,fg:T.blueFg,go:() => {this.setState({menu:''});this.go('capture');}}],
      newDeal:() => this.setState({menu:'',form:{},create:'deal',createError:''}),
      newContact: () => this.setState({ menu: '', form: {}, create: s.dirTab === 'companies' ? 'company' : 'contact' }),
      newContactLabel: s.dirTab === 'companies' ? 'New company' : 'New contact',

      notifOpen: s.menu === 'notif',
      toggleNotif: () => this.setState({ menu: s.menu === 'notif' ? '' : 'notif' }),
      ...(() => {
        const tasks=Workflow.tasks(s,new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'}));
        const runs=Agents.runs(s,{dismissed:this.agentDismissed()});
        const pending=[...livePending,...runs.filter(r=>r.status==='approval')];
        const baseEntries=KdSettings.notificationItems(s,pending,tasks,runs).map(entry=>{
          const p=pending.find(p=>p.id===entry.id),t=tasks.find(t=>t.id===entry.id),r=runs.find(r=>r.id===entry.id);
          if(entry.kind==='conflict')return {rank:0,title:s.saveConflict?'Workspace conflict':'Changes not saved',record:s.saveError || 'Resolve unsaved work before continuing.',tone:'red',riskLabel:'Needs attention',icon:'hgi-alert-02',go:()=>{this.setState({menu:''});this.go('dashboard');}};
          if(entry.kind==='error')return {rank:1,title:entry.id==='intake'?'Intake issue':entry.id==='capture'?'Capture issue':'Agent issue',record:entry.id==='intake'?s.ingestError:entry.id==='capture'?s.captureError:s.agentError,tone:'amber',riskLabel:'Check',icon:'hgi-alert-02',go:()=>{this.setState({menu:''});this.go(entry.id==='intake'?'integrations':'capture');}};
          if(entry.kind==='followup')return {rank:t.kind==='Overdue'?1:3,title:t.title,record:t.detail,tone:t.kind==='Overdue'?'amber':'neutral',riskLabel:t.kind==='Overdue'?'Overdue':'Follow-up',icon:'hgi-calendar-03',go:()=>{this.setState({menu:''});this.go('deal',{dealId:t.dealId});}};
          if(entry.kind==='agent' || p?.agent)return {rank:2,title:(r||p).title,record:(r||p).company,tone:'amber',riskLabel:'Review',icon:'hgi-mail-01',go:()=>this.setState({menu:'agents',agentRun:entry.id})};
          const dealObj=allDeals.find(d=>d.id===p.dealId);
          const risk=p.kind==='dispute'?'high':KlozRules.riskOf({field:p.field,decision:'accepted',value:p.edited,kind:p.kind,currency:dealObj?.currency},{policy:KlozRules.policyOf(s),fieldDefs:s.fieldDefs});
          const company=dealObj?.company || 'Unavailable deal';
          return {rank:risk==='high'?0:2,title:p.kind==='dispute'?'Disputed '+p.field:String(p.field),record:company+(p.edited?' · '+String(p.edited).slice(0,40):''),tone:risk==='high'?'red':'neutral',riskLabel:risk==='high'?'Needs sign-off':'Review',icon:'hgi-note-edit',go:()=>{this.setState({menu:''});this.go('queue');}};
        });
        const milestoneAlerts=[];
        const notifPrefs=KdSettings.personalOf(s.personalSettings).notifications;
        const allowPayBell=notifPrefs.payments!==false;
        const allowCloseBell=notifPrefs.closures!==false;
        const allowOpsBell=notifPrefs.opsHandover!==false;
        const recentCutoff=Date.now()-7*86400000;
        const canVerifyBell=typeof KdPillars!=='undefined'&&KdPillars.canVerifyPayment?KdPillars.canVerifyPayment(myRole):['finance','owner'].includes(myRole);
        for(const d of (s.workspaceDeals || [])){
          if(d.sample)continue;
          const cur=d.currency || 'NGN';
          for(const t of Workflow.ledger(s,d.id).tasks){
            if(!t.ownerId||t.ownerId!==s.user?.id||d.taskAcks?.[t.id])continue;
            const late=Workflow.late(t,new Date(Date.now()+3600000).toISOString().slice(0,10));
            milestoneAlerts.push({rank:late?0:1,title:'Acknowledge · '+t.value,record:d.company+' · '+t.due+(t.dueTime?' '+t.dueTime+' WAT':''),tone:'amber',riskLabel:late?'Overdue':'Assigned',icon:'hgi-task-01',go:()=>{this.setState({menu:''});this.go('deal',{dealId:d.id,dealTab:'overview'});}});
          }
          const msList=Array.isArray(d.paymentMilestones)?d.paymentMilestones:[];
          if(allowPayBell){
            for(const m of msList){
              if(m.status!=='verified' && m.status!=='scheduled' && canVerifyBell){
                milestoneAlerts.push({rank:0,title:'Verify payment · '+(m.label || 'Milestone'),record:d.company+' · '+this.money(m.amount,cur)+(m.receiptData?' · Receipt attached':''),tone:'amber',riskLabel:'Verify',icon:'hgi-credit-card-validation',go:()=>{this.setState({menu:''});this.go('deal',{dealId:d.id,dealTab:'overview'});}});
              }else if(m.status==='verified' && Date.parse(m.verifiedAt || '')>=recentCutoff && !canVerifyBell){
                milestoneAlerts.push({rank:2,title:'Payment verified · '+(m.label || 'Milestone'),record:d.company+' · '+this.money(m.amount,cur),tone:'neutral',riskLabel:'Verified',icon:'hgi-checkmark-circle-02',go:()=>{this.setState({menu:''});this.go('deal',{dealId:d.id,dealTab:'overview'});}});
              }
            }
          }
          if((d.closedStatus==='won' || d.closedStatus==='lost') && Date.parse(d.closedAt || '')>=recentCutoff){
            if(allowCloseBell){
              milestoneAlerts.push({rank:2,title:d.closedStatus==='won'?'Closed Won':'Closed Lost',record:d.company+(d.closedStatus==='lost'&&d.lossReason?' · '+d.lossReason:''),tone:d.closedStatus==='won'?'neutral':'amber',riskLabel:d.closedStatus==='won'?'Won':'Lost',icon:d.closedStatus==='won'?'hgi-checkmark-circle-02':'hgi-cancel-circle',go:()=>{this.setState({menu:''});this.go('deal',{dealId:d.id,dealTab:'overview'});}});
            }
            if(d.closedStatus==='won' && allowOpsBell){
              const checks=(d.opsHandover && d.opsHandover.checks) || {};
              const done=['scope','contacts','mobilization','siteAccess'].filter(k=>!!checks[k]).length;
              if(done<4||!d.opsHandover?.acceptedBy){
                milestoneAlerts.push({rank:1,title:'Ops handover · '+done+'/4 checked · acceptance pending',record:d.company+(d.opsHandover?.lead?' · Lead: '+d.opsHandover.lead:''),tone:'amber',riskLabel:'Handover',icon:'hgi-task-01',go:()=>{this.setState({menu:''});this.go('deal',{dealId:d.id,dealTab:'overview'});}});
              }
            }
          }
        }
        const entries=[...baseEntries,...milestoneAlerts].sort((a,b)=>a.rank-b.rank);
        return {hasPending:entries.length>0,bellCount:String(entries.length),notifItems:entries.slice(0,8),notifSummary:entries.length?entries.length+' items need attention':'No new alerts',notifMore:entries.length>8?'+'+(entries.length-8)+' more · see Today, Review and Deals':''};
      })(),
      closeNotif: () => this.setState({menu:''}),

      scoutConfig:{state:s,today:new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'}),
        role:myRole,
        deal:id=>this.go('deal',{dealId:id,dealTab:'overview'}),
        review:result=>this.go('queue',{drawerId:result.proposalId}),reviewAll:()=>this.go('queue'),
        evidence:id=>this.go('deal',{dealId:id,dealTab:'sources'}),outreach:id=>this.go('deal',{dealId:id,dealTab:'outbound',emailOpen:true}),
        integrations:()=>this.go('integrations'),
        snoozeRisk:(dealId,signalType,until,reason)=>this.snoozeDealRisk(dealId,signalType,until,reason),
        acknowledgeHandover:dealId=>this.acknowledgeHandover(dealId),
        recordOutboundCopy:(dealId,draft)=>this.applyWorkspace(st=>Workflow.recordOutbound(st,dealId,draft,'out-'+Date.now().toString(36),(st.user && st.user.email) || 'a member',new Date().toISOString())),
        agents:()=>this.setState({menu:'agents'}),capture:()=>this.go('capture')},
      crumb: crumbMap[s.screen] || crumbMap.dashboard,
      pendingCount: String(livePending.length), oldestWait:livePending.length ? 'Pending' : '—',
      goQueue: () => this.go('queue',{menu:''}),
      goRoster: () => this.go('roster'),
      signOut: () => this.logout(),
      stream: STREAM.map(x => Object.assign({}, x, { dot: this.tone(x.st).solid, agentFg: this.tone(x.tone).fg })),
