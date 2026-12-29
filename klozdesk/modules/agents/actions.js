//@ Agent actions: open the agent panel, approve an Outreach draft (copy + record), or dismiss it on this device
  agentDismissKey() { return 'kd-agent-dismissed:' + (this.state.workspaceId || 'local'); }
  agentDismissed() { try { return JSON.parse(localStorage.getItem(this.agentDismissKey()) || '{}'); } catch { return {}; } }
  dismissAgentRun(run) {
    const all = this.agentDismissed(); all[run.signature] = new Date().toISOString();
    try { localStorage.setItem(this.agentDismissKey(),JSON.stringify(all)); } catch {}
    this.setState({agentRun:'',agentError:''});
    this.flash('Draft set aside · the agent drafts again when approved facts change');
  }
  async approveAgentRun(run) {
    const s = this.state;
    if(!s.settingsLoaded || !KdSettings.agentEnabled(s.workspaceSettings,'outreach')){this.setState({agentError:'Outreach is paused or settings are loading. Ask the owner to resume it.'});return;}
    const to = ((s.agentTo || {})[run.dealId] ?? run.lastTo ?? '').trim();
    const draft = Workflow.draftEmail(s,run.dealId,{to,name:(s.agentName || {})[run.dealId] || '',sender:s.user && (s.user.name || s.user.email)});
    if (!draft.recipientOk) { this.setState({agentError:'Add a valid recipient email before approving.'}); return; }
    if (draft.empty) { this.setState({agentError:'There are no approved facts to send.'}); return; }
    if (!s.online) { this.setState({agentError:'You are offline. Approve once you are back online so it is recorded.'}); return; }
    try { await navigator.clipboard.writeText('To: ' + draft.to + '\nSubject: ' + draft.subject + '\n\n' + draft.body); }
    catch { this.setState({agentError:'Your browser blocked copying. Select the email text below and copy it yourself.'}); return; }
    const actor = (s.user && s.user.email) || 'a member';
    const ok = await this.applyWorkspace(state => Workflow.recordOutbound(state,run.dealId,draft,'out-' + Date.now().toString(36),actor,new Date().toISOString()));
    this.setState({agentError:ok ? '' : 'Copied, but the approval was not saved. Retry saving.',agentRun:ok ? '' : run.id});
    if (ok) this.flash('Approved · email copied, paste it into your mail app to send');
  }
