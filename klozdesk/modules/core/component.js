//@ Component class start: state, lifecycle, API calls, auth, workspace save/restore
class Component extends DCLogic {
  state = {
    signedIn: false, authScreen: 'signin', onboarding:undefined, guideMode:'', guideStep:0,
    authEmail:'', authPassword:'', authName:'', authError:'', authBusy:false, authPassVisible:false, lastAuthMethod:(() => { try { return localStorage.getItem('kd-last-auth') || ''; } catch (e) { return ''; } })(),
    user:null, saveError:'', saveErrorCode:'', saveStatus:'', workspaceBusy:false, workspaceDeals:[], createError:'', saveConflict:false,
    workspaceId:'', workspaceName:'', team:null, teamError:'', teamBusy:false, inviteEmail:'', inviteResults:[],teamFeedback:'', inviteRole:'rep', joinCode:'', invitationCode:'', sharedUpdate:false,
    screen: 'dashboard', pipeView: 'kanban', dealQuery:'',dealScope:'all',dealStage:'',dealTab:'overview', healthFilter:'all', settingsTab: 'guardrails',
    dealId: 'd1', contactId: 'c1', dirTab: 'contacts', seqOpen: false,
    persona: 'rep', range: 'This week', matrixYear: 'FY26', matrixView: 'dots',
    selApproval: 'a1', queueFilter: 'All', decided: {},
    policies: {sdr:'manual', enrich:'auto', meeting:'notify', forecast:'auto'},
    paused: {}, railOpen: false, navOpen: false, toast: '', w: 1440,
    menu: '', query: '', prefs: {}, notifPrefs: {}, logAgent: 'All', logStatus: 'All',
    create: '', form: {},
    captureText: '', captureConsent: false, captures: [], captureError: '', captureValues:{}, fieldDefs:undefined, policy:undefined, outbound:undefined, riskSnoozes:undefined, playbook:undefined, brand:undefined, fxUsdDraft:'', fxGbpDraft:'', fxEurDraft:'', battleCardOpen:false, emailTo:'', emailName:'', emailOpen:false, emailError:'', emailSendState:'', emailSendNote:'', online:true, signoffDraft:'', rulesError:'', disputeId:'', disputeReason:'', drawerId:'', captureSuggestions:{}, suggestBusy:false, voiceRecording:false, voiceBusy:false, voiceDuration:0, lastSeen:'', setupHidden:false, authNotice:'', newFieldLabel:'', newFieldType:'text', fieldError:'', ingestEvents:[], ingestKeys:[], ingestOwner:false, ingestNewKey:'', ingestKeyLabel:'', ingestError:'', ingestFailed:false, captureEventId:'',
    captureDeal: '', proposals: [], reviewedFields: {}, reviewHistory: [], reviewError: '',
    snoozeOpen: false, snoozeDealId: '', snoozeCompany: '', snoozeSignalType: '', snoozeHeadline: '', snoozeUntil: '', snoozeReason: '', snoozeError: '',
    showAllFlagged: false, showSnoozedRisks: false,
    reassignOpen: false, reassignFrom: '', reassignFromUserId: '', reassignRemoveAfter: false,
    reassignMode: 'bulk', reassignDealIds: [], reassignTo: '', reassignReason: 'Team handover',
    reassignError: '', reassignDealsList: [],
    roomReassignOpen: false, roomReassignTo: '', roomReassignReason: 'Team handover', roomReassignError: '',
    paymentClaimDraft: '', paymentVerifyDraft: '', paymentError: '',
    dealOwnerFilter: 'all', closePanelMode: '', closeLossReason: 'Price', closeLossNote: '', closeCompetitorName: '',
    closeReqOutcome: 'lost', closeReqReason: 'Price', closeReqCompetitor: '', closeReqNote: '',
    contactAddOpen: false, contactNameDraft: '', contactRoleDraft: '', contactPhoneDraft: '', contactEmailDraft: '', contactError: '',
    milestoneAddOpen: false, milestoneLabelDraft: '', milestoneAmountDraft: '', milestoneNoteDraft: '', milestoneStatusDraft: 'claimed', milestoneError: '',
    receiptPreview: null, receiptBusy: false, receiptError: '',
    whatsappBot: null, shareTargetNotice: '',
    erpWebhook: undefined, erpScope: 'all', erpRange: 'all',
    erpQboBank: '', erpQboRevenue: '', erpSageBank: '', erpSageRevenue: '', erpSageDept: '', erpSageTax: '',
    erpTallyBank: '', erpTallyRevenue: '', erpSapBank: '', erpSapAr: '', erpSapRevenue: '',
    erpWhDirty: false, erpWhEnabledDraft: false, erpWhUrlDraft: '', erpWhSecretDraft: '', erpWhSecretVisible: false,
    erpWhEvMilestoneDraft: true, erpWhEvWonDraft: true, erpWhTestBusy: false, erpWhTestResult: null, erpWhError: '',
    opsLeadDraft: '', opsKickoffDraft: '',
    todayRepFilter: 'all', mdSummaryOpen: false, mdSummaryRange: 'week',
    integrationId: null, integrationQuery: '', integrationFilter: 'all', integrationConnectedModal: null,
    agentScreenFilter: 'all', agentScreenQuery: '', agentDetailKey: '', agentDetailTab: 'instructions', agentSettingsDrawerOpen: false, agentInstructionDraft: '', agentInstructionDirty: false, agentConfigs: {},
    todayFeedTab: 'all', todayTimeRange: 'today',
    reviewQueueTab: 'all', reviewSelectedId: '',
    knowledgeTab: 'all', knowledgeQuery: '', knowledgeDocs: [], knowledgeSelectedId: '', knowledgeEditDraft: '',
    addSourceOpen: false, addSourceTab: 'upload', addSourceFiles: [], addSourceTitle: '', addSourceCategory: 'playbook', addSourceContent: '', addSourceError: '',
    teamTab: 'members', teamQuery: '', teamRoleFilter: 'all', teamProfileId: '', auditActorFilter: 'all', auditActionFilter: 'all', auditRangeFilter: '7d',
    workspaceSettings:undefined,settingsRevision:0,settingsLoaded:false,settingsError:'',personalSettings:undefined,
    expStep: 1, chartMode: 'By stage', provOrder: [0,1,2,3],
    masked: { contract: true, personal: true, notes: false, comp: true, ssn: true },
    actPol: { outreach: 'manual', fields: 'notify', disq: 'manual', enrich: 'auto', forecast: 'auto' }
  };

