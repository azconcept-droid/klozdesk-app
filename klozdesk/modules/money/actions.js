//@ Secure workspace switching, member invitations and shared update refresh
  async loadTeam() {
    const workspaceId = this.state.workspaceId;
    if (!workspaceId) return;
    try {
      const team = await this.request('/api/team?workspaceId=' + encodeURIComponent(workspaceId));
      if (this.state.workspaceId === workspaceId) await new Promise(resolve=>this.setState({team,teamError:''},()=>{this.welcomeMember(team);resolve();}));
    } catch (error) { if (this.state.workspaceId === workspaceId) this.setState({teamError:error.message,...(this.state.journeyGate==='loading'?{journeyGate:'error'}:{})}); }
  }
  hasWorkspaceDraft() {
    return this.workspaceSnapshot() !== this._saved || !!this.state.captureText.trim() || Object.values(this.state.captureValues).some(Boolean) || Object.values(this.state.form).some(Boolean);
  }
  async switchWorkspace(workspaceId) {
    if (this._settingsSaving || this._saving || this.state.workspaceBusy || this.state.teamBusy || workspaceId === this.state.workspaceId) return;
    if (this.hasWorkspaceDraft() || this._settingsDirty) {
      const ok = await this.askConfirm({
        title: 'Switch workspace and discard unsaved changes?',
        message: 'You have unsaved drafts or settings in this workspace. Stay here to save or download a copy first.',
        confirmLabel: 'Switch & discard',
        cancelLabel: 'Stay here',
        tone: 'warning',
        icon: 'hgi-building-03',
      });
      if (!ok) return;
    }
    this._settingsDirty=false;
    this.setState({teamBusy:true});
    try {
      const data = await this.request('/api/workspace?workspaceId=' + encodeURIComponent(workspaceId));
      await this.applyLoadedWorkspace(data);
      this.setState({captureText:'',captureValues:{},captureConsent:false,form:{},create:'',screen:'dashboard',dealId:'d1',teamError:'',invitationCode:'',team:null,inviteResults:[],teamFeedback:'',reassignOpen:false,reassignFrom:'',reassignFromUserId:'',reassignRemoveAfter:false,reassignMode:'bulk',reassignDealIds:[],reassignTo:'',reassignReason:'Team handover',reassignError:'',reassignDealsList:[],roomReassignOpen:false,roomReassignTo:'',roomReassignReason:'Team handover',roomReassignError:'',paymentClaimDraft:'',paymentVerifyDraft:'',paymentError:'',receiptPreview:null,receiptError:'',erpWhDirty:false,erpWhError:'',erpWhTestResult:null});
      await this.loadTeam();
    } catch (error) { this.setState({teamError:error.message}); }
    finally { this.setState({teamBusy:false}); }
  }
  async inviteTeam() {
    if (this.myRole() !== 'owner') {
      this.setState({teamError:'Only the workspace owner can invite teammates.'});
      return;
    }
    const parsed=KdTeam.parseInviteEmails(this.state.inviteEmail);
    if(parsed.invalid.length || !parsed.emails.length || parsed.emails.length>25) { this.setState({teamError:'Enter 1–25 valid email addresses. Separate them with commas, spaces or line breaks.'}); return; }
    await this.teamCommand({action:'invite_batch',workspaceId:this.state.workspaceId,emails:parsed.emails,role:this.state.inviteRole});
  }
  async teamCommand(command) {
    if (['invite','invite_batch','remove','revoke'].includes(command?.action) && this.myRole() !== 'owner') {
      this.setState({teamError:'Only the workspace owner can manage workspace members and invitations.'});
      return;
    }
    if (this.state.teamBusy || this._saving || this.state.workspaceBusy) return;
    this.setState({teamBusy:true,teamError:'',teamFeedback:''});
    try {
      const data = await this.request('/api/team','POST',command);
      if (command.action === 'invite') this.setState({invitationCode:'',inviteEmail:''});
      if (command.action === 'invite_batch') {
        const d = data.emailDelivery || {};
        const total = command.emails.length;
        let feedback = '';
        if (d.configured === false) {
          feedback = total + ' invitation' + (total === 1 ? '' : 's') + ' saved, but email delivery is not configured on the server yet (add RESEND_API_KEY in Vercel).';
        } else if (d.failedCount > 0 && d.sentCount > 0) {
          feedback = d.sentCount + ' invitation email' + (d.sentCount === 1 ? '' : 's') + ' sent · ' + d.failedCount + ' failed to deliver.';
        } else if (d.failedCount > 0) {
          feedback = 'Invitations saved, but email delivery failed. Check Resend domain/API key configuration.';
        } else {
          feedback = total + ' invitation email' + (total === 1 ? '' : 's') + ' sent. Teammates can click the link in their email to join.';
        }
        this.setState({inviteResults:[],inviteEmail:'',teamFeedback:feedback});
      }
      if (command.action === 'decline_inbox') this.setState({teamFeedback:'Invitation declined.'});
      if (command.action === 'accept' || command.action === 'accept_inbox') {
        this.setState({joinCode:'',teamFeedback:'Invitation accepted. Choose the workspace in navigation to open it.'});
        await this.loadTeam();
        this.flash('Invitation accepted. Select the shared workspace to open it.');
      } else await this.loadTeam();
    } catch (error) { this.setState({teamError:error.message}); }
    finally { this.setState({teamBusy:false}); }
  }
  async loadActivity(opts = {}) {
    const workspaceId = this.state.workspaceId;
    if (!workspaceId || !this.state.signedIn) return;
    const page = Math.max(1, Number(opts.page ?? this.state.auditPage ?? 1) || 1);
    const actor = opts.actor ?? this.state.auditActorFilter ?? 'all';
    const action = opts.action ?? this.state.auditActionFilter ?? 'all';
    const range = opts.range ?? this.state.auditRangeFilter ?? 'all';
    const qs = new URLSearchParams({ page: String(page), limit: '50' });
    // UI filters use display labels/decisions; only send server-native enum values upstream.
    if (actor && actor !== 'all' && /^[a-f0-9-]{36}$/i.test(actor)) qs.set('actorUserId', actor);
    if (action && /^[A-Z][A-Z0-9_]*$/.test(action)) qs.set('action', action);
    if (range === '7d' || range === '30d') qs.set('fromDate', new Date(Date.now() - (range === '7d' ? 7 : 30) * 86400000).toISOString());
    try {
      const data = await this.request('/api/audit?' + qs.toString());
      if (this.state.workspaceId !== workspaceId) return;
      const items = Array.isArray(data.items) ? data.items : [];
      this.setState({ auditLogs: page > 1 ? [...(this.state.auditLogs || []), ...items] : items, auditMeta: data.meta || null, auditPage: page, auditError: '' });
    } catch (error) {
      if (this.state.workspaceId === workspaceId) this.setState({ auditError: error.message || 'Could not load audit log' });
    }
  }
  async refreshSharedWorkspace() {
    if (this.state.journeyGate || !this.state.signedIn || !this.state.workspaceId || this._refreshing || this._saving || this.state.workspaceBusy || this.state.teamBusy || this.state.saveError || document.hidden) return;
    this._refreshing = true;
    const workspaceId = this.state.workspaceId;
    try {
      const data = await this.request('/api/workspace?workspaceId=' + encodeURIComponent(workspaceId));
      if (workspaceId !== this.state.workspaceId || this._saving || this.state.workspaceBusy || this.state.teamBusy) return;
      if (data.revision !== this._revision) {
        if (this.workspaceSnapshot() !== this._saved) this.setState({sharedUpdate:true});
        else { await this.applyLoadedWorkspace(data); this.flash('Shared workspace updated'); }
      }
      await this.loadTeam();
      await this.loadSettings();
      if (this.state.screen === 'capture' || this.state.screen === 'integrations') {
        await this.loadIngest();
      }
    } catch (error) {
      if (error.status === 403 && workspaceId === this.state.workspaceId) this.setState({saveError:'Workspace access removed. Download any drafts, then return to your own workspace.',saveConflict:true,saveStatus:'Access removed'});
    } finally { this._refreshing = false; }
  }
  async redeemPendingInvite() {
    let token = '';
    try { token = sessionStorage.getItem('kd-pending-invite') || ''; } catch {}
    if (!/^[a-f0-9]{64}$/i.test(token)) return;
    try { sessionStorage.removeItem('kd-pending-invite'); } catch {}
    try {
      const accepted=await this.request('/api/team', 'POST', { action: 'accept', code: token });
      const target=accepted.result?.workspaceId;
      if(target && this._newOwner && !this.hasWorkspaceDraft()){
        await this.switchWorkspace(target);
        if(this.state.workspaceId===target)return;
        this.flash('Open the shared workspace from the workspace menu to continue.');
      }
      this.welcomeMember(this.state.team);
      await this.loadTeam();
      this.flash('Invitation accepted · choose the shared workspace from the workspace menu.');
    } catch (error) {
      this.welcomeMember(this.state.team);
      this.flash(error.message || 'Invitation link could not be accepted. Make sure you signed in with the invited email.');
    }
  }
  openInviteModal() {
    if (this.myRole() !== 'owner') {
      this.flash('Only the workspace owner can invite members.');
      return;
    }
    this.setState({ inviteModalOpen: true, teamError: '', teamFeedback: '', inviteResults: [], menu: '' });
    if (!this.state.team) this.loadTeam();
  }
  closeInviteModal() {
    this.setState({ inviteModalOpen: false, teamError: '', teamFeedback: '' });
  }
  openReassignModal({ fromLabel, deals, removeUserId = '', defaultReason = 'Team handover', candidates = [] }) {
    if (!['owner', 'manager'].includes(this.myRole())) {
      this.flash('Only a manager or the workspace owner can reassign deals.');
      return;
    }
    if (removeUserId && this.myRole() !== 'owner') {
      this.flash('Only the workspace owner can remove members.');
      return;
    }
    const list = Array.isArray(deals) ? deals : [];
    this.setState({
      reassignOpen: true,
      reassignFrom: fromLabel || '',
      reassignFromUserId: removeUserId || '',
      reassignRemoveAfter: !!removeUserId,
      reassignMode: 'bulk',
      reassignDealsList: list,
      reassignDealIds: list.map(d => d.id),
      reassignTo: '',
      reassignReason: defaultReason || 'Team handover',
      reassignError: '',
    });
  }
  closeReassignModal() {
    this.setState({
      reassignOpen: false,
      reassignFrom: '',
      reassignFromUserId: '',
      reassignRemoveAfter: false,
      reassignDealIds: [],
      reassignDealsList: [],
      reassignTo: '',
      reassignReason: 'Team handover',
      reassignError: '',
    });
  }
  setReassignMode(mode) {
    const nextMode = mode === 'selective' ? 'selective' : 'bulk';
    const allIds = (this.state.reassignDealsList || []).map(d => d.id);
    this.setState({
      reassignMode: nextMode,
      reassignDealIds: nextMode === 'bulk' ? allIds : this.state.reassignDealIds,
      reassignError: '',
    });
  }
  toggleReassignDeal(dealId) {
    const cur = new Set(this.state.reassignDealIds || []);
    if (cur.has(dealId)) cur.delete(dealId);
    else cur.add(dealId);
    this.setState({ reassignDealIds: [...cur], reassignError: '' });
  }
  async submitReassignModal() {
    const ids = this.state.reassignMode === 'bulk'
      ? (this.state.reassignDealsList || []).map(d => d.id)
      : (this.state.reassignDealIds || []);
    if (!ids.length) {
      this.setState({ reassignError: 'Select at least one deal to reassign.' });
      return false;
    }
    const toOwner = String(this.state.reassignTo || '').trim();
    if (!toOwner) {
      this.setState({ reassignError: 'Select the incoming owner for these deals.' });
      return false;
    }
    const removeUserId = this.state.reassignRemoveAfter ? this.state.reassignFromUserId : '';
    const ok = await this.reassignDeals(ids, toOwner, this.state.reassignReason);
    if (ok && removeUserId && this.myRole() === 'owner') {
      await this.teamCommand({ action: 'remove', workspaceId: this.state.workspaceId, userId: removeUserId });
    }
    return ok;
  }
  async removeWithoutReassign() {
    if (this.myRole() !== 'owner' || !this.state.reassignFromUserId) return;
    const userId = this.state.reassignFromUserId;
    const label = this.state.reassignFrom || 'this member';
    const ok = await this.askConfirm({
      title: 'Remove ' + label + ' without reassigning?',
      message: 'Their active deals will keep their historical owner name until a manager or owner reassigns them.',
      confirmLabel: 'Remove anyway',
      cancelLabel: 'Cancel',
      tone: 'danger',
      icon: 'hgi-user-remove-01',
    });
    if (!ok) return;
    this.closeReassignModal();
    await this.teamCommand({ action: 'remove', workspaceId: this.state.workspaceId, userId });
  }