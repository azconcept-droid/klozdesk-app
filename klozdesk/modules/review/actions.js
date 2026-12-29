//@ Approval decisions and proposal review actions
  decide(id, verdict) {
    const a = APPROVALS.find(x => x.id === id);
    if (!a || this.state.decided[id]) return;
    const d = Object.assign({}, this.state.decided); d[id] = verdict;
    const next = APPROVALS.filter(x => !d[x.id])[0];
    this.setState({ decided: d, selApproval: next ? next.id : '' });
    this.flash(verdict === 'approved' ? 'Approved · ' + a.title : 'Rejected · agent will not retry');
  }

  myRole() {
    const s = this.state;
    if (s.team && s.team.workspaceId === s.workspaceId && s.team.role) return s.team.role;
    const role = String(s.user?.role || '').toLowerCase();
    if (role) return role === 'rep' ? 'sales_rep' : role;
    return undefined;
  }
  async saveSignoff() {
    if (typeof KlozRules !== 'undefined' && !KlozRules.canSetGuardrails(this.myRole())) {
      this.setState({rulesError:'Only the workspace owner can change the sign-off amount.'});
      return;
    }
    const amount = KlozRules.toAmount(this.state.signoffDraft);
    if (!Number.isFinite(amount) || amount < 0 || amount > 1000000000000) { this.setState({rulesError:'Enter an amount in naira, such as 50000000.'}); return; }
    const ok = await this.applyWorkspace(st => ({policy:{...KlozRules.policyOf(st),signoffAmount:amount}}));
    if (ok) { this.setState({rulesError:'',signoffDraft:''}); this.flash('Sign-off amount saved'); }
  }
  async saveReleasePolicy(nextPolicy) {
    if (typeof KlozRules !== 'undefined' && !KlozRules.canSetGuardrails(this.myRole())) {
      this.setState({rulesError:'Only the workspace owner can change the default release policy.'});
      return;
    }
    const chosen = String(nextPolicy || this.state.releasePolicyDraft || KlozRules.releasePolicyOf(this.state));
    if (!KlozRules.isReleasePolicy(chosen)) {
      this.setState({rulesError:'Choose a valid release policy.'});
      return;
    }
    const ok = await this.applyWorkspace(st => ({policy:{...KlozRules.policyOf(st),releasePolicy:chosen}}));
    if (ok) { this.setState({rulesError:'',releasePolicyDraft:''}); this.flash('Default release policy saved'); }
  }
  async toggleRequireReceipt() {
    if (typeof KlozRules !== 'undefined' && !KlozRules.canSetGuardrails(this.myRole())) {
      this.setState({rulesError:'Only the workspace owner can change receipt verification rules.'});
      return;
    }
    const nextVal = !KlozRules.policyOf(this.state).requireReceiptForVerification;
    const ok = await this.applyWorkspace(st => {
      const pol = { ...KlozRules.policyOf(st) };
      if (nextVal) pol.requireReceiptForVerification = true;
      else delete pol.requireReceiptForVerification;
      return { policy: pol };
    });
    if (ok) {
      this.setState({ rulesError: '' });
      this.flash(nextVal ? 'Receipt attachment now required before Finance verification' : 'Receipt attachment is now optional for Finance verification');
    }
  }
  async sendDispute() {
    const ok = await this.applyWorkspace(state => Workflow.dispute(state,state.disputeId,state.disputeReason,crypto.randomUUID(),new Date().toISOString()));
    if (ok) { this.setState({disputeId:'',disputeReason:'',reviewError:''}); this.flash('Dispute sent for review · the value stays until someone accepts it'); }
  }
  taskLink(state,item) {
    const match=this.similarTasks(state,item)[0];
    return match?{matchLabel:'Link to '+match.value+' · keep '+match.due,linkMatch:()=>this.linkExistingTask(item,match)}:{};
  }
  similarTasks(state,item) {
    const group=state.proposals.filter(p=>p.status==='pending'&&p.dealId===item.dealId&&p.sourceId===item.sourceId);
    const words=(group.find(p=>p.field==='next action')?.edited||'').toLowerCase().split(/\W+/).filter(w=>w.length>=4);
    const owner=group.find(p=>p.field==='next action owner')?.edited;
    return Workflow.ledger(state,item.dealId).tasks.filter(t=>t.owner===owner&&words.some(w=>t.value.toLowerCase().includes(w)));
  }
  async linkExistingTask(item,match) {
    if(!await this.askConfirm({title:'Link to existing task?',message:'Keep '+match.value+' · '+match.owner+' · '+match.due+' '+(match.dueTime||'')+'. The proposed task, owner and date will be declined together.',confirmLabel:'Link existing task',cancelLabel:'Return to review'}))return;
    const ok=await this.applyWorkspace(state=>{
      if(!this.similarTasks(state,item).some(t=>t.id===match.id&&t.due===match.due&&t.dueTime===match.dueTime))return {error:'Task changed. Review the current assignment.'};
      const change=Workflow.review(state,item.id,'rejected',state.user?.name||'Workspace owner',new Date().toISOString(),this.myRole());
      if(change.error)return change;
      const count=change.reviewHistory.length-state.reviewHistory.length;
      return {...change,reviewHistory:change.reviewHistory.map((e,i)=>i<count?{...e,linkedTaskId:match.id,reason:'Linked to '+match.value}:e)};
    });
    if(ok)this.flash('Evidence linked · existing task retained');
  }
  async reviewProposal(id,decision) {
    const selected=this.state.proposals.find(p=>p.id===id);
    if(decision==='accepted'&&selected&&Workflow.trio.includes(selected.field)){
      const group=this.state.proposals.filter(p=>p.status==='pending'&&p.dealId===selected.dealId&&p.sourceId===selected.sourceId&&Workflow.trio.includes(p.field));
      const similar=this.similarTasks(this.state,selected);
      if(similar.length&&!await this.askConfirm({title:'Similar task already open',message:similar.map(t=>t.value+' · '+t.owner+' · '+t.due).join('\n')+'\nSuggested: '+group.map(x=>x.edited).join(' · '),confirmLabel:'Keep both tasks',cancelLabel:'Return to review'}))return;
    }
    const now = new Date().toISOString();
    const ok = await this.applyWorkspace(state => {
      const actor = state.user?.name || 'Workspace owner';
      const prop = (state.proposals || []).find(x => x.id === id);
      const res = Workflow.review(state, id, decision, actor, now, this.myRole());
      if (res && res.error) return res;
      if (decision === 'accepted' && prop && prop.field === 'close request') {
        const outcome = prop.closeOutcome === 'won' || /closed\s+won/i.test(String(prop.edited || '')) ? 'won' : 'lost';
        const reason = outcome === 'lost' ? (prop.closeLossReason || 'Other') : '';
        const competitor = outcome === 'lost' && reason === 'Competitor' ? String(prop.closeCompetitor || '').trim() : '';
        const note = outcome === 'lost' ? String(prop.closeLossNote || prop.quote || '').trim() : '';
        return {
          ...res,
          workspaceDeals: (state.workspaceDeals || []).map(d => d.id === prop.dealId ? {
            ...d,
            closedStatus: outcome,
            closedAt: now,
            closedBy: actor,
            lossReason: reason,
            competitor,
            lossNote: note,
          } : d),
        };
      }
      return res;
    });
    if (ok) { this.setState({reviewError:''}); this.flash(decision === 'accepted' ? 'Approved value saved to the deal' : decision === 'rejected' ? 'Proposal rejected · deal unchanged' : 'Left unresolved · deal unchanged'); }
  }
  async requestProposalApproval(id) {
    const s = this.state;
    const prop = (s.proposals || []).find(p => p.id === id && p.status === 'pending');
    if (!prop) return;
    const allDeals = Workflow.deals ? Workflow.deals(s) : (s.workspaceDeals || []);
    const dealObj = allDeals.find(d => d.id === prop.dealId);
    const dc = Workflow.dealCurrency ? Workflow.dealCurrency(s, prop.dealId) : ((dealObj && dealObj.currency) || 'NGN');
    const rule = KlozRules.approvers({ field: prop.field, decision: 'accepted', value: prop.edited, kind: prop.kind, currency: dc }, { policy: KlozRules.policyOf(s), fieldDefs: s.fieldDefs });
    const members = Array.isArray(s.team?.members) ? s.team.members : [];
    const preferredRole = rule.roles.includes('finance') && !rule.roles.includes('manager') ? 'finance' : 'manager';
    const match = members.find(m => m && m.role === preferredRole) || members.find(m => m && rule.roles.includes(m.role));
    const roleLabel = preferredRole === 'finance' ? 'Finance or workspace owner' : 'Manager or workspace owner';
    const assignedTo = match ? ((match.name || match.email || preferredRole) + ' (' + (match.role === 'finance' ? 'Finance' : match.role === 'owner' ? 'Owner' : 'Manager') + ')') : roleLabel;
    const actor = s.user?.name || s.user?.email || 'Team member';
    const now = new Date().toISOString();
    const ok = await this.applyWorkspace(state => ({
      proposals: (state.proposals || []).map(p => p.id === id ? {
        ...p,
        approvalRequest: {
          requestedBy: actor,
          requestedByRole: this.journeyRole() || 'rep',
          requestedAt: now,
          approverRoles: rule.roles,
          assignedTo,
        },
      } : p),
    }));
    if (ok) {
      this.setState({ reviewError: '' });
      this.flash('Approval requested · ' + assignedTo);
    }
  }
  async reviewProposalsBatch(ids, decision) {
    const uniqueIds = Array.from(new Set(ids || [])).filter(Boolean);
    if (!uniqueIds.length) return false;
    const role = this.myRole();
    const now = new Date().toISOString();
    let approvedCount = 0;
    const ok = await this.applyWorkspace(state => {
      const actor = state.user?.name || 'Workspace owner';
      let working = { ...state, proposals: [...(state.proposals || [])], reviewedFields: { ...(state.reviewedFields || {}) }, reviewHistory: [...(state.reviewHistory || [])] };
      let firstError = '';
      for (const id of uniqueIds) {
        const res = Workflow.review(working, id, decision, actor, now, role);
        if (res && res.error) {
          if (!firstError) firstError = res.error;
          continue;
        }
        working = { ...working, ...res };
        approvedCount += 1;
      }
      if (approvedCount === 0) return { error: firstError || 'No routine proposals were eligible to approve.' };
      return { proposals: working.proposals, reviewedFields: working.reviewedFields, reviewHistory: working.reviewHistory };
    });
    if (ok) {
      this.setState({ reviewError: '' });
      this.flash('Approved ' + approvedCount + (approvedCount === 1 ? ' routine note' : ' routine notes'));
    }
    return ok;
  }
  async suggestFields() {
    const s = this.state;
    if(!s.settingsLoaded || !KdSettings.agentEnabled(s.workspaceSettings,'extract')){this.setState({captureError:'Extraction is paused or settings are loading. You can enter fields manually.'});return;}
    if (!s.captureText.trim() || s.suggestBusy) { this.setState({captureError:'Write or paste the conversation first.'}); return; }
    const fields = Workflow.fieldsOf(s).map(key => ({key,label:Workflow.defs(s).find(d => d.key === key)?.label || key,type:Workflow.typeOf(s,key)}));
    const currency = Workflow.dealCurrency ? Workflow.dealCurrency(s, s.captureDeal) : 'NGN';
    this.setState({suggestBusy:true,captureError:''});
    try {
      const result = await this.request('/api/suggest','POST',{workspaceId:s.workspaceId,text:s.captureText,fields,currency,today:new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'})});
      const list = result.suggestions || [];
      const values = {...this.state.captureValues}, suggestions = {};
      list.forEach(x => { if (!values[x.field]) { values[x.field] = x.value; suggestions[x.field] = x; } });
      this.setState({captureValues:values,captureSuggestions:suggestions});
      this.flash(Object.keys(suggestions).length ? Object.keys(suggestions).length + ' fields suggested · check each one' : 'No new facts found in this text');
    } catch (error) { this.setState({captureError:this.formatTypedError(error)}); }
    finally { this.setState({suggestBusy:false}); }
  }
  async toggleVoiceRecording() {
    if (this.state.voiceBusy) return;
    if (this.state.voiceRecording && this._voiceRecorder) {
      try { this._voiceRecorder.stop(); } catch {}
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.setState({captureError:'Live microphone recording is not supported in this browser. Use Upload audio instead.'});
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio:true});
      const preferred = ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'].find(t => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(t)) || '';
      const recorderOpts = preferred ? {mimeType:preferred, audioBitsPerSecond:24000} : {audioBitsPerSecond:24000};
      let recorder;
      try { recorder = new MediaRecorder(stream, recorderOpts); } catch { recorder = preferred ? new MediaRecorder(stream, {mimeType:preferred}) : new MediaRecorder(stream); }
      const chunks = [];
      this._voiceRecorder = recorder;
      this._voiceStream = stream;
      recorder.ondataavailable = ev => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      recorder.onstop = () => {
        clearInterval(this._voiceTimer);
        this._voiceTimer = null;
        try { stream.getTracks().forEach(t => t.stop()); } catch {}
        this._voiceRecorder = null;
        this._voiceStream = null;
        this.setState({voiceRecording:false,voiceDuration:0});
        const mime = recorder.mimeType || preferred || 'audio/webm';
        const blob = new Blob(chunks, {type:mime});
        if (blob.size < 256) {
          this.setState({captureError:'Recording was too short. Try speaking for a few seconds.'});
          return;
        }
        if (blob.size > 3.2 * 1024 * 1024) {
          this.setState({captureError:'Recording is too large (max 3.2 MB). Keep each voice debrief under 12 minutes.'});
          return;
        }
        this.transcribeAudioBlob(blob, 'site-debrief');
      };
      recorder.start();
      this.setState({voiceRecording:true,voiceDuration:0,captureError:''});
      this._voiceTimer = setInterval(() => {
        const nextSec = (this.state.voiceDuration || 0) + 1;
        this.setState({ voiceDuration: nextSec });
        if (nextSec === 630) {
          this.flash('1 minute 15 seconds left on this voice debrief — auto-saves at 11:45');
        }
        if (nextSec >= 705 && this._voiceRecorder && this._voiceRecorder.state === 'recording') {
          this.flash('Reached 11:45 limit — saving and transcribing your debrief now');
          try { this._voiceRecorder.stop(); } catch {}
        }
      }, 1000);
    } catch {
      this.setState({voiceRecording:false,captureError:'Microphone permission was denied. Allow mic access or upload an audio file instead.'});
    }
  }
  async uploadVoiceNote(event) {
    const input = event?.target;
    const file = input?.files?.[0];
    if (input) input.value = '';
    if (!file) return;
    if (file.size > 3.2 * 1024 * 1024) {
      this.setState({captureError:'Audio file is too large (max 3.2 MB). Record directly in Klozdesk (supports up to 12 minutes) or trim the clip.'});
      return;
    }
    await this.transcribeAudioBlob(file, file.name || 'voice-note');
  }
  async retryVoiceTranscription() {
    if (!this._lastVoiceBlob || this.state.voiceBusy || this.state.voiceRecording) return;
    await this.transcribeAudioBlob(this._lastVoiceBlob, this._lastVoiceName || 'site-debrief');
  }
  async transcribeAudioBlob(blob, fileName, isolated=false) {
    if(isolated && blob.size>3.2*1024*1024)throw new Error('Choose a voice note under 3.2 MB.');
    const s = this.state;
    if(!isolated){this._lastVoiceBlob = blob;
    this._lastVoiceName = fileName || 'site-debrief';}
    if (!s.signedIn) {
      this.setState({captureError:'Sign in to transcribe live voice notes, or edit the guided demo debrief directly.'});
      return '';
    }
    if (!s.settingsLoaded || !KdSettings.agentEnabled(s.workspaceSettings, 'extract')) {
      this.setState({captureError:'Extraction is paused or settings are loading. You can still type the debrief manually.'});
      return '';
    }
    this.setState({voiceBusy:true,captureError:''});
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read the audio file.'));
        reader.readAsDataURL(blob);
      });
      const comma = dataUrl.indexOf(',');
      const audioBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
      const rawMime = String(blob.type || '').split(';')[0].trim().toLowerCase();
      const mimeByExt = /\.(ogg|opus)$/i.test(fileName) ? 'audio/ogg'
        : /\.(m4a|mp4)$/i.test(fileName) ? 'audio/mp4'
        : /\.mp3$/i.test(fileName) ? 'audio/mpeg'
        : /\.wav$/i.test(fileName) ? 'audio/wav'
        : /\.aac$/i.test(fileName) ? 'audio/aac'
        : /\.3gp$/i.test(fileName) ? 'audio/3gpp'
        : /\.amr$/i.test(fileName) ? 'audio/amr'
        : 'audio/webm';
      const inferredMime = (rawMime === 'audio/opus' || rawMime === 'application/ogg')
        ? 'audio/ogg'
        : (rawMime && rawMime !== 'application/octet-stream' ? rawMime : mimeByExt);
      const result = await this.request('/api/transcribe', 'POST', {
        workspaceId: s.workspaceId,
        audioBase64,
        mimeType: inferredMime,
        fileName
      });
      if(this.state.workspaceId!==s.workspaceId || this.state.captureDeal!==s.captureDeal || this.state.user?.id!==s.user?.id){
        this.flash('Deal or workspace changed. Reopen the original deal to transcribe again.');
        return '';
      }
      const transcript = (result.transcript || '').trim();
      if (!transcript) {
        this.setState({captureError:'No speech was detected in that recording.'});
        return '';
      }
      this._lastVoiceBlob = null;
      this._lastVoiceName = '';
      if(isolated)return transcript;
      this.setState(prev => {
        const existing = (prev.captureText || '').trim();
        const nextText = existing ? existing + '\n\n' + transcript : transcript;
        return { captureText: nextText, captureError: '' };
      });
      this.flash('Voice note transcribed · check the text, then click Suggest fields with AI');
      return transcript;
    } catch (error) {
      if(isolated)throw error;
      this.setState({captureError:(error && error.message ? error.message : 'Transcription failed.') + ' Your audio is kept safely in memory — tap Retry transcription when your connection is back.'});
      return '';
    } finally {
      this.setState({voiceBusy:false});
    }
  }
  async consumePendingShareTarget() {
    this._pendingShareTarget = false;
    if (typeof caches === 'undefined') {
      this.setState({ shareTargetNotice: '' });
      return false;
    }
    const CACHE_NAME = 'klozdesk-share-target-v1';
    const SHARE_TTL_MS = 15 * 60 * 1000;
    try {
      const cache = await caches.open(CACHE_NAME);
      const metaRes = await cache.match('/_share/meta');
      const fileRes = await cache.match('/_share/file');
      await cache.delete('/_share/meta').catch(() => {});
      await cache.delete('/_share/file').catch(() => {});
      if (typeof caches.delete === 'function') caches.delete(CACHE_NAME).catch(() => {});

      if (!metaRes) {
        this.setState({ shareTargetNotice: '' });
        return false;
      }
      const meta = await metaRes.json().catch(() => null);
      if (!meta || (meta.savedAt && Date.now() - Number(meta.savedAt) > SHARE_TTL_MS)) {
        this.setState({ shareTargetNotice: '' });
        return false;
      }

      const sharedParts = [meta.title, meta.text, meta.url].map(v => String(v || '').trim()).filter(Boolean);
      const fileName = String(meta.fileName || '').trim();
      const fileType = String(meta.fileType || '').split(';')[0].trim().toLowerCase();

      if (meta.fileTooLarge) {
        this.setState({
          screen: 'capture',
          shareTargetNotice: '',
          captureError: 'Shared WhatsApp audio exceeds 3.2 MB. Trim the voice note or upload a shorter clip.',
        });
        return false;
      }

      let audioBlob = null;
      if (fileRes) {
        const blob = await fileRes.blob();
        const isTxt = fileType === 'text/plain' || /\.txt$/i.test(fileName);
        const isAudio = fileType.startsWith('audio/') || fileType === 'application/ogg' || /\.(ogg|opus|m4a|mp4|mp3|wav|aac|webm|3gp|amr)$/i.test(fileName);
        if (isTxt) {
          const txt = String(await blob.text()).trim();
          if (txt) sharedParts.push(txt);
        } else if (isAudio && blob.size > 0) {
          audioBlob = blob;
        }
      }

      let combinedText = (this.state.captureText || '').trim();
      if (sharedParts.length) {
        const incoming = sharedParts.join('\n').slice(0, 20000);
        combinedText = combinedText ? (combinedText + '\n\n' + incoming).slice(0, 20000) : incoming;
        this.setState({ screen: 'capture', captureText: combinedText });
      } else {
        this.setState({ screen: 'capture' });
      }

      if (audioBlob) {
        this.setState({ shareTargetNotice: 'Transcribing shared WhatsApp voice note…' });
        const transcript = await this.transcribeAudioBlob(audioBlob, fileName || 'whatsapp-voice.ogg');
        if (transcript) {
          combinedText = combinedText ? (combinedText + '\n\n' + transcript).slice(0, 20000) : transcript;
        }
      }

      let matchedCompany = '';
      if (combinedText && typeof KdWhatsApp !== 'undefined' && typeof KdWhatsApp.matchDealFromText === 'function') {
        const deals = (this.state.workspaceDeals || []).filter(d => d && !d.sample);
        const match = KdWhatsApp.matchDealFromText(combinedText, deals, {
          repEmail: this.state.user?.email,
          repName: this.state.user?.name,
        });
        if (match && match.dealId) {
          matchedCompany = match.company;
          this.setState({ captureDeal: match.dealId });
        }
      }

      const notice = matchedCompany
        ? ('Shared from WhatsApp · matched to ' + matchedCompany + ' — review text before capturing.')
        : (combinedText ? 'Shared from WhatsApp · choose the deal below and review before capturing.' : '');
      this.setState({ shareTargetNotice: notice });
      if (matchedCompany) this.flash('Matched shared WhatsApp note to ' + matchedCompany);
      return true;
    } catch {
      this.setState({ shareTargetNotice: '' });
      return false;
    }
  }
  async captureDebrief() {
    if(!this.state.captureDeal){this.setState({captureError:'Choose a deal before saving.'});return false;}
    const {captureDeal, captureText, workspaceId, captureEventId}=this.state;
    const existing=this.state.captures.find(c=>c.dealId===captureDeal && c.text.trim()===captureText.trim());
    if(existing){
      this.setState({captureError:'This note is already saved. Open its review or edit the text.',existingSource:existing.id});
      return;
    }
    const source=crypto.randomUUID();
    const ok = await this.applyWorkspace(state => Workflow.capture(state,{allowTranscript:!!state.settingsLoaded && KdSettings.agentEnabled(state.workspaceSettings,"extract"),text:state.captureText,dealId:state.captureDeal,consent:state.captureConsent,values:state.captureValues,suggestions:state.captureSuggestions},source,new Date().toISOString()));
    if (!ok || this.state.workspaceId!==workspaceId) return;
    this.markGuideAction('capture');
    if (this.state.captureText===captureText && this.state.captureDeal===captureDeal){
      this.setState({captureText:'',captureConsent:false,captureValues:{},captureSuggestions:{},captureError:'',captureEventId:'',manualFields:false});
      if(this.state.screen==='capture')this.go('queue',{reviewSource:source});
    }
    if(captureEventId) await this.markIngestEvent(captureEventId,'captured');
  }
  async reopenProposal(id) {
    const ok = await this.applyWorkspace(state => {
      const item=state.proposals.find(p=>p.id===id);
      if(!item)return {error:'Proposal unavailable.'};
      return {proposals:state.proposals.map(p => (p.id===id || (Workflow.trio.includes(item.field)&&Workflow.trio.includes(p.field)&&p.dealId===item.dealId&&p.sourceId===item.sourceId)) && p.status==='unknown' ? {...p,id:crypto.randomUUID(),status:'pending',previous:Workflow.current(state,p.dealId,p.field)} : p)};
    });
    if (ok) this.go('queue');
  }
  async completeAction(id) {
    const ok = await this.applyWorkspace(state => {
      const action = Workflow.current(state,id,'next action');
      if (!action) return {error:'No approved next action to complete.'};
      return {reviewedFields:{...state.reviewedFields,[Workflow.key(id,'completed action')]:action},reviewHistory:[{id:crypto.randomUUID(),dealId:id,field:'next action',decision:'completed',value:action,actor:state.user?.name || 'Workspace owner',when:new Date().toISOString()},...state.reviewHistory]};
    });
    if (ok) this.flash('Action completed and saved');
  }
  newDealChanges(state) {
      const company = (state.form.company || '').trim();
      const site = (state.form.site || '').trim() || 'Remote';
      const scope = (state.form.scope || '').trim();
      const contact = (state.form.contact || '').trim();
      const rawCurrency = String(state.form.currency || state.brand?.defaultCurrency || 'NGN').trim().toUpperCase();
      const currency = typeof KdPillars !== 'undefined' && KdPillars.normalizeCurrency
        ? KdPillars.normalizeCurrency(rawCurrency)
        : (['NGN','USD','GBP','EUR'].includes(rawCurrency) ? rawCurrency : 'NGN');
      if (!company) return {error:'Add a company name to create this deal.'};
      if (company.length > 200 || site.length > 500 || scope.length > 300) return {error:'Keep the company name under 200 characters and details concise.'};
      if (state.workspaceDeals.some(d => d.company.toLowerCase() === company.toLowerCase() && d.hq.toLowerCase() === site.toLowerCase() && (d.product || '').toLowerCase() === (scope || 'Requirement not yet confirmed').toLowerCase())) return {error:'This deal already exists in your workspace.'};
      const id = crypto.randomUUID();
      return {workspaceDeals:[...state.workspaceDeals,{id,company,hq:site,contact:contact || undefined,initial:company.split(/\s+/).map(x => x[0]).join('').slice(0,3),product:scope || 'Requirement not yet confirmed',value:0,currency,stage:'Discovery',owner:state.user?.name || 'Workspace owner',ownerInitial:'ME',prob:0,signal:'Awaiting first debrief',signalTone:'neutral',sample:false}],dealId:id,captureDeal:id};
  }
  async createDeal() {
    const ok = await this.applyWorkspace(state => this.newDealChanges(state));
    if (ok) { this.markGuideAction('deal'); this.setState({create:'',form:{},createError:''}); this.go('deal'); }
  }