  routeFromPath(pathname) {
    const clean = String(pathname || '').replace(/\/+$/, '') || '/';
    if (clean === '/deals') return { screen: 'pipeline' };
    if (clean.startsWith('/deals/')) {
      const id = decodeURIComponent(clean.slice(7));
      return id ? { screen: 'deal', dealId: id } : { screen: 'pipeline' };
    }
    if (clean === '/capture' || clean === '/share-target') return { screen: 'capture' };
    if (clean === '/agents') return { screen: 'agents' };
    if (clean === '/knowledge') return { screen: 'knowledge' };
    if (clean === '/review') return { screen: 'queue' };
    if (clean === '/team') return { screen: 'settings', settingsTab: 'team' };
    if (clean === '/integrations') return { screen: 'integrations' };
    if (clean === '/settings') return { screen: 'settings' };
    if (clean.startsWith('/settings/')) {
      const rawTab = decodeURIComponent(clean.slice(10));
      const tab = rawTab === 'privacy' ? 'data' : rawTab;
      const allowed = ['team','account','workspace','billing','guardrails','agents','notifications','data','help','fields'];
      return { screen: 'settings', ...(allowed.includes(tab) ? { settingsTab: tab } : {}) };
    }
    if (clean === '/today') return { screen: 'dashboard' };
    return null;
  }
  pathForState() {
    const { screen, dealId, settingsTab } = this.state;
    if (screen === 'pipeline') return '/deals';
    if (screen === 'deal') return dealId ? '/deals/' + encodeURIComponent(dealId) : '/deals';
    if (screen === 'capture') return '/capture';
    if (screen === 'agents') return '/agents';
    if (screen === 'knowledge') return '/knowledge';
    if (screen === 'approvals' || screen === 'queue') return '/review';
    if (screen === 'integrations' || screen === 'sources') return '/integrations';
    if (screen === 'settings') return settingsTab ? '/settings/' + encodeURIComponent(settingsTab) : '/settings';
    return '/today';
  }
  syncUrl(push) {
    try {
      const target = this.pathForState();
      if (location.pathname === target && !location.search) return;
      const fn = push && location.pathname !== '/app/index.html' && location.pathname !== '/' ? 'pushState' : 'replaceState';
      history[fn](null, '', target);
    } catch {}
  }

