//@ View: grouped account and workspace settings, with real persisted controls
      isSettings:s.screen==='settings',
      sectionsOpen:!!s.sectionsOpen,toggleSections:()=>this.setState({sectionsOpen:!s.sectionsOpen}),
      ...(() => {
        const r = this.myRole();
        const allWs = [
          ['workspace','Workspace','hgi-building-03'],
          ['team','Team & access','hgi-user-group'],
          ['agents','Guardrails & agents','hgi-shield-01'],
          ['billing','Billing & plans','hgi-credit-card'],
          ['data','Data & privacy','hgi-database'],
          ['help','Help & tour','hgi-help-circle'],
        ];
        const rep = ['rep','sales_rep','field_rep','tech_lead'].includes(r);
        const allowedByRole = {
          rep: ['account', 'notifications', 'team', 'help'],
          finance: ['account', 'notifications', 'team', 'agents', 'guardrails', 'billing', 'help'],
          manager: ['account', 'notifications', 'workspace', 'fields', 'team', 'agents', 'guardrails', 'help'],
        };
        const allowedTabs = rep ? allowedByRole.rep : allowedByRole[r] || null;
        const activeTab = allowedTabs && !allowedTabs.includes(s.settingsTab) ? 'account' : s.settingsTab;
        const accountTabs = [['account','Profile & security','hgi-user'],['notifications','Notifications','hgi-notification-03']];
        const workspaceTabs = allowedTabs ? allWs.filter(([k]) => allowedTabs.includes(k)) : allWs;
        const mapTab = ([key,label,icon]) => ({label,icon,current:(activeTab===key || key==='workspace'&&activeTab==='fields' || key==='agents'&&activeTab==='guardrails')?'page':'false',pick:()=>this.go('settings',{settingsTab:key,sectionsOpen:false})});
        return {
          settingsPage:{team:{title:'Team & access',sub:'Manage members, permissions, handovers and audit history.'},account:{title:'Profile & security',sub:'Your profile, identity, and active sessions.'},workspace:{title:'Workspace',sub:'Company branding, default deal currency, and your sales playbook.'},billing:{title:'Billing & plans',sub:'Plan overview, workspace usage, billing contact, and demo invoices.'},fields:{title:'Deal fields',sub:'Shape the custom deal fields your team captures and reviews.'},agents:{title:'Guardrails & agents',sub:'Control workspace AI agents and commercial approval guardrails.'},guardrails:{title:'Approval rules & FX rates',sub:'Set your NGN sign-off threshold, FX reference rates, and role matrix.'},notifications:{title:'Notifications',sub:'Choose which in-app alerts appear in your notification bell.'},data:{title:'Data & privacy',sub:'NDPR posture, exports, retention cleanup, and record controls.'},help:{title:'Help & tour',sub:'Reach Klozdesk support, replay the tour, or revisit setup.'}}[activeTab] || {title:'Settings',sub:'Your account and workspace preferences.'},
          settingsNav:[...accountTabs,...workspaceTabs].map(mapTab),
          settingsNavAccount:accountTabs.map(mapTab),
          settingsNavWorkspace:workspaceTabs.map(mapTab),
          isSettingsPanel:!['team','fields','guardrails'].includes(activeTab),
          _activeSettingsTab:activeTab,
        };
      })(),
      settingsError:s.settingsError,
      confirmConfig:{dialog:s.confirmDialog || null,onMount:m=>{this._confirmMounted=!!m;},onResolve:ok=>this.resolveConfirm(ok)},
      settingsPanel:{tab:(() => { const r = this.myRole(); const allowed = ['rep','sales_rep','field_rep','tech_lead'].includes(r)
        ? ['account','notifications','team','help']
        : { finance: ['account','notifications','team','agents','guardrails','billing','help'], manager: ['account','notifications','workspace','fields','team','agents','guardrails','help'] }[r];
        return allowed && !allowed.includes(s.settingsTab) ? 'account' : s.settingsTab; })(),loaded:s.settingsLoaded,version:s.workspaceId+':'+s.settingsLoaded+':'+s.settingsRevision+':'+JSON.stringify(s.personalSettings)+':'+JSON.stringify(s.playbook || {})+':'+JSON.stringify(s.brand || {})+':'+(s.user?.avatar || '').length+':'+(s.user?.jobTitle || '')+':'+(s.user?.branch || '')+':'+(s.user?.phone || ''),userName:s.user?.name || '',email:s.user?.email || '',jobTitle:s.user?.jobTitle || '',branch:s.user?.branch || '',phone:s.user?.phone || '',avatar:s.user?.avatar || '',role:this.myRole() || 'member',memberCount:(s.team?.members?.length || 0)+1,workspaceName:s.workspaceName,brand:s.brand || {},saveBrand:b=>this.saveBrandControl(b),playbook:s.playbook || {},savePlaybook:p=>this.savePlaybookControl(p),settings:s.workspaceSettings || KdSettings.defaultSettings(),personal:KdSettings.personalOf(s.personalSettings),session:s.accountSession,closure:s.accountClosure,billing:s.billing,billingError:s.billingError,loadBilling:()=>this.loadBilling(),saveBilling:c=>this.saveBillingControl(c),downloadDemoInvoice:i=>this.downloadDemoInvoice(i),exportPersonal:()=>this.exportPersonalData(),closeAccount:(c,p,d)=>this.closeAccountControl(c,p,d),owner:this.myRole()==='owner',fieldCount:Workflow.defs(s).filter(f=>!f.archived).length,localDraft:(()=>{try{return !!s.captureText.trim() || !!localStorage.getItem('kd-setup-draft-'+s.workspaceId+'-'+s.user?.id);}catch{return !!s.captureText.trim();}})(),feedback:s.settingsFeedback || '',onFeedback:message=>this.setState({settingsFeedback:message}),onBusy:busy=>{this._settingsSaving=busy;},onDirty:dirty=>{this._settingsDirty=dirty;},confirm:opts=>this.askConfirm(opts),account:c=>this.saveAccountControl(c),saveSettings:c=>this.saveSettingsControl(c),exportWorkspace:()=>this.exportSavedWorkspace(),cleanup:()=>this.cleanupIntakeControl(),clearDrafts:()=>this.clearLocalDrafts(),deleteRecords:(c,p)=>this.deleteRecordsControl(c,p),signOut:()=>this.logout(),openFields:()=>this.go('settings',{settingsTab:'fields'}),openAgents:()=>this.go('settings',{settingsTab:'agents'}),openRules:()=>this.go('settings',{settingsTab:'guardrails'}),openTeam:()=>this.go('settings',{settingsTab:'team',teamTab:'members'}),openAudit:()=>this.go('settings',{settingsTab:'team',teamTab:'audit'}),openIntegrations:()=>this.go('integrations'),startTour:()=>this.openGuide(),showGuideList:()=>{this.recordGuide({hidden:false,seen:true});this.go('dashboard');},restartSetup:()=>this.setState({guideMode:'setup'})},
      backSettings:()=>this.go('settings',{settingsTab:s.settingsTab==='fields'?'workspace':'agents'}),
      signoffLabel: this.money(KlozRules.policyOf(s).signoffAmount), signoffDraft: s.signoffDraft, rulesError: s.rulesError, canManageRules: KlozRules.canSetGuardrails(this.myRole()),
      onSignoffDraft: e => this.setState({signoffDraft:e.target.value,rulesError:''}), saveSignoff: () => this.saveSignoff(),
      releasePolicyLabel: KlozRules.releasePolicyLabel ? KlozRules.releasePolicyLabel(KlozRules.releasePolicyOf(s)) : 'Deposit before work',
      releasePolicyDraft: s.releasePolicyDraft || (KlozRules.releasePolicyOf ? KlozRules.releasePolicyOf(s) : 'deposit-before-work'),
      onReleasePolicyDraft: e => this.setState({releasePolicyDraft:e.target.value,rulesError:''}),
      saveReleasePolicy: () => this.saveReleasePolicy(),
      requireReceiptForVerification: !!KlozRules.policyOf(s).requireReceiptForVerification,
      toggleRequireReceipt: () => this.toggleRequireReceipt(),
      fxUsdLabel: '₦' + (KlozRules.policyOf(s).fxRates?.USD ?? KlozRules.DEFAULT_FX_TO_NGN.USD).toLocaleString('en-US'),
      fxGbpLabel: '₦' + (KlozRules.policyOf(s).fxRates?.GBP ?? KlozRules.DEFAULT_FX_TO_NGN.GBP).toLocaleString('en-US'),
      fxEurLabel: '₦' + (KlozRules.policyOf(s).fxRates?.EUR ?? KlozRules.DEFAULT_FX_TO_NGN.EUR).toLocaleString('en-US'),
      fxUsdDraft: s.fxUsdDraft || '', fxGbpDraft: s.fxGbpDraft || '', fxEurDraft: s.fxEurDraft || '',
      onFxUsd: e => this.setState({fxUsdDraft:e.target.value,rulesError:''}),
      onFxGbp: e => this.setState({fxGbpDraft:e.target.value,rulesError:''}),
      onFxEur: e => this.setState({fxEurDraft:e.target.value,rulesError:''}),
      saveFxRates: () => this.saveFxRates(),
      approvalMatrix: [['Next action, requirement, dates, custom text fields','Rep, manager, owner'],['Logging claimed payment milestones','Rep, manager, owner'],['Attaching or replacing receipts on unverified milestones','Any member'],['Scheduling upcoming payment milestones','Finance or owner'],['Verifying customer payments & editing verified receipts','Finance or owner'],['ERP accounting exports & outbound payout webhooks','Finance, manager, or owner'],['Amounts below the sign-off threshold','Rep, finance, manager, owner'],['Amounts at or above sign-off (NGN or FX equivalent)','Manager or owner'],['Moving a deal to Committed','Manager or owner'],['Closing deals (Won / Lost), Request close & Reopen','Manager or owner'],['Undoing an approved value (dispute)','Manager or owner'],['Reassigning deals & team handovers','Manager or owner'],['Rejecting or leaving a proposal unresolved','Any member'],['Deal fields','Manager or owner'],['Invite/remove members, export, FX & guardrails','Owner only']].map(([what,who]) => ({what,who})),
      isGuardrails: s.settingsTab === 'guardrails', isSources: s.settingsTab === 'sources', isRoles: s.settingsTab === 'roles',
      isFieldsTab: s.settingsTab === 'fields', fieldError:s.fieldError, newFieldLabel:s.newFieldLabel, newFieldType:s.newFieldType,
      coreFieldList: Workflow.core.map(k => ({label:k,type:{text:'Text',number:'Number',currency:'Amount (NGN)',date:'Date'}[Workflow.typeOf(s,k)]})),
      customFieldList: Workflow.defs(s).filter(d => !d.archived).map(d => ({...d,typeLabel:{text:'Text',number:'Number',currency:'Amount (NGN)',date:'Date'}[d.type],archive:() => this.archiveField(d.key)})),
      archivedFieldList: Workflow.defs(s).filter(d => d.archived).map(d => ({...d,restore:() => this.applyWorkspace(st => Workflow.defineField(st,{label:d.label,type:d.type}))})),
      hasCustomFields: Workflow.defs(s).some(d => !d.archived), hasArchivedFields: Workflow.defs(s).some(d => d.archived),
      fieldTemplates: Object.keys(Workflow.templates).map(name => ({name,keys:Workflow.templates[name].map(f => f.label).join(', '),apply:() => this.applyFieldTemplate(name)})),
      onNewFieldLabel: e => this.setState({newFieldLabel:e.target.value,fieldError:''}), onNewFieldType: e => this.setState({newFieldType:e.target.value}),
      addField: () => this.addField(), canEditFields: ['owner','manager'].includes(this.myRole()),
      ingestUrl: location.origin + '/api/public/ingest', ingestKeys: s.ingestKeys.map(k => ({...k,created:new Date(k.created_at).toLocaleDateString(),revoke:() => this.revokeIngestKey(k.id)})),
      hasIngestKeys: s.ingestKeys.length > 0, ingestOwner: s.ingestOwner, ingestNewKey: s.ingestNewKey, ingestError: s.ingestError, ingestKeyLabel: s.ingestKeyLabel,
      onIngestKeyLabel: e => this.setState({ingestKeyLabel:e.target.value}), createIngestKey: () => this.createIngestKey(), hideIngestKey: () => this.setState({ingestNewKey:''}),
      copyIngestKey: () => { navigator.clipboard?.writeText(s.ingestNewKey).then(() => this.flash('Key copied')); },
      ingestSample: 'curl -X POST ' + location.origin + '/api/public/ingest \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"channel":"whatsapp","sender":"+2348012345678","deal":"Company name","consent":true,"text":"Next action: Send revised quote\\nAmount: 12500000"}\'',
