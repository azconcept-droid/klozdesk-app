window.KdBillingPanel=function KdBillingPanel({config:c}) {
  const R=window.React,h=R.createElement;
  const b=c.billing;
  const [name,setName]=R.useState(b?.contactName || ''),[email,setEmail]=R.useState(b?.contactEmail || ''),[cycle,setCycle]=R.useState('monthly'),[selection,setSelection]=R.useState(null),[busy,setBusy]=R.useState(false),[error,setError]=R.useState('');
  const dialog=R.useRef(null),previous=R.useRef(null);
  R.useEffect(()=>{setName(b?.contactName || '');setEmail(b?.contactEmail || '');},[b?.revision,c.workspaceName]);
  R.useEffect(()=>{if(!selection)return;previous.current=document.activeElement;dialog.current?.focus();const key=e=>{if(e.key==='Escape'&&!busy){e.preventDefault();setSelection(null);}if(e.key==='Tab'){const nodes=dialog.current?.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]');if(!nodes?.length){e.preventDefault();return;}const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);previous.current?.focus();};},[selection,busy]);
  R.useEffect(()=>()=>c.onDirty(false),[]);
  const icon=(name)=>h('i',{className:'hgi-stroke '+name,'aria-hidden':true});
  const button=(text,fn,primary=false,disabled=false,extra='')=>h('button',{type:'button',className:'kd-evidence-button '+(primary?'kd-primary':'kd-secondary')+(extra?' '+extra:''),disabled:busy||disabled,onClick:fn},text);
  const pill=(label,tone='neutral',dot=false)=>h('span',{className:'kd-set-pill kd-set-pill-'+tone+(dot?' kd-set-pill-dot':'')},label);
  const badge=(iconName,tone='neutral')=>h('span',{className:'kd-set-icon'+(tone&&tone!=='neutral'?' kd-set-icon-'+tone:''),'aria-hidden':true},icon(iconName));
  const card=(title,headRight,...children)=>h('section',{className:'kd-set-card'},h('div',{className:'kd-set-card-head'},h('h2',null,title),headRight||null),...children);
  const surface=(...children)=>h('div',{className:'kd-set-surface'},...children);
  const run=async(command,message)=>{if(busy)return;setBusy(true);c.onBusy(true);setError('');try{await c.saveBilling(command);c.onDirty(false);c.onFeedback(message);setSelection(null);}catch(e){setError(e.message);}finally{setBusy(false);c.onBusy(false);}};
  if(!b){
    if(c.billingError)return h('div',{className:'kd-settings-panel'},h('div',{role:'alert',className:'kd-error'},c.billingError),button('Retry',c.loadBilling));
    const skel=(cls)=>h('span',{className:'kd-skel '+cls,'aria-hidden':true});
    const skelCard=(...children)=>h('section',{className:'kd-set-card','aria-hidden':true},h('div',{className:'kd-set-card-head'},skel('kd-skel-title')),h('div',{className:'kd-set-surface kd-set-surface-pad'},...children));
    return h('div',{className:'kd-settings-panel kd-setting-loading',role:'status','aria-busy':'true'},
      h('span',{className:'kd-sr-only'},'Loading billing…'),
      skelCard(h('div',{className:'kd-set-row'},h('div',{className:'kd-skel-stack'},skel('kd-skel-line kd-skel-w-sm'),skel('kd-skel-line kd-skel-w-md')),skel('kd-skel-pill'))),
      skelCard(h('div',{className:'kd-billing-plans'},...[0,1,2].map(i=>h('div',{key:i,className:'kd-skel-plan'},skel('kd-skel-title'),skel('kd-skel-line kd-skel-w-sm'),skel('kd-skel-line kd-skel-w-full'),skel('kd-skel-line kd-skel-w-lg'),skel('kd-skel-btn'))))));
  }
  const sub=b.subscription,plans=KdBilling.demoPlans;
  const current=plans.find(p=>p.id===sub.plan);
  const money=n=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0}).format(n);
  const edit=fn=>e=>{fn(e.target.value);c.onDirty(true);c.onFeedback('');setError('');};
  const planPrice=sub.plan==='free'?'₦0':money(KdBilling.demoAmount(sub.plan,sub.cycle));
  const planPeriod=sub.plan==='free'?'free demo':(sub.cycle==='annual'?'per year · demo':'per month · demo');

  return h('div',{className:'kd-settings-panel'},
    h('div',{className:'kd-set-banner'},icon('hgi-information-circle'),h('span',null,'Investor demo · Prices are illustrative. No real charges, renewals, or feature limits are applied.')),
    error?h('div',{role:'alert',className:'kd-error'},error):null,
    c.feedback?h('p',{role:'status',className:'kd-setting-success'},c.feedback):null,
    busy?h('p',{role:'status',className:'kd-setting-note'},'Saving demo changes…'):null,

    card('Current plan',sub.plan!=='free'&&sub.status==='active'?button('Cancel demo plan',()=>setSelection({action:'cancel'}),false,!b.owner,'kd-set-sm-btn'):null,
      surface(
        h('div',{className:'kd-billing-hero'},
          h('div',{className:'kd-billing-hero-left'},
            badge('hgi-sparkles','amber'),
            h('div',null,
              h('div',{className:'kd-billing-hero-title'},
                h('strong',null,current?.name || 'Free demo'),
                pill(sub.status==='active'?'Active':'Cancelled',sub.status==='active'?'green':'amber',true)
              ),
              h('p',null,sub.status==='cancelled'?'Demo subscription cancelled. Your workspace and free access remain.':sub.plan==='free'?'Free demo access · No payment required':'Simulated '+(sub.cycle==='annual'?'annual':'monthly')+' plan · '+b.usage.seats+' active seats')
            )
          ),
          h('div',{className:'kd-billing-hero-price'},
            h('strong',null,planPrice),
            h('span',null,planPeriod)
          )
        ),
        h('div',{className:'kd-set-surface-pad kd-billing-kpi-pad'},
          h('div',{className:'kd-set-kpi-grid kd-set-kpi-4'},
            ...[
              ['Team members',b.usage.seats,'Active seats','kd-dot-blue'],
              ['Saved deals',b.usage.deals,'Excluding samples','kd-dot-green'],
              ['AI debriefs',b.usage.aiDebriefs,'Saved captures','kd-dot-amber'],
              ['Intake items',b.usage.intake,'Retained copies','kd-dot-violet'],
            ].map(([label,value,sublabel,dotCls])=>h('div',{key:label,className:'kd-set-kpi-tile'},
              h('span',{className:'kd-set-kpi-cap'},h('span',{className:'kd-set-kpi-dot '+dotCls}),label),
              h('strong',null,String(value)),
              h('small',null,sublabel)
            ))
          )
        )
      )
    ),

    card('Compare plans',
      h('div',{className:'kd-billing-cycle kd-tabs-track',role:'group','aria-label':'Billing period'},...['monthly','annual'].map(value=>h('button',{key:value,type:'button',className:'kd-evidence-button kd-secondary','aria-pressed':cycle===value,onClick:()=>setCycle(value)},value==='monthly'?'Monthly':'Annual · 2 months free'))),
      h('div',{className:'kd-billing-plans'},...plans.map(p=>{
        const rec=p.id==='growth';
        const isCur=sub.plan===p.id&&sub.cycle===cycle&&sub.status==='active';
        return h('article',{className:'kd-billing-plan'+(rec?' kd-billing-plan-rec':''),key:p.id},
          h('div',{className:'kd-billing-plan-head'},
            h('div',{className:'kd-billing-plan-title-row'},
              h('h3',null,p.name),
              rec?h('span',{className:'kd-billing-rec-pill'},'Recommended'):isCur?pill('Current','neutral',true):null
            ),
            h('div',{className:'kd-billing-plan-price'},
              h('strong',null,p.id==='free'?'₦0':money(p[cycle])),
              h('span',null,p.id==='free'?'/ free demo':'/ '+(cycle==='monthly'?'month':'year'))
            ),
            h('p',{className:'kd-billing-plan-sub'},p.id==='free'?'For trying Klozdesk with a small team':rec?'For high-ticket sales teams with approvals':'For growing sales desks')
          ),
          h('div',{className:'kd-billing-plan-body'},
            h('ul',null,...p.features.map(f=>h('li',{key:f},icon('hgi-tick-02'),h('span',null,f)))),
            button(isCur?'Current demo plan':'Preview '+p.name,()=>setSelection({action:'subscribe',plan:p.id,cycle}),rec&&!isCur,!b.owner||isCur,'kd-set-sm-btn')
          )
        );
      })),
      !b.owner?h('p',{className:'kd-setting-note kd-set-mt-10'},'Only the workspace owner can preview or change plans.'):null
    ),

    card('Billing details & payment method',null,
      surface(
        h('div',{className:'kd-set-surface-pad'},
          h('div',{className:'kd-set-grid'},
            h('label',{className:'kd-form'},'Billing name',h('input',{'aria-label':'Billing name',value:name,onChange:edit(setName),placeholder:'e.g. SunGrid Power Ltd',disabled:busy||!b.owner,maxLength:100})),
            h('label',{className:'kd-form'},'Billing email',h('input',{'aria-label':'Billing email',type:'email',value:email,onChange:edit(setEmail),placeholder:'e.g. accounts@sungrid.ng',disabled:busy||!b.owner,maxLength:254}))
          )
        ),
        h('div',{className:'kd-set-list kd-set-list-bordered'},
          h('div',{className:'kd-set-row'},
            badge('hgi-credit-card',sub.paymentMethod==='demo_card'?'blue':'neutral'),
            h('div',{className:'kd-set-row-copy'},
              h('h3',null,sub.paymentMethod==='demo_card'?'Sample Verve ···· 4242':'No sample payment method'),
              h('p',null,sub.paymentMethod==='demo_card'?'Illustrative test card only. No card information is stored.':'Real card collection is disabled in demo mode.')
            ),
            h('div',{className:'kd-set-row-ctrl'},
              button(sub.paymentMethod==='demo_card'?'Remove sample card':'Add sample card',()=>run({action:'paymentMethod',method:sub.paymentMethod==='demo_card'?'none':'demo_card'},sub.paymentMethod==='demo_card'?'Sample card removed':'Sample card added'),false,!b.owner,'kd-set-sm-btn')
            )
          )
        ),
        h('div',{className:'kd-set-footer'},
          h('span',{className:'kd-set-footer-hint'},'Shown on simulated demo invoices.'),
          button('Save billing contact',()=>run({action:'contact',name,email},'Billing contact saved'),true,!b.owner,'kd-set-sm-btn')
        )
      )
    ),

    card('Demo invoices',h('span',{className:'kd-set-card-meta'},sub.invoices.length+' recorded'),
      surface(
        sub.invoices.length?h('div',{className:'kd-set-table-wrap'},
          h('div',{className:'kd-set-table-head kd-inv-cols'},h('span',null,'Invoice'),h('span',null,'Date'),h('span',null,'Amount'),h('span',null,'Status'),h('span',null,'')),
          ...sub.invoices.map(invoice=>h('div',{key:invoice.id,className:'kd-set-table-row kd-inv-cols'},
            h('div',{className:'kd-inv-main'},badge('hgi-file-02','red'),h('div',null,h('strong',null,(plans.find(p=>p.id===invoice.plan)?.name || invoice.plan)+' plan'),h('small',null,'Demo only · not a tax receipt'))),
            h('span',{className:'kd-inv-muted'},new Date(invoice.createdAt).toLocaleDateString()),
            h('strong',{className:'kd-inv-amt'},money(invoice.amount)),
            pill('Demo','green',true),
            button(h(R.Fragment,null,icon('hgi-download-01'),'Download'),()=>c.downloadDemoInvoice(invoice),false,false,'kd-set-sm-btn')
          ))
        ):h('div',{className:'kd-set-surface-pad'},h('p',{className:'kd-setting-note'},'No demo invoices yet. Preview a paid plan above to simulate one.'))
      )
    ),

    selection?h('div',{className:'kd-billing-backdrop',onClick:e=>{if(e.target===e.currentTarget&&!busy)setSelection(null);}},h('div',{ref:dialog,className:'kd-billing-confirm',role:'dialog','aria-modal':true,'aria-labelledby':'billing-confirm-title',tabIndex:-1},h('h2',{id:'billing-confirm-title'},selection.action==='cancel'?'Cancel demo subscription?':'Preview subscription'),h('p',null,selection.action==='cancel'?'This cancels the simulated subscription only. Your records remain and no refund or charge occurs.':(plans.find(p=>p.id===selection.plan)?.name || '')+' · '+money(KdBilling.demoAmount(selection.plan,selection.cycle))+' / '+(selection.cycle==='annual'?'year':'month')+' (illustrative). No money will be charged.'),selection.action==='subscribe'&&selection.plan!=='free'&&sub.paymentMethod!=='demo_card'?h('p',{className:'kd-setting-note'},'Add the sample card in Payment method first. Do not enter real card details.'):null,error?h('div',{role:'alert',className:'kd-error'},error):null,h('div',{className:'kd-actions'},button('Back',()=>setSelection(null),false,false,'kd-set-sm-btn'),button(selection.action==='cancel'?'Confirm demo cancellation':'Simulate subscription',()=>run(selection,selection.action==='cancel'?'Demo subscription cancelled':'Demo subscription updated · no charge'),true,selection.action==='subscribe'&&selection.plan!=='free'&&sub.paymentMethod!=='demo_card','kd-set-sm-btn')))):null
  );
};