//@ Screen navigation and out-of-scope redirects
  go(screen, extra) {
    if(this._settingsSaving){this.flash('Saving settings. Wait a moment before leaving.');return;}
    if(this._settingsDirty){
      this.askConfirm({
        title: 'Discard unsaved settings?',
        message: 'You have unsaved changes on this page. Leave now and discard them, or stay to save first.',
        confirmLabel: 'Discard & leave',
        cancelLabel: 'Stay on page',
        tone: 'warning',
        icon: 'hgi-alert-02',
      }).then((ok) => {
        if (!ok) return;
        this._settingsDirty = false;
        this.go(screen, extra);
      });
      return;
    }
    if(screen==='integrations')this.markGuideAction('integrations');
    if(screen==='queue')this.markGuideAction('review');
    if(screen==='pipeline')this.markGuideAction('deals');
    if(screen==='settings'&&['team','guardrails','workspace'].includes(extra?.settingsTab))this.markGuideAction(extra.settingsTab);
    this._settingsDirty=false;
    this.setState({settingsFeedback:''});
    if(screen==='money'){screen='settings';extra={settingsTab:'team',teamTab:'members',...extra};}
    if(screen==='profile'){screen='settings';extra={settingsTab:'account'};}
    if(screen==='notifsettings'){screen='settings';extra={settingsTab:'notifications'};}
    if(screen==='settings' && extra?.settingsTab==='sources'){screen='integrations';extra={integrationId:'intake'};}
    if(screen==='settings' && extra?.settingsTab==='roles')extra={settingsTab:'guardrails'};
    // PRD first release: named agents, outreach sequences and forecasting are out of scope.
    const OUT_OF_SCOPE = { roster:'dashboard', sequences:'pipeline', builder:'pipeline', reports:'dashboard' };
    let next = Object.assign({}, extra || {});
    if(screen==='deal' && next.dealId && next.dealId!==this.state.dealId) {
      next={dealTab:'overview',emailOpen:false,...next,emailTo:'',emailName:'',emailError:'',emailBaseline:next.emailBaseline||null};
    }
    if(screen==='queue' || this.state.screen==='queue'){
      next={reviewSource:'',reviewQueueTab:'all',reviewSelectedId:'',drawerId:'',...next};
    }
    if(screen==='capture' && next.captureDeal && next.captureDeal!==this.state.captureDeal){
      const draft=this.state.captureText?.trim() || this.state.captureEventId || Object.values(this.state.captureValues||{}).some(Boolean);
      if(draft){
        next.captureDeal=this.state.captureDeal;
        next.captureError='Resumed your unfinished note. Check the deal before saving.';
      }else Object.assign(next,{captureConsent:false,captureValues:{},captureSuggestions:{}});
    }
    if(screen==='capture'&&!next.captureDeal&&!this.state.captureText?.trim()&&!this.state.captureEventId&&!Object.values(this.state.captureValues||{}).some(Boolean)){
      next.captureDeal=this.state.screen==='deal'?this.state.dealId:'';
      next.captureConsent=false;next.captureValues={};next.captureSuggestions={};
    }
    if (OUT_OF_SCOPE[screen]) {
      this.flash('Not part of the first release yet');
      screen = OUT_OF_SCOPE[screen];
      next = {};
    }
    if (next.pipeView === 'forecast') { this.flash('Forecasting is not part of the first release yet'); next.pipeView = 'kanban'; }
    if(screen==='settings' && !next.settingsTab)next.settingsTab='account';
    const settingsAllowed = {
      rep: ['account','notifications','team','help'],
      sales_rep: ['account','notifications','team','help'],
      field_rep: ['account','notifications','team','help'],
      tech_lead: ['account','notifications','team','help'],
      finance: ['account','notifications','team','agents','guardrails','billing','help'],
      manager: ['account','notifications','workspace','fields','team','agents','guardrails','help'],
    }[this.myRole()];
    if(screen==='settings' && settingsAllowed && !settingsAllowed.includes(next.settingsTab))next.settingsTab='account';
    if(screen==='settings' && ((next.settingsTab||this.state.settingsTab)==='team')) { this.loadTeam(); if((next.teamTab||this.state.teamTab)==='audit') this.loadActivity(); }
    const dealChanged = screen === 'deal' && next.dealId && next.dealId !== this.state.dealId;
    const resetRoom = dealChanged
      ? { roomReassignOpen:false, roomReassignTo:'', roomReassignReason:'Team handover', roomReassignError:'', paymentClaimDraft:'', paymentVerifyDraft:'', paymentError:'', receiptPreview:null, receiptError:'' }
      : (screen !== 'deal' ? { receiptPreview:null, receiptError:'' } : {});
    this.setState(Object.assign({ screen, navOpen: false, sectionsOpen:false, captureError: '', reviewError: '', createError: '' }, resetRoom, next));
  }
