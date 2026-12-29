// Personal practice is isolated from shared workspace records and synced via personal account preferences.
  guideKey(role=this.myRole()) {
    const s=this.state;
    return 'kd-practice-v2-'+[s.workspaceId,s.user?.id,role].join(':');
  }
  practiceSlot(role=this.myRole()) {
    return [this.state.workspaceId,role].join(':');
  }
  readGuide(role) {
    let local={live:[],completed:0,hidden:false,seen:false};
    try {
      const saved=JSON.parse(localStorage.getItem(this.guideKey(role))||'{}');
      local={live:Array.isArray(saved.live)?saved.live:[],completed:[0,1,2,3].includes(saved.completed)?saved.completed:0,hidden:saved.hidden===true,seen:saved.seen===true};
    } catch {}
    const remote=this.state.personalSettings?.practice?.[this.practiceSlot(role)];
    if(!remote||typeof remote!=='object')return local;
    const rCompleted=[0,1,2,3].includes(remote.completed)?remote.completed:0;
    const rLive=Array.isArray(remote.live)?remote.live:[];
    return {
      live:[...new Set([...local.live,...rLive])].slice(0,20),
      completed:Math.max(local.completed,rCompleted),
      hidden:local.hidden||remote.hidden===true,
      seen:local.seen||remote.seen===true,
    };
  }
  recordGuide(patch) {
    const role=this.myRole();
    const key=this.guideKey(role);
    const progress={...this.guideProgress(),...patch};
    this._practice={key,progress};
    try { localStorage.setItem(key,JSON.stringify(progress)); } catch {}
    const slot=this.practiceSlot(role);
    const basePrefs=typeof KdSettings!=='undefined'?KdSettings.personalOf(this.state.personalSettings):{notifications:{approvals:true,followups:true,agentErrors:true}};
    const nextPractice={...(basePrefs.practice||{}),[slot]:{...basePrefs.practice?.[slot],completed:progress.completed,hidden:!!progress.hidden,seen:!!progress.seen,live:(progress.live||[]).slice(0,20)}};
    const nextPrefs={...basePrefs,practice:nextPractice};
    this.setState({practiceProgress:progress,personalSettings:nextPrefs});
    if(this.state.online&&this.state.settingsLoaded&&this.state.user?.id&&this.state.workspaceId&&role&&typeof this.request==='function'){
      this.request('/api/account','POST',{action:'preferences',preferences:nextPrefs}).catch(()=>{});
    }
  }
  guideProgress() {
    const key=this.guideKey();
    const merged=this.readGuide(this.myRole());
    if(this._practice?.key!==key)return merged;
    const cached=this._practice.progress;
    return {
      live:[...new Set([...(cached.live||[]),...(merged.live||[])])].slice(0,20),
      completed:Math.max(cached.completed||0,merged.completed||0),
      hidden:!!cached.hidden||!!merged.hidden,
      seen:!!cached.seen||!!merged.seen,
    };
  }
  markGuideAction(action) {
    if(!this.state.user?.id||!this.myRole())return;
    const live=this.guideProgress().live||[];
    if(!live.includes(action))this.recordGuide({live:[...live,action]});
  }
  initGuide(data) {
    const identity=data.workspaceId+':'+data.user?.id;
    if(this._guideFor===identity)return;
    this._guideFor=identity;
    this._practice=null;
    this._newOwner=Onboarding.shouldStart(data,data.user?.id,this.myRole()==='owner');
    this.setState({guideMode:'',guideStep:0,practiceProgress:null});
  }
  welcomeMember(team) {
    const s=this.state;
    if(s.journeyGate!=='loading')return;
    if(!team||team.workspaceId!==s.workspaceId){this.setState({journeyGate:'error'});return;}
    try { if(/^[a-f0-9]{64}$/i.test(sessionStorage.getItem('kd-pending-invite')||''))return; } catch {}
    if(!s.settingsLoaded||!team.role){this.setState({journeyGate:'error'});return;}
    const p=this.guideProgress();
    const saved=s.personalSettings?.practice?.[this.practiceSlot()]?.journey;
    const fresh=this.myRole()==='owner'?this._newOwner:!p.seen&&!p.hidden&&!p.completed&&!p.live?.length;
    const start=saved?saved.step!=='done':fresh;
    this.setState({journeyGate:start&&!s.create&&s.screen==='dashboard'?'active':''});
  }
  async retryJourney(){
    this.setState({journeyGate:'loading'});
    await this.loadSettings(true);
    await this.loadTeam();
  }
  journeyCapture(state,input,source){
    const {company,dealId,text,consent,channel,currency}=input;
    const fresh=dealId==='new';
    const changes=fresh?this.newDealChanges({...state,form:{company,currency}}):{};
    if(changes.error)return changes;
    const id=fresh?changes.dealId:dealId;
    if(!(changes.workspaceDeals||state.workspaceDeals).some(d=>d.id===id&&!d.sample&&!d.closedStatus))return {error:'Select an open deal.'};
    const result=Workflow.capture({...state,...changes},{text,dealId:id,consent,allowTranscript:KdSettings.agentEnabled(state.workspaceSettings,'extract')},source,new Date().toISOString());
    if(result.error)return result;
    result.captures[0].channel=channel;
    return {...(fresh?{workspaceDeals:changes.workspaceDeals}:{}),...result};
  }
  async saveFirstConversation(input){
    if(!this.state.online)throw new Error('Reconnect before saving this conversation.');
    const prior=this.state.captures.find(x=>x.id===input.source);
    if(prior){
      if(prior.text!==input.text.trim())throw new Error('This conversation has changed. Check it again.');
      if(await this.saveWorkspace())return;
      throw new Error(this.state.saveError||'Reconnect and retry.');
    }
    const result=this.journeyCapture(this.state,input,input.source);
    if(result.error)throw new Error(result.error);
    if(!await this.applyWorkspace(state=>this.journeyCapture(state,input,input.source)))
      throw new Error(this.state.saveError||this.state.createError||'Unable to save this conversation.');
  }
  async saveJourney(draft){
    const s=this.state, slot=this.practiceSlot(), role=this.myRole();
    if(!s.online)throw new Error('Reconnect to save this step.');
    if(!s.settingsLoaded||!role||s.journeyGate!=='active')throw new Error('Refresh to check your workspace.');
    if(draft.step==='ready' && role==='owner' && this._newOwner && !s.onboarding){
      const error=await this.finishSetup({workspaceName:draft.name,teamSize:draft.size,industry:draft.industry,
        currency:draft.currency,amount:KlozRules.policyOf(s).signoffAmount,releasePolicy:KlozRules.policyOf(s).releasePolicy},false,true);
      if(error)throw new Error(error);
    }
    if(this.state.saveError && !await this.saveWorkspace())throw new Error(this.state.saveError||'Retry saving your workspace.');
    if(slot!==this.practiceSlot()||s.user.id!==this.state.user?.id)throw new Error('Workspace changed. Please refresh.');
    const base=KdSettings.personalOf(this.state.personalSettings);
    const p=this.guideProgress(), done=draft.step==='done';
    const journey=done?{step:'done',focus:draft.focus,goal:draft.goal,next:draft.next,channel:draft.channel,source:draft.source}:draft;
    const live=draft.source?[...new Set([...p.live,'capture'])]:p.live;
    const entry={completed:p.completed,hidden:p.hidden,seen:done||p.seen,live,journey};
    const preferences={...base,practice:{...base.practice,[slot]:entry}};
    if(done){
      await this.request('/api/account','POST',{action:'preferences',preferences});
      this.setState({personalSettings:preferences,journeyGate:'',guideMode:''});
      this.go('dashboard');
      return;
    }
    await this.request('/api/account','POST',{action:'preferences',preferences});
    if(slot!==this.practiceSlot()||s.user.id!==this.state.user?.id)return;
    await new Promise(resolve=>this.setState({personalSettings:preferences},resolve));
  }
  openGuide() {
    this.recordGuide({seen:true});
    this.setState({guideMode:'welcome',menu:'',navOpen:false});
  }
  guideNavigate(step=0) {
    if(!this.myRole())return;
    this.setState({guideMode:'practice',guideStep:Math.min(step,this.guideProgress().completed,2)});
  }
  passPractice(step) {
    if(this.state.guideMode!=='practice'||step!==this.state.guideStep)return;
    const completed=Math.max(this.guideProgress().completed,step+1);
    this.recordGuide({completed,seen:true});
    this.setState({guideMode:step===2?'result':'practice',guideStep:Math.min(2,step+1)});
  }
  closeGuide() {
    this.recordGuide({seen:true});
    this.setState({guideMode:''});
  }
  guideWork(action) {
    const role=this.myRole();
    this.closeGuide();
    if(action==='deal' && ['owner','rep','sales_rep','field_rep'].includes(role)){
      this.go('dashboard',{menu:'',form:{},create:'deal',createError:''});
    } else if(action==='capture' && ['owner','rep','sales_rep','field_rep'].includes(role))this.go('capture');
    else if(action==='integrations' && !this.isRepRole(role))this.go('integrations');
    else if(action==='review')this.go('queue',{reviewSource:'',reviewSelectedId:'',reviewQueueTab:'all'});
    else if(action==='deals')this.go('pipeline',{dealScope:'live',dealOwnerFilter:'all',dealQuery:''});
    else if(role==='owner'&&['team','guardrails','workspace'].includes(action))this.go('settings',{settingsTab:action});
    else this.go('dashboard');
  }
  async finishSetup(draft,skip=false,journey=false) {
    const s=this.state;
    if(this.myRole()!=='owner')return 'Only the workspace owner can change setup.';
    if(!s.online)return 'Reconnect to save your workspace setup.';
    if(skip&&s.onboarding){this.closeGuide();return '';}
    const name=String(draft.workspaceName||'').trim();
    const changes=state=>{
      if(skip)return {onboarding:{industry:'Other',status:'skipped'}};
      const fields=[...Workflow.defs(state)];
      for(const field of Workflow.templates[draft.industry]||[]){
        if(!fields.some(f=>f.key===field.key))fields.push(field);
      }
      const result=Onboarding.complete(state,{industry:draft.industry,fields,amount:draft.amount,releasePolicy:draft.releasePolicy});
      if(result.error)return result;
      if(journey){
        // First-run personalisation never changes approval or release rules.
        delete result.policy;
        result.brand={...state.brand,defaultCurrency:draft.currency};
      }
      result.onboarding={...state.onboarding,...result.onboarding};
      for(const k of ['teamSize','challenge']){if(draft[k])result.onboarding[k]=draft[k];else delete result.onboarding[k];}
      return result;
    };
    if(!skip&&!name)return 'Enter a workspace name.';
    const error=changes(s).error;
    if(error)return error;
    if(!skip&&name!==(s.workspaceName||'').trim()){
      if(!s.settingsLoaded)return 'Workspace settings are still loading. Try again shortly.';
      await this.saveSettingsControl({name,settings:s.workspaceSettings});
    }
    if(s.saveError && !await this.saveWorkspace())return this.state.saveError||'Please retry saving.';
    if(!await this.applyWorkspace(changes))return this.state.saveError||this.state.createError||'Setup could not be saved. Please retry.';
    if(journey)return '';
    if(skip)this.closeGuide();
    else this.openGuide();
    return '';
  }
