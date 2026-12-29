// Working settings panels, using the shared controls and the imported React bridge.
window.KdSettingsPanel = function KdSettingsPanel({config:c}) {
  const R=window.React,h=R.createElement;
  const [name,setName]=R.useState(c.userName),[jobTitle,setJobTitle]=R.useState(c.jobTitle||''),[branch,setBranch]=R.useState(c.branch||''),[phone,setPhone]=R.useState(c.phone||''),[avatar,setAvatar]=R.useState(c.avatar||'');
  const [workspace,setWorkspace]=R.useState(c.workspaceName),[brand,setBrand]=R.useState(()=>({logo:c.brand?.logo||'',defaultCurrency:c.brand?.defaultCurrency||'NGN',branches:c.brand?.branches||''}));
  const [playbook,setPlaybook]=R.useState(()=>({positioning:c.playbook?.positioning||'',pricingRules:c.playbook?.pricingRules||'',objections:c.playbook?.objections||'',tone:c.playbook?.tone||''}));
  const [agents,setAgents]=R.useState(c.settings.agents),[retention,setRetention]=R.useState(c.settings.retentionDays),[notifications,setNotifications]=R.useState(()=>({approvals:true,followups:true,agentErrors:true,payments:true,closures:true,opsHandover:true,...(c.personal.notifications||{})}));
  const [current,setCurrent]=R.useState(''),[visible,setVisible]=R.useState(false),[deleting,setDeleting]=R.useState(false),[confirmation,setConfirmation]=R.useState('');
  const [busy,setBusy]=R.useState(false),[error,setError]=R.useState(''),[success,setSuccess]=R.useState('');
  const [closing,setClosing]=R.useState(false),[closeText,setCloseText]=R.useState(''),[deleteOwned,setDeleteOwned]=R.useState(false);
  const avatarInputRef=R.useRef(null),logoInputRef=R.useRef(null);
  const dirty=()=>{c.onDirty(true);c.onFeedback('');setError('');setSuccess('');};
  const resetProfile=()=>{setName(c.userName);setJobTitle(c.jobTitle||'');setBranch(c.branch||'');setPhone(c.phone||'');setAvatar(c.avatar||'');c.onDirty(false);setError('');setSuccess('');};
  const resetWorkspace=()=>{setWorkspace(c.workspaceName);setBrand({logo:c.brand?.logo||'',defaultCurrency:c.brand?.defaultCurrency||'NGN',branches:c.brand?.branches||''});c.onDirty(false);setError('');setSuccess('');};
  const resetPlaybook=()=>{setPlaybook({positioning:c.playbook?.positioning||'',pricingRules:c.playbook?.pricingRules||'',objections:c.playbook?.objections||'',tone:c.playbook?.tone||''});c.onDirty(false);setError('');setSuccess('');};
  R.useEffect(()=>{setWorkspace(c.workspaceName);setBrand({logo:c.brand?.logo||'',defaultCurrency:c.brand?.defaultCurrency||'NGN',branches:c.brand?.branches||''});setPlaybook({positioning:c.playbook?.positioning||'',pricingRules:c.playbook?.pricingRules||'',objections:c.playbook?.objections||'',tone:c.playbook?.tone||''});setAgents(c.settings.agents);setRetention(c.settings.retentionDays);setName(c.userName);setJobTitle(c.jobTitle||'');setBranch(c.branch||'');setPhone(c.phone||'');setAvatar(c.avatar||'');setNotifications({approvals:true,followups:true,agentErrors:true,payments:true,closures:true,opsHandover:true,...(c.personal.notifications||{})});setError('');setSuccess('');setDeleting(false);setConfirmation('');setCurrent('');},[c.version,c.userName,c.tab]);
  R.useEffect(()=>()=>c.onDirty(false),[]);
  R.useEffect(()=>{setClosing(false);setCloseText('');setDeleteOwned(false);},[c.tab]);
  const resizeImageFile=(file,size=128)=>new Promise((resolve,reject)=>{
    if(!file)return reject(new Error('Choose an image file first.'));
    if(!/^image\/(png|jpeg|webp)$/i.test(file.type||''))return reject(new Error('Upload a PNG, JPEG, or WebP image.'));
    if(file.size>5*1024*1024)return reject(new Error('Image is too large (max 5 MB before resizing).'));
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error('Could not read the image file.'));
    reader.onload=()=>{
      const img=new Image();
      img.onerror=()=>reject(new Error('Could not decode this image.'));
      img.onload=()=>{
        const canvas=document.createElement('canvas');
        canvas.width=size;canvas.height=size;
        const ctx=canvas.getContext('2d');
        const minSide=Math.min(img.width,img.height);
        const sx=(img.width-minSide)/2,sy=(img.height-minSide)/2;
        ctx.drawImage(img,sx,sy,minSide,minSide,0,0,size,size);
        let out=canvas.toDataURL('image/webp',0.82);
        if(!out.startsWith('data:image/webp'))out=canvas.toDataURL('image/jpeg',0.82);
        if(out.length>64000)out=canvas.toDataURL('image/jpeg',0.65);
        resolve(out);
      };
      img.src=String(reader.result||'');
    };
    reader.readAsDataURL(file);
  });
  const onPickAvatar=async(e)=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{const dataUrl=await resizeImageFile(file,128);dirty();setAvatar(dataUrl);}catch(err){setError(err.message);}};
  const onPickLogo=async(e)=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{const dataUrl=await resizeImageFile(file,128);dirty();setBrand(b=>({...b,logo:dataUrl}));}catch(err){setError(err.message);}};
  const action=async(fn,message)=>{if(busy)return;c.onBusy(true);setBusy(true);setError('');setSuccess('');try{const result=await fn();if(result===false)throw new Error('Changes were not saved. Try again.');c.onDirty(false);c.onFeedback(typeof result==='string'?result:message);setSuccess(typeof result==='string'?result:message);}catch(e){setError(e.message);}finally{c.onBusy(false);setBusy(false);}};
  const icon=(name)=>h('i',{className:'hgi-stroke '+name,'aria-hidden':true});
  const button=(label,fn,primary=false,disabled=false,extra='')=>h('button',{type:'button',className:'kd-evidence-button '+(primary?'kd-primary':'kd-secondary')+(extra?' '+extra:''),onClick:fn,disabled:busy||disabled},label);
  const dangerButton=(label,fn,disabled=false)=>h('button',{type:'button',className:'kd-evidence-button kd-set-danger-btn',onClick:fn,disabled:busy||disabled},label);
  const ghostButton=(label,fn,disabled=false)=>h('button',{type:'button',className:'kd-set-text-btn',onClick:fn,disabled:busy||disabled},label);
  const pill=(label,tone='neutral',dot=false)=>h('span',{className:'kd-set-pill kd-set-pill-'+tone+(dot?' kd-set-pill-dot':'')},label);
  const badge=(iconName,tone='neutral')=>h('span',{className:'kd-set-icon'+(tone&&tone!=='neutral'?' kd-set-icon-'+tone:''),'aria-hidden':true},icon(iconName));
  const card=(title,headRight,...children)=>h('section',{className:'kd-set-card'},h('div',{className:'kd-set-card-head'},h('h2',null,title),headRight||null),...children);
  const surface=(...children)=>h('div',{className:'kd-set-surface'},...children);
  const footer=(hint,...actions)=>h('div',{className:'kd-set-footer'},hint?h('span',{className:'kd-set-footer-hint'},hint):h('span',null),h('div',{className:'kd-actions'},...actions));
  const row=(title,description,control,iconName='',iconTone='neutral')=>h('div',{className:'kd-set-row'},iconName?badge(iconName,iconTone):null,h('div',{className:'kd-set-row-copy'},h('h3',null,title),description?h('p',null,description):null),h('div',{className:'kd-set-row-ctrl'},control));
  const input=(label,value,change,placeholder,props={})=>h('label',{className:'kd-form'},label,h('input',{value,placeholder,onChange:e=>{dirty();change(e.target.value);},disabled:busy,...props}));
  const textarea=(label,value,change,placeholder,props={})=>{
    const max=props.maxLength||0,len=String(value||'').length;
    return h('label',{className:'kd-form kd-playbook-field'},
      h('span',{className:'kd-field-label-row'},h('span',null,label),max?h('small',{className:'kd-char-count'+(len>=max?' kd-char-limit':'')},len.toLocaleString()+' / '+max.toLocaleString()):null),
      h('textarea',{className:'kd-setting-textarea',value,placeholder,rows:props.rows||5,onChange:e=>{dirty();const next=max?e.target.value.slice(0,max):e.target.value;change(next);},disabled:busy,...props}));
  };
  const select=(label,value,change,options,disabled=false)=>h('label',{className:'kd-form'},label,h(window.KdSelect,{'aria-label':label,value:String(value),onChange:e=>{dirty();change(e.target.value);},disabled:busy||disabled},options.map(([value,label])=>h('option',{key:value,value},label))));
  const toggle=(label,on,fn,disabled=false)=>h('button',{type:'button',role:'switch','aria-label':label,'aria-checked':on,className:'kd-setting-switch',disabled:busy||disabled,onClick:()=>{dirty();fn(!on);}},h('span',{className:'kd-setting-track'},h('span',{className:'kd-setting-knob'})));
  const saveSettings=(next)=>c.saveSettings({name:workspace,settings:{agents,retentionDays:Number(retention)},...next});
  const passwordInput=(label,value,change,auto)=>h('label',{className:'kd-form'},label,h('div',{className:'kd-setting-password'},h('input',{'aria-label':label,type:visible?'text':'password',autoComplete:auto,value,onChange:e=>{dirty();change(e.target.value);},placeholder:label==='New password'?'Choose a new password':'Enter your current password',disabled:busy}),h('button',{type:'button',className:'kd-setting-eye','aria-pressed':visible,'aria-label':visible?'Hide passwords':'Show passwords',onClick:()=>setVisible(!visible)},icon(visible?'hgi-view-off':'hgi-view'))));
  const skel=(cls)=>h('span',{className:'kd-skel '+cls,'aria-hidden':true});
  const skelRow=(ctrl='kd-skel-btn')=>h('div',{className:'kd-set-row'},h('div',{className:'kd-skel-stack'},skel('kd-skel-line kd-skel-w-sm'),skel('kd-skel-line kd-skel-w-lg')),skel(ctrl));
  const skelField=(area=false)=>h('div',{className:'kd-skel-field'},skel('kd-skel-label'),skel(area?'kd-skel-textarea':'kd-skel-input'));
  const skelCard=(...children)=>h('section',{className:'kd-set-card','aria-hidden':true},h('div',{className:'kd-set-card-head'},skel('kd-skel-title')),h('div',{className:'kd-set-surface kd-set-surface-pad'},...children));
  if(!c.loaded){
    let skelBody;
    if(c.tab==='workspace'){
      skelBody=h(R.Fragment,null,
        skelCard(h('div',{className:'kd-set-grid'},skelField(false),skelField(false)),skel('kd-skel-btn')),
        skelCard(h('div',{className:'kd-set-grid'},skelField(true),skelField(true)),skel('kd-skel-btn')),
        skelCard(skelRow(),skelRow()));
    }else if(c.tab==='account'){
      skelBody=h(R.Fragment,null,
        skelCard(h('div',{className:'kd-set-grid'},skelField(false),skelField(false),skelField(false),skelField(false)),skel('kd-skel-btn')),
        skelCard(h('div',{className:'kd-set-grid'},skelField(false),skelField(false)),skel('kd-skel-btn')),
        skelCard(skelRow('kd-skel-pill'),skelRow()));
    }else if(c.tab==='agents'||c.tab==='notifications'){
      skelBody=h(R.Fragment,null,
        skelCard(skelRow('kd-skel-switch'),skelRow('kd-skel-switch'),skelRow('kd-skel-switch'),skelRow('kd-skel-switch')));
    }else if(c.tab==='billing'){
      skelBody=h(R.Fragment,null,
        skelCard(skelRow('kd-skel-pill')),
        skelCard(h('div',{className:'kd-billing-plans'},...[0,1,2].map(i=>h('div',{key:i,className:'kd-skel-plan'},skel('kd-skel-title'),skel('kd-skel-line kd-skel-w-sm'),skel('kd-skel-line kd-skel-w-full'),skel('kd-skel-line kd-skel-w-lg'),skel('kd-skel-btn'))))));
    }else{
      skelBody=h(R.Fragment,null,
        skelCard(skelRow(),skelRow(),skelRow()));
    }
    return h('div',{className:'kd-settings-panel kd-setting-loading',role:'status','aria-busy':'true'},h('span',{className:'kd-sr-only'},'Loading settings…'),skelBody);
  }
  if(c.tab==='billing')return h(window.KdBillingPanel,{config:c});
  let content;
  const userInitials=(name||c.email||'K').trim().split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();
  const wsInitial=(workspace||'W').trim().slice(0,2).toUpperCase();
  const roleLabel=(c.role||'member').replace(/^\w/,ch=>ch.toUpperCase());
  const identityMeta=[roleLabel,c.workspaceName,branch].filter(Boolean).join(' · ');

  if(c.tab==='account')content=h(R.Fragment,null,
    card('Profile',pill(roleLabel,'neutral'),
      surface(
        h('div',{className:'kd-set-identity'},
          h('div',{className:'kd-avatar-preview','aria-hidden':true},avatar?h('img',{src:avatar,alt:''}):h('span',null,userInitials)),
          h('div',{className:'kd-identity-copy'},
            h('strong',null,name||'Your profile'),
            h('p',null,identityMeta||c.email)
          ),
          h('div',{className:'kd-set-identity-actions'},
            button(h(R.Fragment,null,icon('hgi-pencil-edit-01'),avatar?'Change photo':'Upload photo'),()=>avatarInputRef.current?.click(),false,false,'kd-set-sm-btn'),
            avatar?ghostButton('Remove',()=>{dirty();setAvatar('');}):null
          ),
          h('input',{ref:avatarInputRef,type:'file',accept:'image/png,image/jpeg,image/webp',onChange:onPickAvatar,className:'kd-sr-only','aria-label':'Upload profile photo'})
        ),
        h('div',{className:'kd-set-surface-pad kd-set-form-pad'},
          h('div',{className:'kd-set-grid'},
            input('Full name',name,setName,'Your full name',{maxLength:100,autoComplete:'name','aria-label':'Full name'}),
            input('Login email',c.email,()=>{},'',{readOnly:true,autoComplete:'username','aria-label':'Login email'}),
            input('Job title',jobTitle,setJobTitle,'e.g. Head of Sales, Finance Lead',{maxLength:80,autoComplete:'organization-title','aria-label':'Job title'}),
            input('Branch / territory',branch,setBranch,'e.g. Lagos · Ikeja, Abuja',{maxLength:80,'aria-label':'Branch or territory'}),
            input('WhatsApp / phone',phone,setPhone,'e.g. +234 803 000 0000',{maxLength:40,type:'tel',autoComplete:'tel','aria-label':'WhatsApp or phone'})
          )
        ),
        footer('',
          button('Save profile',()=>action(()=>c.account({action:'profile',name,jobTitle,branch,phone,avatar}),'Profile saved'),true,false,'kd-set-sm-btn')
        )
      )
    ),
    card('Active sessions',null,
      surface(
        h('div',{className:'kd-set-list'},
          row('This browser',(c.session?.browser || 'Browser')+' · '+(c.session?.device || 'Device'),pill('Active','green',true),'hgi-laptop','green'),
          c.session?.lastAccountSignIn?row('Last account sign-in',new Date(c.session.lastAccountSignIn).toLocaleString(),pill('Verified','neutral'),'hgi-clock-01','neutral'):null,
          row('Other devices','Sign out other browsers and field phones if a device is lost.',button('Sign out other sessions',async()=>{const ok=c.confirm?await c.confirm({title:'Sign out other devices?',message:'All other browsers and phones will be signed out immediately. This browser stays signed in.',confirmLabel:'Sign out other devices',cancelLabel:'Cancel',tone:'warning',icon:'hgi-smart-phone-01'}):true;if(ok)action(()=>c.account({action:'signOutOthers'}),'Other sessions signed out');},false,false,'kd-set-sm-btn'),'hgi-smart-phone-01','amber'),
          row('Sign out','Your saved workspace stays available next time you sign in.',button('Sign out',c.signOut,false,false,'kd-set-sm-btn'),'hgi-logout-01','neutral')
        )
      )
    ),
    card('Danger zone',null,
      surface(
        h('div',{className:'kd-set-list'},
          row('Close account','Permanently deletes your account and owned workspace. Shared review history stays attributed.',dangerButton('Close account',()=>{setClosing(!closing);setError('');},(c.closure?.teammates || 0)>0),'hgi-cancel-circle','red')
        ),
        (c.closure?.teammates || 0)>0?h('div',{className:'kd-set-inline-note'},'Your owned workspace still has '+c.closure.teammates+' teammates. Resolve their access in Settings → Team & access before closing your account.'):null,
        closing?h('div',{className:'kd-setting-danger kd-set-danger-inset'},h('p',null,'This cannot be undone. Export your personal and workspace data first.'),h('div',{className:'kd-set-grid'},input('Type DELETE MY ACCOUNT',closeText,setCloseText,'DELETE MY ACCOUNT',{'aria-label':'Type DELETE MY ACCOUNT'}),passwordInput('Current password',current,setCurrent,'current-password')),h('label',{className:'kd-account-consent'},h('input',{type:'checkbox',checked:deleteOwned,onChange:e=>{dirty();setDeleteOwned(e.target.checked);}}),'I understand my owned workspace'+(c.closure?.ownedWorkspace?' (“'+c.closure.ownedWorkspace+'”)':'')+' and its records will be permanently deleted.'),h('div',{className:'kd-actions'},dangerButton('Permanently delete account',()=>action(()=>c.closeAccount(closeText,current,deleteOwned),'Account closed'),closeText!=='DELETE MY ACCOUNT'||!current||!deleteOwned),button('Cancel',()=>{setClosing(false);setCloseText('');setCurrent('');setDeleteOwned(false);c.onDirty(false);},false,false,'kd-set-sm-btn'))):null
      )
    )
  );

  if(c.tab==='workspace')content=h(R.Fragment,null,
    !c.owner?h('div',{className:'kd-set-banner'},icon('hgi-lock-key'),h('span',null,'Viewing in read-only mode. Only the workspace owner can update company branding or the sales playbook.')):null,
    card('Workspace identity',pill((c.memberCount||1)+' '+(c.memberCount===1?'member':'members'),'neutral'),
      surface(
        h('div',{className:'kd-set-identity'},
          h('div',{className:'kd-logo-preview','aria-hidden':true},brand.logo?h('img',{src:brand.logo,alt:''}):h('span',null,wsInitial)),
          h('div',{className:'kd-identity-copy'},
            h('strong',null,workspace||'Workspace'),
            h('p',null,(brand.defaultCurrency||'NGN')+' default currency · '+c.fieldCount+' custom fields')
          ),
          c.owner?h('div',{className:'kd-set-identity-actions'},
            button(h(R.Fragment,null,icon('hgi-upload-04'),brand.logo?'Change logo':'Upload logo'),()=>logoInputRef.current?.click(),false,false,'kd-set-sm-btn'),
            brand.logo?ghostButton('Remove',()=>{dirty();setBrand(b=>({...b,logo:''}));}):null
          ):null,
          h('input',{ref:logoInputRef,type:'file',accept:'image/png,image/jpeg,image/webp',onChange:onPickLogo,className:'kd-sr-only','aria-label':'Upload company logo'})
        ),
        h('div',{className:'kd-set-surface-pad kd-set-form-pad'},
          h('div',{className:'kd-set-grid'},
            input('Workspace name',workspace,setWorkspace,'e.g. SunGrid Power Ltd',{maxLength:100,'aria-label':'Workspace name',disabled:busy||!c.owner}),
            select('Default deal currency',brand.defaultCurrency||'NGN',v=>setBrand(b=>({...b,defaultCurrency:v})),[['NGN','NGN (₦ Nigerian Naira)'],['USD','USD ($ US Dollar)'],['GBP','GBP (£ British Pound)'],['EUR','EUR (€ Euro)']],!c.owner),
            input('Office branches / territories',brand.branches||'',v=>setBrand(b=>({...b,branches:v})),'e.g. Lagos · Ogun · Abuja',{maxLength:240,'aria-label':'Office branches',disabled:busy||!c.owner})
          )
        ),
        footer('',
          button('Save workspace identity',()=>action(async()=>{await saveSettings();await c.saveBrand(brand);},'Workspace identity saved'),true,!c.owner,'kd-set-sm-btn')
        )
      )
    ),
    card('Sales playbook',null,
      surface(
        h('div',{className:'kd-set-surface-pad'},
          h('div',{className:'kd-playbook-stack'},
            textarea('Positioning and ICP',playbook.positioning,v=>setPlaybook({...playbook,positioning:v}),'e.g. Commercial & industrial solar EPC for factories (₦40M–₦200M).',{maxLength:1000,rows:5,disabled:busy||!c.owner}),
            textarea('Pricing and terms',playbook.pricingRules,v=>setPlaybook({...playbook,pricingRules:v}),'e.g. 50% mobilization upfront, max 5% discount without manager sign-off, quotes valid 14 days.',{maxLength:1500,rows:5,disabled:busy||!c.owner}),
            textarea('Common objections and replies',playbook.objections,v=>setPlaybook({...playbook,objections:v}),'e.g. Price is high: focus on phased delivery, warranty, and diesel savings.',{maxLength:2500,rows:6,disabled:busy||!c.owner}),
            textarea('Brand tone and follow-up style',playbook.tone,v=>setPlaybook({...playbook,tone:v}),'e.g. Direct, warm, and concise. Short paragraphs and clear next dates.',{maxLength:500,rows:4,disabled:busy||!c.owner})
          )
        ),
        footer('',
          button('Save playbook',()=>action(()=>c.savePlaybook(playbook),'Sales playbook saved'),true,!c.owner,'kd-set-sm-btn')
        )
      )
    ),
    card('Configuration & shortcuts',null,
      surface(
        h('div',{className:'kd-set-list'},
          row('Deal fields',c.fieldCount+' custom fields active. Apply industry templates or archive fields safely.',button('Manage deal fields',c.openFields,false,false,'kd-set-sm-btn'),'hgi-tag-01','blue'),
          row('Team access & audit','Manage members, deal handovers, and the commercial audit trail in Settings → Team & access.',button('Open team settings',c.openTeam,false,false,'kd-set-sm-btn'),'hgi-user-group','violet'),
          row('Connected tools & intake','Manage WhatsApp/email intake keys and external bridges in Integrations.',button('Open Integrations',c.openIntegrations,false,false,'kd-set-sm-btn'),'hgi-plug-01','amber')
        )
      )
    )
  );

  if(c.tab==='agents')content=h(R.Fragment,null,
    !c.owner?h('div',{className:'kd-set-banner'},icon('hgi-lock-key'),h('span',null,'Only the workspace owner can pause or resume agents. Customer-facing actions always wait for human approval.')):null,
    card('Workspace agents',h('span',{className:'kd-set-card-meta'},'Server-enforced kill switches'),
      surface(
        h('div',{className:'kd-set-list'},
          ...[
            ['intake','Intake','Accept external evidence through your intake link. Manual Capture stays available.','hgi-inbox','blue'],
            ['extract','Extraction','Allow AI suggestions from captured notes. Proposed facts still need human review.','hgi-sparkles','violet'],
            ['followup','Follow-up','Surface agent follow-up insights. Approved next actions stay on Today.','hgi-calendar-03','amber'],
            ['outreach','Outreach','Prepare customer email drafts strictly from approved facts.','hgi-mail-01','green'],
          ].map(([key,label,description,ic,tone])=>row(
            label,
            description,
            h('div',{className:'kd-set-toggle-pair'},pill(agents[key]?'Active':'Paused',agents[key]?'green':'amber',true),toggle(label,agents[key],on=>setAgents({...agents,[key]:on}),!c.owner)),
            ic,tone
          )),
          row('CRM sync','Waiting for a CRM registration and connection.',pill('Not connected','neutral'),'hgi-link-01','neutral')
        ),
        footer('',
          button('Save agent access',()=>action(()=>saveSettings(),'Agent access saved'),true,!c.owner,'kd-set-sm-btn')
        )
      )
    ),
    card('Commercial guardrails',null,
      surface(
        h('div',{className:'kd-set-list'},
          row('Approval rules & FX reference rates','Configure your NGN sign-off threshold, USD/GBP/EUR reference rates, and inspect the role approval matrix.',button('Review approval rules',c.openRules,false,false,'kd-set-sm-btn'),'hgi-shield-01','amber')
        )
      )
    )
  );

  if(c.tab==='notifications')content=h(R.Fragment,null,
    card('In-app notifications',h('span',{className:'kd-set-card-meta'},'Applies across your workspaces'),
      surface(
        h('div',{className:'kd-set-list'},
          row('Approval & sign-off requests','Proposed facts, high-value approvals, and close requests waiting for review.',toggle('Approval requests',notifications.approvals,on=>setNotifications({...notifications,approvals:on})),'hgi-checkmark-circle-02','blue'),
          row('Payment milestones','Unverified customer payment claims (for Finance) and bank verifications (for Sales).',toggle('Payment milestones',notifications.payments!==false,on=>setNotifications({...notifications,payments:on})),'hgi-credit-card-validation','amber'),
          row('Deal closures','Alerts when deals are marked Closed Won or Closed Lost.',toggle('Deal closures',notifications.closures!==false,on=>setNotifications({...notifications,closures:on})),'hgi-award-01','green'),
          row('Sales-to-Ops handovers','Reminders for newly Won deals whose 4-step delivery checklist is still open.',toggle('Sales-to-Ops handovers',notifications.opsHandover!==false,on=>setNotifications({...notifications,opsHandover:on})),'hgi-task-01','violet'),
          row('Follow-up reminders','Approved next actions and overdue follow-ups on Today.',toggle('Follow-up reminders',notifications.followups,on=>setNotifications({...notifications,followups:on})),'hgi-calendar-03','neutral'),
          row('Agent issues','Failures from intake, extraction, and outreach.',toggle('Agent issues',notifications.agentErrors,on=>setNotifications({...notifications,agentErrors:on})),'hgi-alert-02','red'),
          row('Saving and conflicts','Always shown so unsaved work or sync conflicts are never missed.',pill('Always on','green',true),'hgi-shield-01','green')
        ),
        footer('',
          button('Save notifications',()=>action(()=>c.account({action:'preferences',preferences:{notifications,...(c.personal?.practice?{practice:c.personal.practice}:{})}}),'Notification preferences saved'),true,false,'kd-set-sm-btn')
        )
      )
    ),
    card('Executive & WhatsApp digests',null,
      surface(
        h('div',{className:'kd-set-list'},
          row('Friday MD summary & Ops briefs','Copy clean weekly executive summaries and post-Won Ops handover briefs straight into WhatsApp.',pill('Manual copy ready','blue',true),'hgi-message-01','blue')
        )
      )
    )
  );

  if(c.tab==='data')content=h(R.Fragment,null,
    card('Security, NDPR & privacy posture',button('View audit log',c.openAudit,false,false,'kd-set-sm-btn'),
      surface(
        h('div',{className:'kd-set-surface-pad'},
          h('div',{className:'kd-set-kpi-grid kd-set-kpi-3'},
            h('div',{className:'kd-set-kpi-tile'},h('span',{className:'kd-set-kpi-cap'},h('span',{className:'kd-set-kpi-dot kd-dot-green'}),'Access control'),h('strong',null,'Server RBAC'),h('small',null,'Isolated per-workspace storage')),
            h('div',{className:'kd-set-kpi-tile'},h('span',{className:'kd-set-kpi-cap'},h('span',{className:'kd-set-kpi-dot kd-dot-blue'}),'Voice debriefs'),h('strong',null,'Ephemeral'),h('small',null,'Audio discarded after transcription')),
            h('div',{className:'kd-set-kpi-tile'},h('span',{className:'kd-set-kpi-cap'},h('span',{className:'kd-set-kpi-dot kd-dot-violet'}),'Audit trail'),h('strong',null,'Immutable'),h('small',null,'Every approval & payout logged'))
          )
        ),
        h('div',{className:'kd-set-list kd-set-list-bordered'},
          row('Voice audio privacy','Recorded voice debriefs are transcribed into editable text and discarded immediately — raw audio is never stored on disk.',pill('Ephemeral','blue',true),'hgi-mic-01','blue'),
          row('AI processing',c.settings.agents.extract?'Extraction is enabled. Captured customer text can be processed for suggestions.':'Extraction is paused. Manual Capture and Review remain available.',button('Manage AI access',c.openAgents,false,false,'kd-set-sm-btn'),'hgi-sparkles','violet')
        )
      )
    ),
    card('Data exports & local drafts',null,
      surface(
        h('div',{className:'kd-set-list'},
          row('Personal archive','Profile, preferences, memberships, and your attributed review decisions. No customer secrets.',button('Export personal data',()=>action(c.exportPersonal,'Personal archive downloaded'),false,false,'kd-set-sm-btn'),'hgi-user','neutral'),
          row('Workspace export','All saved deals, evidence, review history, copied drafts, settings, and intake copies. Owner only.',button('Export workspace',()=>action(c.exportWorkspace,'Workspace export downloaded'),false,!c.owner,'kd-set-sm-btn'),'hgi-download-01','blue'),
          row('Unsent drafts on this device',c.localDraft?'An unsent debrief or setup draft is stored locally on this device.':'No unsent drafts on this device.',button('Clear local drafts',async()=>{const ok=c.confirm?await c.confirm({title:'Clear local drafts?',message:'Delete unsent debrief and setup drafts on this device. Saved workspace records are not affected.',confirmLabel:'Clear drafts',cancelLabel:'Keep drafts',tone:'warning',icon:'hgi-file-02'}):true;if(ok)action(c.clearDrafts,'Local drafts cleared');},false,!c.localDraft,'kd-set-sm-btn'),'hgi-file-02','neutral')
        )
      )
    ),
    card('Evidence retention',h('span',{className:'kd-set-card-meta'},'Manual cleanup only'),
      surface(
        h('div',{className:'kd-set-surface-pad'},
          h('p',{className:'kd-setting-note kd-set-mb-12'},'Removes handled intake copies only. Unhandled evidence, captured source text, approved facts, and review history are always preserved.'),
          h('div',{className:'kd-set-retention-field'},
            select('Keep handled intake copies',retention,v=>setRetention(Number(v)),[[0,'Keep until manually deleted'],[30,'30 days'],[90,'90 days'],[365,'1 year']],!c.owner)
          )
        ),
        footer(!c.owner?'Owner only.':'',
          button('Run cleanup',async()=>{const ok=c.confirm?await c.confirm({title:'Run intake cleanup?',message:'Remove handled intake copies older than the saved retention period. Captured sources and review history stay intact.',confirmLabel:'Run cleanup',cancelLabel:'Cancel',tone:'warning',icon:'hgi-delete-02'}):true;if(ok)action(c.cleanup,'Cleanup complete');},false,!c.owner||c.settings.retentionDays===0,'kd-set-sm-btn'),
          button('Save retention',()=>action(()=>saveSettings(),'Retention preference saved'),true,!c.owner,'kd-set-sm-btn')
        )
      )
    ),
    card('Danger zone',null,
      surface(
        h('div',{className:'kd-set-list'},
          row('Delete workspace records','Permanently deletes all live deals, captures, proposals, review history, and intake copies, and revokes intake keys. Account, members, and rules stay.',dangerButton('Delete records',()=>{setDeleting(!deleting);setError('');},!c.owner),'hgi-delete-02','red')
        ),
        deleting?h('div',{className:'kd-setting-danger kd-set-danger-inset'},h('p',null,'Export first if you need a copy. This cannot be undone.'),h('div',{className:'kd-set-grid'},input('Type DELETE to confirm',confirmation,setConfirmation,'DELETE',{'aria-label':'Type DELETE to confirm'}),passwordInput('Current password',current,setCurrent,'current-password')),h('div',{className:'kd-actions'},dangerButton('Permanently delete records',()=>action(async()=>{await c.deleteRecords(confirmation,current);setDeleting(false);setCurrent('');setConfirmation('');},'Workspace records deleted'),confirmation!=='DELETE'||!current),button('Cancel',()=>{setDeleting(false);setConfirmation('');setCurrent('');c.onDirty(false);},false,false,'kd-set-sm-btn'))):null
      )
    )
  );

  if(c.tab==='help')content=h(R.Fragment,null,
    window.KdHandoffPractice && h('details',{className:'kc'},h('summary',null,'Practice department approvals and handoff'),h(window.KdHandoffPractice)),
    card('Support & onboarding',null,
      surface(
        h('div',{className:'kd-set-list'},
          row('Klozdesk support','Private AI support with reviewed human handoff to support@klozdesk.com.',h('a',{href:'/support/',className:'kd-evidence-button kd-secondary kd-set-sm-btn'},'Open support'),'hgi-customer-support','blue'),
          row('Your Kloza walkthrough','Practise a task for your role. Resume or replay on this device without changing live deals.',button('Start tour',c.startTour,false,false,'kd-set-sm-btn'),'hgi-compass-01','violet'),
          row('Getting started','Return to Today and show any unfinished practice steps.',button('Show checklist',c.showGuideList,false,false,'kd-set-sm-btn'),'hgi-task-01','green'),
          c.owner && row('Workspace setup wizard','Review industry, custom deal fields, and sign-off rules. Existing records stay safe.',button('Restart setup',c.restartSetup,false,!c.owner,'kd-set-sm-btn'),'hgi-settings-01','amber'),
          row('Team & accountability','Check role permissions, deal ownership, and audit history with your workspace owner.',button('View team',c.openTeam,false,false,'kd-set-sm-btn'),'hgi-user-group','green')
        )
      )
    )
  );

  return h('div',{className:'kd-settings-panel'},busy?h('p',{role:'status',className:'kd-setting-note'},'Saving…'):null,error?h('div',{role:'alert',className:'kd-error'},error):null,(c.feedback || success)?h('p',{role:'status',className:'kd-setting-success'},c.feedback || success):null,content);
};