  componentDidMount() {
    try { const saved = localStorage.getItem('kd-sidebar-collapsed'); if (saved !== null) this.setState({sidebarCollapsed:saved === 'true'}); } catch {}
    try {
      if (typeof navigator !== 'undefined' && navigator.serviceWorker && typeof navigator.serviceWorker.register === 'function') {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      }
    } catch {}
    const initialRoute = this.routeFromPath(location.pathname);
    if (initialRoute) this.setState(initialRoute);
    try {
      const sp = new URLSearchParams(location.search);
      const verifyMilestoneId = sp.get('verify');
      if (verifyMilestoneId && initialRoute && initialRoute.screen === 'deal' && initialRoute.dealId) {
        this._pendingVerifyMilestone = { dealId: initialRoute.dealId, milestoneId: verifyMilestoneId };
      }
      if (sp.get('share-target') === '1') {
        this._pendingShareTarget = true;
        this.setState({ screen: 'capture', shareTargetNotice: 'Loading shared WhatsApp content…' });
      }
      const sharedParts = [sp.get('sharedTitle'), sp.get('sharedText'), sp.get('sharedUrl')].filter(Boolean);
      if (sharedParts.length) {
        this.setState({ screen: 'capture', captureText: sharedParts.join('\n').slice(0, 20000) });
      }
    } catch {}
    this._popState = () => {
      const next = this.routeFromPath(location.pathname);
      if (next) this.setState(next);
    };
    window.addEventListener('popstate', this._popState);
    this.checkRecoveryLink();
    this._hashChange = () => this.checkRecoveryLink();
    window.addEventListener('hashchange',this._hashChange);
    this._navigationKey = event => {
      if (!this.state.navOpen || document.querySelector('.kd-select-panel')) return;
      if (event.key === 'Escape') { this.setState({navOpen:false}); document.querySelector('[aria-label="Open navigation"]')?.focus(); }
      if (event.key === 'Tab') {
        const panel = document.querySelector('.kd-mobile-drawer');
        const controls = panel ? [...panel.querySelectorAll('button,input,summary,[tabindex="0"]')].filter(el => el.getClientRects().length && !el.disabled) : [];
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown',this._navigationKey);
    if (!this._recovery) this.restoreWorkspace();
    this.watchConnection();
    this._stopViewport = this.watchMobileViewport();
    this._sharedPoll = setInterval(() => { if (!this._liveOk) this.refreshSharedWorkspace(); },15000);
    this._focusRefresh = () => this.refreshSharedWorkspace();
    window.addEventListener('focus',this._focusRefresh);
    this._beforeUnload = event => {
      if (this.state.signedIn && (this.workspaceSnapshot() !== this._saved || this._settingsDirty)) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload',this._beforeUnload);
    this.setState({ w: this.measure(), persona: (PERSONAS[this.props.startPersona] ? this.props.startPersona : 'rep') });
    this._r = () => { const w = this.measure(); if (w && w !== this.state.w) this.setState({ w: w }); };
    window.addEventListener('resize', this._r);
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(this._r);
      this._observe();
    }
    requestAnimationFrame(this._r);
    let ticks = 0;
    this._poll = setInterval(() => { this._r(); if (++ticks > 24) { clearInterval(this._poll); this._poll = null; } }, 200);
  }
  _observe() {
    if (!this._ro) return;
    this._ro.disconnect();
    [this._el, document.documentElement, document.body].forEach(el => { if (el) this._ro.observe(el); });
  }
  componentDidUpdate() {
    if (this._r) this._r();
    this.keepDraft();
    if (this.state.signedIn) this.syncUrl(true);
    if (this.state.signedIn && !this.state.saveError && this.workspaceSnapshot() !== this._saved) {
      if (!this._saving && this.state.saveStatus === 'Saved') this.setState({saveStatus:'Unsaved changes'});
      clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => this.saveWorkspace(),300);
    }
  }
  workspaceSnapshot() {
    const {captures,proposals,reviewedFields,reviewHistory,workspaceDeals,fieldDefs,policy,outbound,riskSnoozes,playbook,brand,onboarding,knowledgeDocs,agentConfigs,erpWebhook} = this.state;
    return JSON.stringify({captures,proposals,reviewedFields,reviewHistory,workspaceDeals,fieldDefs,policy,outbound,riskSnoozes,playbook,brand,onboarding,knowledgeDocs,agentConfigs,erpWebhook});
  }
  formatTypedError(error, fallback = 'Request failed.') {
    const raw = String((error && error.message) || fallback).replace(/^[A-Z][A-Z0-9_]{2,}:\s*/, '').trim();
    if (raw === 'Failed to fetch') return 'Connection lost. Your changes remain here; reconnect and retry saving.';
    const code = (error && (error.code || error.reasonCode)) || (error && error.status === 409 ? 'VERSION_STALE' : '');
    if (code === 'VERSION_STALE' && (!raw || raw === 'Request failed.')) {
      return 'Someone else updated this workspace while you were editing. Refresh to load the latest changes.';
    }
    return raw || fallback;
  }
  async request(url, method='GET', body) {
    const response = await fetch(url,{method,headers:{'Content-Type':'application/json'},body:body ? JSON.stringify(body) : undefined});
    if (!this.state.online) this.setState({ online: true });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.error || 'Request failed.');
      error.status = response.status;
      error.code = data.code || data.reasonCode || '';
      error.reasonCode = data.reasonCode || data.code || '';
      throw error;
    }
    return data;
  }
  async restoreWorkspace() {
    try {
      const urlObj = new URL(location.href);
      const inviteToken = urlObj.searchParams.get('invite');
      if (inviteToken && /^[a-f0-9]{64}$/i.test(inviteToken)) {
        try { sessionStorage.setItem('kd-pending-invite', inviteToken); } catch {}
        urlObj.searchParams.delete('invite');
        history.replaceState(null, '', urlObj.pathname + urlObj.search + urlObj.hash);
      }
      let stored = '';
      try { stored = localStorage.getItem('kd-active-workspace') || ''; } catch {}
      const selected = urlObj.searchParams.get('workspace') || stored;
      let data;
      try { data = await this.request('/api/workspace' + (selected ? '?workspaceId=' + encodeURIComponent(selected) : '')); }
      catch (error) { if (!selected || ![400,403].includes(error.status)) throw error; try { localStorage.removeItem('kd-active-workspace'); } catch {} data = await this.request('/api/workspace'); this.flash('Shared workspace unavailable. Returned to your workspace.'); }
      await this.applyLoadedWorkspace(data);
      await this.loadTeam();
      await this.redeemPendingInvite();
    } catch (error) { this.setState({authError:error.status === 401 || /^(unauthorized|Sign in to access your workspace.)$/i.test(error.message) ? '' : 'We couldn’t open your workspace. Please sign in again.'}); }
  }
  async applyLoadedWorkspace(data) {
    if(this.state.workspaceId!==data.workspaceId){this._settingsDirty=false;this.setState({settingsLoaded:false,workspaceSettings:undefined,settingsError:'',emailOpen:false,emailTo:'',emailName:'',emailError:'',emailBaseline:null});}
    this._revision = data.revision;
    const {captures,proposals,reviewedFields,reviewHistory} = data;
    const workspaceDeals = data.workspaceDeals || [];
    const fieldDefs = Array.isArray(data.fieldDefs) ? data.fieldDefs : undefined;
    const policy = data.policy && typeof data.policy === 'object' ? data.policy : undefined;
    const outbound = Array.isArray(data.outbound) ? data.outbound : undefined;
    const riskSnoozes = Array.isArray(data.riskSnoozes) ? data.riskSnoozes : undefined;
    const playbook = data.playbook && typeof data.playbook === 'object' ? data.playbook : undefined;
    const brand = data.brand && typeof data.brand === 'object' ? data.brand : undefined;
    const onboarding = data.onboarding;
    const knowledgeDocs = Array.isArray(data.knowledgeDocs) ? data.knowledgeDocs : [];
    const agentConfigs = data.agentConfigs && typeof data.agentConfigs === 'object' ? data.agentConfigs : {};
    const erpWebhook = data.erpWebhook && typeof data.erpWebhook === 'object' ? data.erpWebhook : undefined;
    this._saved = JSON.stringify({captures,proposals,reviewedFields,reviewHistory,workspaceDeals,fieldDefs,policy,outbound,riskSnoozes,playbook,brand,onboarding,knowledgeDocs,agentConfigs,erpWebhook});
    try { localStorage.setItem('kd-active-workspace', data.workspaceId); } catch {}
    this.syncUrl(false);
    await new Promise(resolve => this.setState({captures,proposals,reviewedFields,reviewHistory,workspaceDeals,fieldDefs,policy,outbound,riskSnoozes,playbook,brand,onboarding,knowledgeDocs,agentConfigs,erpWebhook,erpWhDirty:false,erpWhError:'',workspaceId:data.workspaceId,workspaceName:data.workspaceName,user:data.user,signedIn:true,
      ...(this._guideFor!==data.workspaceId+':'+data.user?.id ? {
        journeyGate:(this.state.screen==='dashboard'||this.state.teamBusy)&&!this._pendingVerifyMilestone&&!this._pendingShareTarget?'loading':'',
        personalSettings:undefined,guideMode:''
      }:{}),authError:'',saveStatus:'Saved',saveError:'',saveConflict:false,sharedUpdate:false},resolve));
    this.initGuide(data);
    this.restoreDraft(data.workspaceId);
    this.loadIngest();
    await this.loadSettings();
    if (this._pendingVerifyMilestone && typeof this.consumePendingVerifyMilestone === 'function') {
      this.consumePendingVerifyMilestone();
    }
    if (this._pendingShareTarget && typeof this.consumePendingShareTarget === 'function') {
      await this.consumePendingShareTarget();
    }
    this.connectLive();
    try {
      const seenKey = 'kd-seen-' + data.workspaceId, prev = localStorage.getItem(seenKey);
      if (this._seenFor !== data.workspaceId) { this._seenFor = data.workspaceId; localStorage.setItem(seenKey,new Date().toISOString()); this.setState({lastSeen:prev || ''}); }
    } catch { /* storage unavailable: skip the since-last-visit summary */ }
  }
  checkRecoveryLink() {
    // Password-recovery links land here with one-time tokens in the address; keep them in memory only.
    const hash = new URLSearchParams(location.hash.slice(1));
    if (hash.get('type') === 'recovery' && hash.get('access_token') && hash.get('refresh_token')) {
      this._recovery = {accessToken:hash.get('access_token'),refreshToken:hash.get('refresh_token')};
      history.replaceState(null,'',location.pathname + location.search);
      this.setState({authScreen:'reset',signedIn:false,authError:'',authPassword:'',authPassVisible:false});
    } else if (hash.get('error_description')) {
      history.replaceState(null,'',location.pathname + location.search);
      this.setState({authError:'This link is invalid or has expired. Request a new link.',authScreen:'forgot'});
    }
  }
  authMessage(error) {
    if (error.status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
    if (/fetch|network|offline/i.test(error.message)) return 'Check your connection and try again.';
    if (this.state.authScreen === 'signin' && (error.status === 401 || /unauthorized|invalid credentials/i.test(error.message))) return 'Check your email and password and try again.';
    if (this.state.authScreen === 'signup' && /already|exists/i.test(error.message)) return 'Try signing in or use another work email.';
    if (this.state.authScreen === 'reset') return 'We couldn’t reset your password. Request a fresh link from sign in.';
    return 'We couldn’t complete your request. Please try again shortly.';
  }
  async requestReset() {
    if (this.state.authBusy) return;
    this.setState({authBusy:true,authField:'',authError:'',authNotice:''});
    try {
      await this.request('/api/password-reset','POST',{email:this.state.authEmail});
      this.setState({authScreen:'sent',authNotice:this.state.authScreen==='sent'?'Reset link requested again.':''});
    } catch (error) { this.setState({authError:this.authMessage(error)}); }
    finally { this.setState({authBusy:false}); }
  }
  async saveNewPassword() {
    if (this.state.authBusy || !this._recovery) return;
    this.setState({authBusy:true,authField:'',authError:''});
    try {
      await this.request('/api/password-update','POST',{...this._recovery,password:this.state.authPassword});
      this._recovery = null;
      this.setState({authPassword:'',authNotice:'',authScreen:'signin',authPassVisible:false});
      await this.restoreWorkspace();
      this.flash('Password updated');
    } catch (error) { this.setState({authError:this.authMessage(error)}); }
    finally { this.setState({authBusy:false}); }
  }
  async authenticate() {
    if (this.state.authBusy) return;
    this.setState({authBusy:true,authField:'',authError:''});
    try {
      const result = await this.request(this.state.authScreen === 'signup' ? '/api/signup' : '/api/login','POST',{email:this.state.authEmail,password:this.state.authPassword,name:this.state.authName});
      this.setState({authPassword:''});
      if (result && result.pending) { this.setState({authError:'',authScreen:'verify',authPassVisible:false}); return; }
      try { localStorage.setItem('kd-last-auth','email'); } catch (e) {}
      this.setState({lastAuthMethod:'email'});
      await this.restoreWorkspace();
    } catch (error) { this.setState({authError:this.authMessage(error)}); }
    finally { this.setState({authBusy:false}); }
  }
  startOAuth(provider) {
    if (provider !== 'google' && provider !== 'microsoft') return;
    let invite = '';
    try { invite = sessionStorage.getItem('kd-pending-invite') || ''; } catch {}
    if (!invite) {
      try { invite = new URLSearchParams(location.search).get('invite') || ''; } catch {}
    }
    const params = new URLSearchParams();
    if (invite) params.set('inviteToken', invite);
    params.set('returnTo', location.pathname + location.search);
    this.setState({authError:''});
    window.location.assign('/api/auth/oauth/' + provider + '/start?' + params.toString());
  }
  async appendTaskAfterConflict(original,revision){
    const id=this.state.workspaceId,actor=this.state.user?.id;
    const previous=JSON.parse(this._saved),local=JSON.parse(original);
    const [task,...older]=local.reviewHistory;
    if(task?.kind!=='task.add'||JSON.stringify({...local,reviewHistory:older})!==this._saved)return null;
    for(let attempt=0;attempt<4;attempt++){
      const fresh=await this.request('/api/workspace?workspaceId='+encodeURIComponent(id));
      if(fresh.workspaceId!==id||fresh.user?.id!==actor||this.state.workspaceId!==id||this.workspaceSnapshot()!==original||fresh.revision<=revision)return null;
      const before=previous.workspaceDeals.find(d=>d.id===task.dealId);
      const after=fresh.workspaceDeals.find(d=>d.id===task.dealId);
      if(!before||!after||before.owner!==after.owner||before.closedStatus!==after.closedStatus||after.opsHandover?.acceptedBy)return null;
      const data={};
      for(const key of ['captures','proposals','reviewedFields','reviewHistory','workspaceDeals','fieldDefs','policy','outbound','riskSnoozes','playbook','brand','onboarding','knowledgeDocs','agentConfigs','erpWebhook'])data[key]=fresh[key];
      data.knowledgeDocs??=[];data.agentConfigs??={};
      const found=data.reviewHistory.find(e=>e.id===task.id);
      if(found)return found.kind===task.kind&&found.value===task.value&&found.dealId===task.dealId?{data,result:fresh}:null;
      if(task.dependsOn&&!Workflow.ledger(data,task.dealId).tasks.some(t=>t.id===task.dependsOn))return null;
      data.reviewHistory=[task,...fresh.reviewHistory];
      revision=fresh.revision;
      try{
        const result=await this.request('/api/workspace','PUT',{workspaceId:id,revision,data});
        return {data,result};
      }catch(e){if(e.status!==409)throw e;}
    }
    return null;
  }
  async saveWorkspace() {
    if (this._saving) return this._savePromise;
    if (!this.state.signedIn || this.state.saveConflict) return false;
    const snapshot = this.workspaceSnapshot();
    if (snapshot === this._saved) return true;
    this._saving = true;
    this._savePromise = (async () => {
      await new Promise(resolve => this.setState({saveStatus:'Saving…',saveError:'',saveErrorCode:''},resolve));
      try {
        let result,merged;
        try{
          result=await this.request('/api/workspace','PUT',{workspaceId:this.state.workspaceId,revision:this._revision,data:JSON.parse(snapshot)});
        }catch(e){
          if(e.status!==409)throw e;
          const retry=await this.appendTaskAfterConflict(snapshot,this._revision);
          if(!retry||this.workspaceSnapshot()!==snapshot)throw e;
          result=retry.result;merged=retry.data;
        }
        this._revision = result.revision;
        const saved = {...(merged||JSON.parse(snapshot)),reviewHistory:result.reviewHistory};
        this._saved = JSON.stringify(saved);
        const sendOutcome = String(result.sendState || result.outcome || result.code || result.reasonCode || '').toUpperCase();
        const extra = ['SEND_UNKNOWN','QUEUED','SENT_CONFIRMED'].includes(sendOutcome)
          ? { emailSendState: sendOutcome, emailSendNote: result.message || (sendOutcome === 'SEND_UNKNOWN' ? 'Provider delivery outcome is unknown. Do not blindly retry; reconcile status first.' : '') }
          : {};
        await new Promise(resolve => this.setState({...merged,reviewHistory:result.reviewHistory,saveStatus:'Saved',sharedUpdate:false,...extra},resolve));
        return true;
      } catch (error) {
        const code = error.code || error.reasonCode || (error.status === 409 ? 'VERSION_STALE' : '');
        const msg = this.formatTypedError(error, 'Request failed.');
        const isConflict = error.status === 409 || error.status === 403 || ['VERSION_STALE','POLICY_CHANGED'].includes(code);
        await new Promise(resolve => this.setState({saveError:msg,saveErrorCode:code,saveConflict:isConflict,saveStatus:'Changes not saved'},resolve));
        return false;
      } finally { this._saving = false; }
    })();
    const ok = await this._savePromise;
    if (ok && this.workspaceSnapshot() !== this._saved) return this.saveWorkspace();
    return ok;
  }
  async applyWorkspace(makeChanges) {
    if (this.state.workspaceBusy || this.state.saveError) return false;
    await new Promise(resolve => this.setState({workspaceBusy:true},resolve));
    try {
      if (!await this.saveWorkspace()) return false;
      const changes = makeChanges(this.state);
      if (changes.error) { this.setState({captureError:changes.error,reviewError:changes.error,createError:changes.error}); return false; }
      await new Promise(resolve => this.setState({...changes,saveStatus:'Unsaved changes'},resolve));
      return await this.saveWorkspace();
    } finally { this.setState({workspaceBusy:false}); }
  }
  async reassignDeals(dealIds, toOwner, reason) {
    const role = this.myRole();
    if (!['owner', 'manager'].includes(role)) {
      const msg = 'Only a manager or the workspace owner can reassign deals.';
      this.setState({ reassignError: msg, roomReassignError: msg });
      this.flash(msg);
      return false;
    }
    if (typeof KdPillars === 'undefined') return false;
    const actor = this.state.user?.name || this.state.user?.email || 'Manager';
    const now = new Date().toISOString();
    const plan = KdPillars.planHandover(this.state, { dealIds, toOwner, actor, now, reason, role });
    if (plan.error) {
      this.setState({ reassignError: plan.error, roomReassignError: plan.error });
      this.flash(plan.error);
      return false;
    }
    const preview=[];
    const member=this.assignmentPeople().find(x=>x.label===toOwner);
    const updated=plan.workspaceDeals.map(d=>{
      if(!dealIds.includes(d.id))return d;
      const prev=this.state.workspaceDeals.find(x=>x.id===d.id);
      const main=Workflow.current(this.state,d.id,'next action');
      if(main)preview.push(d.company+' · '+main+' · '+(Workflow.current(this.state,d.id,'next action owner')||'Unassigned')+' → '+(plan.reviewedFields[d.id+':next action owner']||'Unassigned')+' · '+Workflow.current(this.state,d.id,'next action due'));
      const taskOwners={...d.taskOwners},taskAcks={...d.taskAcks};
      for(const t of Workflow.ledger(this.state,d.id).tasks){
        const move=t.owner===prev.owner&&(!t.department||t.department==='Sales');
        preview.push(d.company+' · '+t.value+' · '+t.owner+' → '+(move?toOwner:t.owner)+' · '+t.due+(t.dueTime?' '+t.dueTime+' WAT':'')+(t.dependsOn?' · blocked by '+(this.state.reviewHistory.find(e=>e.id===t.dependsOn)?.value||'prerequisite'):''));
        if(move){taskOwners[t.id]={owner:toOwner,ownerId:member?.id||''};delete taskAcks[t.id]}
      }
      return {...d,taskOwners,taskAcks};
    });
    if(preview.length&&!await this.askConfirm({title:'Review task ownership',message:preview.join('\n'),confirmLabel:'Transfer listed work',cancelLabel:'Keep current owners'}))return false;
    const ok = await this.applyWorkspace(() => ({
      workspaceDeals: updated,
      proposals: plan.proposals,
      reviewedFields: plan.reviewedFields,
      reviewHistory: plan.reviewHistory,
    }));
    if (ok) {
      this.setState({
        reassignOpen: false, reassignError: '', reassignDealIds: [], reassignDealsList: [],
        reassignRemoveAfter: false, reassignFromUserId: '',
        roomReassignOpen: false, roomReassignError: '', roomReassignReason: 'Team handover',
      });
      this.flash(plan.handedOverCount + (plan.handedOverCount === 1 ? ' deal reassigned to ' : ' deals reassigned to ') + toOwner);
    }
    return ok;
  }
  async acknowledgeHandover(dealId) {
    if (typeof KdPillars === 'undefined') return false;
    const now = new Date().toISOString();
    const ok = await this.applyWorkspace(st => KdPillars.acknowledgeHandover(st, dealId, now));
    if (ok) this.flash('Handover brief acknowledged');
    return ok;
  }
  async snoozeDealRisk(dealId, signalType, until, reason) {
    if (typeof KdPillars === 'undefined') return false;
    const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
    const nowIso = new Date().toISOString();
    const actor = this.state.user?.name || this.state.user?.email || 'Member';
    const res = KdPillars.createRiskSnooze(this.state.riskSnoozes, { dealId, signalType, until, reason, actor, role: this.myRole(), todayIso, nowIso });
    if (res.error) { this.setState({ snoozeError: res.error }); this.flash(res.error); return false; }
    const ok = await this.applyWorkspace(() => ({ riskSnoozes: res.riskSnoozes }));
    if (ok) {
      this.setState({ snoozeOpen: false, snoozeDealId: '', snoozeCompany: '', snoozeSignalType: '', snoozeHeadline: '', snoozeUntil: '', snoozeReason: '', snoozeError: '' });
      this.flash('Risk snoozed until ' + until);
    }
    return ok;
  }
  downloadWorkspace() {
    const copy = {...JSON.parse(this.workspaceSnapshot()),unsentDraft:{text:this.state.captureText,dealId:this.state.captureDeal,consent:this.state.captureConsent,values:this.state.captureValues},unsentDealForm:this.state.form};
    const url = URL.createObjectURL(new Blob([JSON.stringify(copy,null,2)],{type:'application/json'}));
    const a = document.createElement('a'); a.href = url; a.download = 'klozdesk-unsaved-workspace.json'; a.click(); URL.revokeObjectURL(url);
  }
  askConfirm(opts) {
    if (!this._confirmMounted) return Promise.resolve(true);
    if (this._confirmResolve) {
      const prev = this._confirmResolve;
      this._confirmResolve = null;
      prev(false);
    }
    return new Promise((resolve) => {
      this._confirmResolve = resolve;
      this.setState({ confirmDialog: { title: opts.title || 'Confirm action', message: opts.message || '', confirmLabel: opts.confirmLabel || 'Confirm', cancelLabel: opts.cancelLabel || 'Cancel', tone: opts.tone || 'warning', icon: opts.icon || '' } });
    });
  }
  resolveConfirm(confirmed) {
    const fn = this._confirmResolve;
    this._confirmResolve = null;
    if (this.state.confirmDialog) this.setState({ confirmDialog: null });
    if (fn) fn(!!confirmed);
  }
  async reloadWorkspace() {
    const ok = await this.askConfirm({
      title: 'Reload latest saved workspace?',
      message: 'Unsaved changes will be discarded. Download a copy first if you need to keep them.',
      confirmLabel: 'Reload workspace',
      cancelLabel: 'Cancel',
      tone: 'warning',
      icon: 'hgi-refresh',
    });
    if (ok) {
      this._saved = this.workspaceSnapshot();
      window.location.reload();
    }
  }
  async logout() {
    if(this._settingsSaving){this.flash('Saving settings. Try signing out again shortly.');return;}
    if(this._settingsDirty){
      const ok = await this.askConfirm({
        title: 'Sign out and discard unsaved settings?',
        message: 'You have unsaved changes in Settings. Leaving now will discard them.',
        confirmLabel: 'Sign out anyway',
        cancelLabel: 'Stay signed in',
        tone: 'warning',
        icon: 'hgi-logout-01',
      });
      if (!ok) return;
    }
    this._settingsDirty=false;
    if (this._saving || this.state.workspaceBusy) { this.flash('Saving your changes. Try signing out again shortly.'); return; }
    await this.saveWorkspace();
    if (this.state.saveError) return;
    try {
      this.disconnectLive();
    this.unwatchConnection();
    this._stopViewport?.();
      await this.request('/api/logout','POST',{});
      try { localStorage.removeItem('kd-active-workspace'); } catch {}
      try { history.replaceState(null,'','/today'); } catch {}
      this.setState({workspaceId:'',workspaceName:'',team:null,teamError:'',invitationCode:'',joinCode:'',sharedUpdate:false,settingsLoaded:false,workspaceSettings:undefined,personalSettings:undefined,receiptPreview:null,receiptBusy:false,receiptError:'',whatsappBot:null,shareTargetNotice:'',erpWebhook:undefined,erpWhDirty:false,erpWhError:'',erpWhTestResult:null});
      this._guideFor = null;
      this.setState({journeyGate:'',personalSettings:undefined});
      this.setState({signedIn:false,guideMode:'',onboarding:undefined,emailTo:'',emailName:'',emailOpen:false,emailError:'',emailBaseline:null,user:null,workspaceDeals:[],captures:[],proposals:[],reviewedFields:{},reviewHistory:[],menu:'',authScreen:'signin',authPassword:'',authPassVisible:false,captureText:'',captureConsent:false,saveStatus:''});
    } catch (error) { this.setState({saveError:error.message}); }
  }
  measure() {
    return Math.max(
      this._el && this._el.clientWidth || 0,
      document.documentElement && document.documentElement.clientWidth || 0,
      document.body && document.body.clientWidth || 0,
      window.innerWidth || 0
    );
  }
  componentWillUnmount() {
    clearTimeout(this._saveTimer);
    clearInterval(this._sharedPoll);
    clearInterval(this._voiceTimer);
    try { this._voiceStream?.getTracks().forEach(t => t.stop()); } catch {}
    this.disconnectLive();
    window.removeEventListener('focus',this._focusRefresh);
    window.removeEventListener('hashchange',this._hashChange);
    window.removeEventListener('popstate',this._popState);
    window.removeEventListener('keydown',this._navigationKey);
    window.removeEventListener('beforeunload',this._beforeUnload);
    if (this._poll) clearInterval(this._poll);
    if (this._ro) this._ro.disconnect();
    window.removeEventListener('resize', this._r);
  }

