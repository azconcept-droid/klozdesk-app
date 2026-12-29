//@ Actions: configurable deal fields and inbound evidence intake
  async loadSettings(force=false) {
    const workspaceId=this.state.workspaceId;
    if(!workspaceId || (this._settingsDirty && !force))return;
    try {
      const [workspace,account]=await Promise.all([this.request('/api/settings?workspaceId='+encodeURIComponent(workspaceId)),this.request('/api/account')]);
      if(this.state.workspaceId!==workspaceId || (this._settingsDirty && !force))return;
      this.setState({workspaceSettings:workspace.settings,settingsRevision:workspace.settingsRevision,settingsLoaded:true,settingsError:'',personalSettings:account.preferences,accountSession:account.session,accountClosure:account.closure,workspaceName:workspace.name,user:{...this.state.user,name:account.name,email:account.email,jobTitle:account.jobTitle||'',branch:account.branch||'',phone:account.phone||'',avatar:account.avatar||''}});
      // Billing is independent of personal settings and first-run access.
      if(this.state.journeyGate==='loading')void this.loadBilling();
      else await this.loadBilling();
    }catch(error){if(this.state.workspaceId===workspaceId)this.setState({settingsError:error.message});}
  }
  async saveSettingsControl(changes) {
    if(!this.state.online)throw new Error('You are offline. Reconnect to save settings.');
    const result=await this.request('/api/settings','POST',{action:'save',workspaceId:this.state.workspaceId,revision:this.state.settingsRevision,...changes});
    this._settingsDirty=false;
    await new Promise(resolve=>this.setState({workspaceSettings:result.settings,workspaceName:result.name,settingsRevision:result.settingsRevision},resolve));
    await this.loadTeam();
  }
  async saveAccountControl(command) {
    if(!this.state.online)throw new Error('You are offline. Reconnect to update your account.');
    await this.request('/api/account','POST',command);
    this._settingsDirty=false;
    await this.loadSettings(true);
  }
  async saveBrandControl(brand) {
    if(this.myRole()!=='owner')throw new Error('Only the workspace owner can update company branding.');
    const clean = {
      ...(brand.logo !== undefined ? { logo: String(brand.logo || '') } : {}),
      ...(brand.defaultCurrency ? { defaultCurrency: brand.defaultCurrency } : {}),
      ...(brand.branches !== undefined ? { branches: String(brand.branches || '').trim() } : {}),
    };
    const ok = await this.applyWorkspace(() => ({ brand: clean }));
    if (!ok) throw new Error(this.state.saveError || 'Workspace branding was not saved. Retry saving.');
  }
  async saveFxRates() {
    if (typeof KlozRules !== 'undefined' && !KlozRules.canSetGuardrails(this.myRole())) {
      this.setState({ rulesError: 'Only the workspace owner can change FX reference rates.' });
      return;
    }
    const cur = KlozRules.policyOf(this.state);
    const parseRate = (draft, fallback) => {
      const s = String(draft ?? '').replace(/,/g, '').trim();
      if (!s) return fallback;
      const n = Number(s);
      return Number.isFinite(n) && n > 0 && n <= 1000000 ? n : NaN;
    };
    const USD = parseRate(this.state.fxUsdDraft, cur.fxRates?.USD ?? KlozRules.DEFAULT_FX_TO_NGN.USD);
    const GBP = parseRate(this.state.fxGbpDraft, cur.fxRates?.GBP ?? KlozRules.DEFAULT_FX_TO_NGN.GBP);
    const EUR = parseRate(this.state.fxEurDraft, cur.fxRates?.EUR ?? KlozRules.DEFAULT_FX_TO_NGN.EUR);
    if (!Number.isFinite(USD) || !Number.isFinite(GBP) || !Number.isFinite(EUR)) {
      this.setState({ rulesError: 'Enter positive numeric FX rates (e.g. USD 1600, GBP 2050, EUR 1750).' });
      return;
    }
    const ok = await this.applyWorkspace(st => ({ policy: { ...KlozRules.policyOf(st), fxRates: { USD, GBP, EUR } } }));
    if (ok) {
      this.setState({ rulesError: '', fxUsdDraft: '', fxGbpDraft: '', fxEurDraft: '' });
      this.flash('FX reference rates saved');
    }
  }
  async loadBilling() {
    const id=this.state.workspaceId;if(!id)return;
    try { const billing=await this.request('/api/billing?workspaceId='+encodeURIComponent(id));if(this.state.workspaceId===id)this.setState({billing,billingError:''}); }
    catch(e){if(this.state.workspaceId===id)this.setState({billing:undefined,billingError:e.message});}
  }
  async saveBillingControl(command) {
    if(!this.state.online)throw new Error('You are offline. Reconnect to save billing changes.');
    await this.request('/api/billing','POST',{...command,workspaceId:this.state.workspaceId,revision:this.state.billing.revision});
    this._settingsDirty=false;await this.loadBilling();
  }
  async exportPersonalData() {
    const data=await this.request('/api/personal-export');
    this.downloadSettingsFile(data,'klozdesk-personal-data.json');
  }
  downloadSettingsFile(data,name) {
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  downloadDemoInvoice(invoice) {
    this.downloadSettingsFile({notice:'DEMO INVOICE (NOT A PAYMENT RECEIPT). No money charged.',workspace:this.state.workspaceName,billingContact:{name:this.state.billing.contactName,email:this.state.billing.contactEmail},...invoice},'klozdesk-demo-invoice-'+invoice.id+'.json');
  }
  async closeAccountControl(confirmation,password,deleteOwnedWorkspace) {
    if(!this.state.online)throw new Error('Reconnect before closing your account.');
    if(this.workspaceSnapshot()!==this._saved)throw new Error('Save or resolve workspace changes before closing your account.');
    await this.request('/api/account','POST',{action:'deleteAccount',confirmation,password,deleteOwnedWorkspace,revision:this.state.accountClosure.revision});
    this.clearLocalDrafts();localStorage.removeItem('kd-draft-'+this.state.user?.id);
    this._settingsDirty=false;history.replaceState(null,'',location.pathname);window.location.reload();
  }
  async savePlaybookControl(playbook) {
    const clean = typeof KdPillars !== 'undefined' ? KdPillars.normalizePlaybook(playbook) : playbook;
    const ok = await this.applyWorkspace(() => ({ playbook: clean }));
    if (!ok) throw new Error(this.state.saveError || 'Sales playbook was not saved. Retry saving.');
  }
  async exportSavedWorkspace() {
    if(this.myRole()!=='owner')throw new Error('Only the workspace owner can export the workspace.');
    if(this.workspaceSnapshot()!==this._saved)throw new Error('Save your changes first, or use Download unsaved copy in the header.');
    const data=await this.request('/api/export?workspaceId='+encodeURIComponent(this.state.workspaceId));
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='klozdesk-workspace.json';a.click();URL.revokeObjectURL(url);
  }
  async cleanupIntakeControl() {
    const data=await this.request('/api/settings','POST',{action:'cleanup',workspaceId:this.state.workspaceId,revision:this.state.settingsRevision});
    await this.loadIngest();return data.result+' handled intake copies removed';
  }
  clearLocalDrafts() {
    localStorage.removeItem('kd-draft-'+this.state.workspaceId);
    localStorage.removeItem('kd-setup-draft-'+this.state.workspaceId+'-'+this.state.user?.id);
    this._draftSaved='';
    this.setState({captureText:'',captureValues:{},captureSuggestions:{},captureConsent:false,captureEventId:''});
  }
  async deleteRecordsControl(confirmation,password) {
    if(!await this.saveWorkspace())throw new Error('Save or resolve workspace changes before deleting records.');
    await this.request('/api/settings','POST',{action:'deleteRecords',workspaceId:this.state.workspaceId,revision:this._revision,confirmation,password});
    this._settingsDirty=false;
    this.clearLocalDrafts();
    await this.restoreWorkspace();
  }
  async addField() {
    const ok = await this.applyWorkspace(state => Workflow.defineField(state,{label:state.newFieldLabel,type:state.newFieldType}));
    if (ok) { this.setState({newFieldLabel:'',newFieldType:'text',fieldError:''}); this.flash('Field added · available in Capture and Review'); }
    else if (this.state.createError) this.setState({fieldError:this.state.createError,createError:''});
  }
  async archiveField(key) {
    const ok = await this.applyWorkspace(state => Workflow.archiveField(state,key));
    if (ok) this.flash('Field archived · approved values are kept');
  }
  async applyFieldTemplate(name) {
    const ok = await this.applyWorkspace(state => Workflow.applyTemplate(state,name));
    if (ok) this.flash(name + ' fields added');
  }
  async loadIngest() {
    try {
      const data = await this.request('/api/ingest' + (this.state.workspaceId ? '?workspaceId=' + encodeURIComponent(this.state.workspaceId) : ''));
      this.setState({ingestEvents:data.events,ingestKeys:data.keys,ingestOwner:data.owner,whatsappBot:data.whatsappBot || null,ingestError:'',ingestFailed:false});
    } catch (error) { this.setState({ingestError:this.formatTypedError(error),ingestFailed:true}); }
  }
  async createIngestKey() {
    try {
      if(this.state.workspaceId!==this.state.user?.id)throw new Error('Only the workspace owner can create intake keys.');
      const data = await this.request('/api/ingest','POST',{action:'createKey',label:this.state.ingestKeyLabel || 'Intake key'});
      this.setState({ingestNewKey:data.key,ingestKeyLabel:'',ingestError:'',integrationConnectedModal:true});
      await this.loadIngest();
    } catch (error) { this.setState({ingestError:this.formatTypedError(error)}); }
  }
  async revokeIngestKey(id) {
    const ok = await this.askConfirm({
      title: 'Revoke intake key?',
      message: 'Any WhatsApp bridge, email forwarder, or script using this key will immediately stop sending evidence.',
      confirmLabel: 'Revoke key',
      cancelLabel: 'Cancel',
      tone: 'danger',
      icon: 'hgi-key-01',
    });
    if (!ok) return;
    try { await this.request('/api/ingest','POST',{action:'revokeKey',id}); this.flash('Key revoked'); await this.loadIngest(); }
    catch (error) { this.setState({ingestError:this.formatTypedError(error)}); }
  }
  async markIngestEvent(id,status) {
    try { await this.request('/api/ingest','POST',{action:'markEvent',workspaceId:this.state.workspaceId,id,status}); }
    catch (error) { if (error.status !== 409) { this.setState({ingestError:this.formatTypedError(error)}); return false; } }
    await this.loadIngest();
    return true;
  }
  useIngestEvent(event) {
    const all = [...DEALS.filter(d => d.sample),...(this.state.workspaceDeals || [])];
    const hint = (event.deal_hint || '').toLowerCase();
    const match = hint && all.find(d => d.company.toLowerCase().includes(hint) || hint.includes(d.company.toLowerCase()) || d.id === event.deal_hint);
    const text = (event.subject ? 'Subject: ' + event.subject + '\n' : '') + event.body;
    this.setState({captureText:text.slice(0,20000),captureEventId:event.id,captureDeal:match ? match.id : this.state.captureDeal,captureConsent:false,captureError:match || !hint ? '' : 'No deal matches "' + event.deal_hint + '". Choose the deal before capturing.'});
  }
