//@ Deal room actions: copy an outbound email built from approved facts, and record that it was copied
  dealReadiness(s) {
    const book=Workflow.ledger(s,s.dealId);
    const fact=field=>Workflow.current(s,s.dealId,field);
    const items=book.tasks.map(t=>t.value+' · '+t.owner+' · '+t.due);
    if(fact('next action') && fact('completed action')!==fact('next action'))items.unshift([fact('next action'),fact('next action owner')||'Unassigned',fact('next action due')||'Date missing'].join(' · '));
    const open=s.proposals.filter(p=>p.dealId===s.dealId&&['pending','unknown'].includes(p.status));
    for(const p of open)items.push(p.field+' · '+(p.edited||'Unknown')+' · needs review');
    if(fact('roof assessment'))items.push('Recorded roof assessment · '+fact('roof assessment'));
    if(book.pending)items.push('Awaiting finance verification · ₦'+(book.pending/100).toLocaleString('en-NG'));
    return {items:items.map(text=>({text})),hasItems:items.length>0};
  }
  emailDraft() {
    const s = this.state;
    return Workflow.draftEmail(s,s.dealId,{to:s.emailTo,name:s.emailName,sender:s.user && (s.user.name || s.user.email)});
  }
  async copyEmail() {
    if(!this.state.settingsLoaded || !KdSettings.agentEnabled(this.state.workspaceSettings,'outreach')){this.setState({emailError:'Outreach is paused or settings are loading. Ask the owner to resume it.'});return;}
    if (this.state.emailSendState === 'SEND_UNKNOWN' && (this.state.outbound || []).some(o => o.dealId === this.state.dealId)) { this.setState({emailError:'Delivery outcome is unconfirmed. Reconcile status before retrying.'}); return; }
    const draft = this.emailDraft();
    if(this.state.emailBaseline && this.state.emailBaseline!==JSON.stringify(draft.facts)){this.setState({emailError:'Review the updated draft first.'});return;}
    if (!draft.recipientOk) { this.setState({emailError:'Check the recipient email address.'}); return; }
    if (draft.empty) { this.setState({emailError:'Approve at least one fact in Review before drafting an email.'}); return; }
    if (!this.state.online) { this.setState({emailError:'You are offline. Copy the email once you are back online so it is recorded.'}); return; }
    const gate=Workflow.ledger(this.state,this.state.dealId).tasks.find(t=>t.quoteGate);
    if(gate && draft.facts.some(f=>f.field==='amount'||Workflow.isQuoteFieldForHealth(this.state,f.field))){
      this.setState({emailError:'Technical sign-off pending. Complete '+gate.value+' with '+gate.owner+' before copying a priced draft.'});return;
    }
    if(this.dealReadiness(this.state).hasItems){
      const proceed = await this.askConfirm({
        title: 'Copy draft with open checks?',
        message: 'This deal has open work or recorded checks. Confirm the scope and any required approvals before sharing. Copy the draft only?',
        confirmLabel: 'Copy draft',
        cancelLabel: 'Review first',
        tone: 'warning',
        icon: 'hgi-alert-02',
      });
      if(!proceed) return;
    }
    try { await navigator.clipboard.writeText('To: ' + draft.to + '\nSubject: ' + draft.subject + '\n\n' + draft.body); }
    catch { this.setState({emailError:'Your browser blocked copying. Select the text in the preview and copy it yourself.'}); return; }
    const actor = (this.state.user && this.state.user.email) || 'a member';
    const ok = await this.applyWorkspace(state => Workflow.recordOutbound(state,state.dealId,draft,'out-' + Date.now().toString(36),actor,new Date().toISOString()));
    this.setState({emailError:ok ? '' : 'Copied, but the record was not saved. Retry saving above.'});
    if (ok && this.state.emailSendState !== 'SEND_UNKNOWN') this.flash('Email copied · paste it into your mail app to send');
  }
  async reconcileOutboundStatus() {
    await this.restoreWorkspace();
    this.setState({ emailSendState: '', emailSendNote: '', emailError: '' });
    this.flash('Outbound status reconciled with latest workspace record');
  }
  async reportPayment(dealId, note) {
    const role = this.myRole();
    if (typeof KdPillars === 'undefined') return false;
    if (!KdPillars.canReportPayment(role)) {
      const msg = 'Your role cannot report customer payment claims.';
      this.setState({ paymentError: msg });
      this.flash(msg);
      return false;
    }
    const actor = this.state.user?.name || this.state.user?.email || 'Member';
    const now = new Date().toISOString();
    const res = KdPillars.reportDealPayment(this.state, { dealId, note, actor, role, now });
    if (res.error) {
      this.setState({ paymentError: res.error });
      this.flash(res.error);
      return false;
    }
    const ok = await this.applyWorkspace(() => ({
      workspaceDeals: res.workspaceDeals,
      reviewHistory: res.reviewHistory,
    }));
    if (ok) {
      this.setState({ paymentClaimDraft: '', paymentError: '' });
      this.flash('Payment claim recorded · awaiting Finance verification');
    }
    return ok;
  }
  async verifyPayment(dealId, note) {
    const role = this.myRole();
    if (typeof KdPillars === 'undefined') return false;
    if (!KdPillars.canVerifyPayment(role)) {
      const msg = 'Only Finance or the workspace owner can verify customer payments.';
      this.setState({ paymentError: msg });
      this.flash(msg);
      return false;
    }
    const actor = this.state.user?.name || this.state.user?.email || 'Finance';
    const now = new Date().toISOString();
    const res = KdPillars.verifyDealPayment(this.state, { dealId, note, actor, role, now });
    if (res.error) {
      this.setState({ paymentError: res.error });
      this.flash(res.error);
      return false;
    }
    const ok = await this.applyWorkspace(() => ({
      workspaceDeals: res.workspaceDeals,
      reviewHistory: res.reviewHistory,
    }));
    if (ok) {
      this.setState({ paymentVerifyDraft: '', paymentError: '' });
      this.flash('Customer payment verified by Finance');
    }
    return ok;
  }
  async proposeDealStage(targetStage) {
    const s = this.state;
    if (!targetStage || s.workspaceBusy) return false;
    if (!s.online) {
      this.setState({ stageError: 'You are offline. Reconnect to propose a stage change.' });
      return false;
    }
    const currentStage = Workflow.current(s, s.dealId, 'stage') || 'Discovery';
    if (targetStage === currentStage) {
      this.setState({ stagePreview: '', stageNote: '', stageError: '' });
      return false;
    }
    const note = (s.stageNote || '').trim();
    const baseText = 'Stage: ' + targetStage + '\n' + (note || ('Stage transition proposed from Deal Room (' + currentStage + ' → ' + targetStage + ').'));
    const alreadyExists = (s.captures || []).some(c => c.dealId === s.dealId && c.text.trim() === baseText.trim());
    const text = alreadyExists ? baseText + ' [' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ']' : baseText;
    const ok = await this.applyWorkspace(state => Workflow.capture(state, {
      text,
      dealId: s.dealId,
      consent: true,
      values: { stage: targetStage },
      suggestions: {},
    }, crypto.randomUUID(), new Date().toISOString()));
    if (ok) {
      this.setState({ stagePreview: '', stageNote: '', stageError: '' });
      const needsSignoff = targetStage === 'Committed';
      this.flash('Proposed move to ' + targetStage + (needsSignoff ? ' · needs manager or owner sign-off in Decisions' : ' · awaiting review in Decisions'));
    } else {
      this.setState({ stageError: this.state.saveError || 'Could not propose stage change. Try again.' });
    }
    return ok;
  }
  async closeDealOutcome(dealId, outcome, lossReason = '', lossNote = '', competitor = '') {
    if (!dealId || !['won', 'lost'].includes(outcome)) return false;
    const role = this.myRole();
    const allowed = typeof KdPillars !== 'undefined' && KdPillars.canCloseDeal ? KdPillars.canCloseDeal(role) : ['owner', 'manager'].includes(role);
    if (!allowed) {
      this.flash('Only a manager or the workspace owner can close deals.');
      return false;
    }
    const dealObj = (this.state.workspaceDeals || []).find(d => d.id === dealId);
    const companyLabel = dealObj?.company || 'this deal';
    if (outcome === 'won') {
      const confirmed = await this.askConfirm({
        title: 'Mark ' + companyLabel + ' as Closed Won?',
        message: 'This moves the deal out of the active pipeline, logs the closure in the audit trail, and unlocks the Sales-to-Ops handover checklist.',
        confirmLabel: 'Mark Closed Won',
        cancelLabel: 'Cancel',
        tone: 'positive',
        icon: 'hgi-checkmark-circle-02',
      });
      if (!confirmed) return false;
    }
    const actor = this.state.user?.name || this.state.user?.email || 'Member';
    const now = new Date().toISOString();
    const cleanReason = outcome === 'lost' ? (lossReason || 'Other') : '';
    const cleanCompetitor = outcome === 'lost' && cleanReason === 'Competitor' ? String(competitor || '').trim() : '';
    const cleanNote = outcome === 'lost' ? String(lossNote || '').trim() : '';
    const summaryVal = outcome === 'won'
      ? 'Closed Won'
      : 'Closed Lost · ' + cleanReason + (cleanCompetitor ? ' (' + cleanCompetitor + ')' : '');
    const auditQuote = outcome === 'won'
      ? 'Marked Closed Won by ' + actor
      : [cleanReason, cleanCompetitor ? 'Competitor: ' + cleanCompetitor : '', cleanNote].filter(Boolean).join(' · ');
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        closedStatus: outcome,
        closedAt: now,
        closedBy: actor,
        lossReason: cleanReason,
        competitor: cleanCompetitor,
        lossNote: cleanNote,
      } : d),
      reviewHistory: [{
        id: crypto.randomUUID(),
        dealId,
        field: 'deal outcome',
        decision: 'accepted',
        kind: 'deal_outcome',
        value: summaryVal,
        proposedValue: summaryVal,
        quote: auditQuote,
        actor,
        when: now,
      }, ...(state.reviewHistory || [])],
    }));
    if (ok) {
      this.setState({ closePanelMode: '', closeLossNote: '', closeCompetitorName: '' });
      this.flash(outcome === 'won' ? 'Deal marked Closed Won' : 'Deal marked Closed Lost');
    }
    return ok;
  }
  async reopenDealOutcome(dealId) {
    if (!dealId) return false;
    const role = this.myRole();
    const allowed = typeof KdPillars !== 'undefined' && KdPillars.canCloseDeal ? KdPillars.canCloseDeal(role) : ['owner', 'manager'].includes(role);
    if (!allowed) {
      this.flash('Only a manager or the workspace owner can reopen deals.');
      return false;
    }
    const dealObj = (this.state.workspaceDeals || []).find(d => d.id === dealId);
    const companyLabel = dealObj?.company || 'this deal';
    const warn = dealObj?.lossReason ? ' Any recorded loss reason or note will be cleared.' : '';
    const confirmed = await this.askConfirm({
      title: 'Reopen ' + companyLabel + '?',
      message: 'This returns the deal to the active pipeline and logs the change in the audit trail.' + warn,
      confirmLabel: 'Reopen deal',
      cancelLabel: 'Cancel',
      tone: 'warning',
      icon: 'hgi-refresh',
    });
    if (!confirmed) return false;
    const actor = this.state.user?.name || this.state.user?.email || 'Member';
    const now = new Date().toISOString();
    const priorStatus = dealObj?.closedStatus === 'won' ? 'Closed Won' : dealObj?.closedStatus === 'lost' ? ('Closed Lost (' + (dealObj.lossReason || 'Other') + ')') : 'Closed';
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        closedStatus: '',
        closedAt: '',
        closedBy: '',
        lossReason: '',
        competitor: '',
        lossNote: '',
      } : d),
      reviewHistory: [{
        id: crypto.randomUUID(),
        dealId,
        field: 'deal outcome',
        decision: 'accepted',
        kind: 'deal_outcome',
        value: 'Reopened to active pipeline',
        proposedValue: 'Reopened to active pipeline',
        quote: 'Reopened from ' + priorStatus + ' by ' + actor,
        actor,
        when: now,
      }, ...(state.reviewHistory || [])],
    }));
    if (ok) this.flash('Deal reopened to active pipeline');
    return ok;
  }
  async requestDealClose(dealId) {
    const s = this.state;
    if (!dealId || s.workspaceBusy) return false;
    const outcome = s.closeReqOutcome === 'won' ? 'won' : 'lost';
    const reason = outcome === 'lost' ? (s.closeReqReason || 'Price') : '';
    const competitor = outcome === 'lost' && reason === 'Competitor' ? String(s.closeReqCompetitor || '').trim() : '';
    const note = String(s.closeReqNote || '').trim();
    const proposedValue = outcome === 'won'
      ? 'Closed Won'
      : 'Closed Lost · ' + reason + (competitor ? ' (' + competitor + ')' : '');
    const actor = s.user?.name || s.user?.email || 'Rep';
    const now = new Date().toISOString();
    const sourceId = crypto.randomUUID();
    const sourceText = 'Close request: ' + proposedValue + (note ? '\nNote: ' + note : '') + '\nRequested by ' + actor;
    const ok = await this.applyWorkspace(state => ({
      captures: [{
        id: sourceId,
        dealId,
        text: sourceText,
        consent: true,
        when: now,
        status: '1 close request awaiting manager sign-off',
      }, ...(state.captures || [])],
      proposals: [...(state.proposals || []), {
        id: sourceId + '-close',
        sourceId,
        dealId,
        field: 'close request',
        previous: 'Open deal',
        edited: proposedValue,
        quote: note || proposedValue,
        line: 1,
        sourceText,
        status: 'pending',
        createdAt: now,
        closeOutcome: outcome,
        closeLossReason: reason,
        closeCompetitor: competitor,
        closeLossNote: note,
      }],
    }));
    if (ok) {
      this.setState({ closePanelMode: '', closeReqNote: '', closeReqCompetitor: '' });
      this.flash('Close request sent to Review for manager or owner sign-off');
    }
    return ok;
  }
  async addDealContact(dealId) {
    const s = this.state;
    const name = (s.contactNameDraft || '').trim();
    const role = (s.contactRoleDraft || '').trim() || 'Stakeholder';
    const phone = (s.contactPhoneDraft || '').trim();
    const email = (s.contactEmailDraft || '').trim();
    if (!name) {
      this.setState({ contactError: 'Add a contact name.' });
      return false;
    }
    const item = { id: 'ct-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), name, role, phone, email };
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        contacts: [...(Array.isArray(d.contacts) ? d.contacts : []), item],
      } : d),
    }));
    if (ok) {
      this.setState({ contactAddOpen: false, contactNameDraft: '', contactRoleDraft: '', contactPhoneDraft: '', contactEmailDraft: '', contactError: '' });
      this.flash('Contact added to deal');
    }
    return ok;
  }
  async removeDealContact(dealId, contactId, contactName) {
    const label = (contactName || 'this contact').trim();
    const confirmed = await this.askConfirm({
      title: 'Remove ' + label + '?',
      message: 'They will be removed from Key contacts on this deal. Past call notes and audit history stay intact.',
      confirmLabel: 'Remove contact',
      cancelLabel: 'Cancel',
      tone: 'danger',
      icon: 'hgi-user-remove-01',
    });
    if (!confirmed) return false;
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        contacts: (Array.isArray(d.contacts) ? d.contacts : []).filter(c => c.id !== contactId),
      } : d),
    }));
    if (ok) this.flash('Contact removed');
    return ok;
  }
  async addPaymentMilestone(dealId) {
    const s = this.state;
    const label = (s.milestoneLabelDraft || '').trim();
    const rawDraft = String(s.milestoneAmountDraft || '').trim();
    const match = rawDraft.match(/^[₦$£€]?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*([kmb])?$/i);
    let amount = NaN;
    if (match) {
      const base = Number(match[1].replace(/,/g, '') + (match[2] ? '.' + match[2] : ''));
      const unit = (match[3] || '').toLowerCase();
      const mult = unit === 'k' ? 1e3 : unit === 'm' ? 1e6 : unit === 'b' ? 1e9 : 1;
      amount = Math.round(base * mult * 100) / 100;
    }
    const note = (s.milestoneNoteDraft || '').trim();
    if (!label || !Number.isFinite(amount) || amount <= 0) {
      this.setState({ milestoneError: 'Enter a milestone label and valid amount (e.g. 42500000 or 42.5M).' });
      return false;
    }
    const actor = s.user?.name || s.user?.email || 'Member';
    const now = new Date().toISOString();
    const role = this.myRole();
    const canSchedule = typeof KdPillars !== 'undefined' ? KdPillars.canVerifyPayment(role) : ['finance', 'owner'].includes(role);
    const status = canSchedule && s.milestoneStatusDraft === 'scheduled' ? 'scheduled' : 'claimed';
    const ms = {
      id: 'ms-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      label,
      amount,
      note,
      status,
      claimedBy: actor,
      claimedAt: now,
    };
    const duplicate=KlozRules.paymentProblem(s.workspaceDeals,s.workspaceDeals.find(d=>d.id===dealId),ms);
    if(duplicate){this.setState({milestoneError:duplicate});return false;}
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        paymentMilestones: [...(Array.isArray(d.paymentMilestones) ? d.paymentMilestones : []), ms],
      } : d),
    }));
    if (ok) {
      this.setState({ milestoneAddOpen: false, milestoneLabelDraft: '', milestoneAmountDraft: '', milestoneNoteDraft: '', milestoneStatusDraft: 'claimed', milestoneError: '' });
      this.flash(status === 'scheduled' ? 'Payment milestone scheduled' : 'Milestone logged, awaiting Finance verification');
    }
    return ok;
  }
  async markMilestoneClaimed(dealId, milestoneId) {
    const actor = this.state.user?.name || this.state.user?.email || 'Member';
    const now = new Date().toISOString();
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        paymentMilestones: (Array.isArray(d.paymentMilestones) ? d.paymentMilestones : []).map(m => m.id === milestoneId && m.status === 'scheduled' ? {
          ...m,
          status: 'claimed',
          claimedBy: actor,
          claimedAt: now,
        } : m),
      } : d),
    }));
    if (ok) this.flash('Milestone marked paid — awaiting Finance verification');
    return ok;
  }
  async verifyPaymentMilestone(dealId, milestoneId) {
    const s=this.state,d=s.workspaceDeals.find(x=>x.id===dealId),m=d?.paymentMilestones?.find(x=>x.id===milestoneId);
    if(!m||m.status!=='claimed')return false;
    if(KlozRules.policyOf(s).requireReceiptForVerification && !(m.receiptData && m.receiptName)){
      this.flash('Attach a payment receipt before verifying this milestone.');
      return false;
    }
    const bankRef=window.prompt('Confirm the credit of '+this.money(m.amount,d.currency||'NGN')+' against the bank statement. Enter the unique bank transaction ID.');
    if(!bankRef?.trim())return false;
    const issue=KlozRules.paymentProblem(s.workspaceDeals,d,{...m,bankRef});
    if(issue){this.flash(issue);return false;}
    const role = this.myRole();
    const allowed = typeof KdPillars !== 'undefined' ? KdPillars.canVerifyPayment(role) : ['finance', 'owner'].includes(role);
    if (!allowed) {
      this.flash('Only Finance or the workspace owner can verify payments.');
      return false;
    }
    const actor = this.state.user?.name || this.state.user?.email || 'Finance';
    const now = new Date().toISOString();
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        paymentMilestones: (Array.isArray(d.paymentMilestones) ? d.paymentMilestones : []).map(m => m.id === milestoneId ? {
          ...m,bankRef:bankRef.trim(),
          status: 'verified',
          verifiedBy: actor,
          verifiedAt: now,
        } : m),
      } : d),
    }));
    if (ok) this.flash('Milestone payment verified by Finance');
    return ok;
  }
  triggerMilestoneReceiptUpload(dealId, milestoneId) {
    if (!dealId || !milestoneId || this.state.receiptBusy || this.state.workspaceBusy) return;
    const dealObj = (this.state.workspaceDeals || []).find(d => d.id === dealId);
    const ms = (Array.isArray(dealObj?.paymentMilestones) ? dealObj.paymentMilestones : []).find(m => m.id === milestoneId);
    if (!dealObj || dealObj.sample || !ms) return;
    const role = this.myRole();
    const canManage = typeof KdPillars !== 'undefined' && KdPillars.canManageMilestoneReceipt
      ? KdPillars.canManageMilestoneReceipt(role, ms.status)
      : (ms.status === 'verified' ? ['finance', 'owner'].includes(role) : ['rep', 'manager', 'finance', 'owner'].includes(role));
    if (!canManage) {
      const msg = 'Only Finance or the workspace owner can modify receipts on verified payments.';
      this.setState({ receiptError: msg });
      this.flash(msg);
      return;
    }
    this._receiptTarget = { dealId, milestoneId };
    this.setState({ receiptError: '' });
    const input = document.getElementById('kd-milestone-receipt-file');
    if (input) {
      input.value = '';
      input.click();
    }
  }
  async onMilestoneReceiptFile(event) {
    const input = event?.target;
    const file = input?.files?.[0];
    if (input) input.value = '';
    const target = this._receiptTarget;
    this._receiptTarget = null;
    if (!file || !target) return false;
    return this.attachMilestoneReceipt(target.dealId, target.milestoneId, file);
  }
  async attachMilestoneReceipt(dealId, milestoneId, file) {
    if (!dealId || !milestoneId || !file) return false;
    const dealObj = (this.state.workspaceDeals || []).find(d => d.id === dealId);
    const ms = (Array.isArray(dealObj?.paymentMilestones) ? dealObj.paymentMilestones : []).find(m => m.id === milestoneId);
    if (!dealObj || dealObj.sample || !ms) return false;

    const role = this.myRole();
    const canManage = typeof KdPillars !== 'undefined' && KdPillars.canManageMilestoneReceipt
      ? KdPillars.canManageMilestoneReceipt(role, ms.status)
      : (ms.status === 'verified' ? ['finance', 'owner'].includes(role) : ['rep', 'manager', 'finance', 'owner'].includes(role));
    if (!canManage) {
      const msg = 'Only Finance or the workspace owner can modify receipts on verified payments.';
      this.setState({ receiptError: msg });
      this.flash(msg);
      return false;
    }

    this.setState({ receiptBusy: true, receiptError: '' });
    let prepared;
    try {
      const utils = typeof window !== 'undefined' ? window.KdReceiptUtils : undefined;
      if (!utils || typeof utils.prepareReceiptFile !== 'function') {
        throw new Error('Receipt upload helper is unavailable in this environment.');
      }
      prepared = await utils.prepareReceiptFile(file);
    } catch (err) {
      const msg = (err && err.message) || 'Could not process the receipt file.';
      this.setState({ receiptBusy: false, receiptError: msg });
      this.flash(msg);
      return false;
    } finally {
      this.setState({ receiptBusy: false });
    }

    if (ms.receiptData) {
      const confirmed = await this.askConfirm({
        title: 'Replace attached receipt?',
        message: 'Replace "' + (ms.receiptName || 'current receipt') + '" with "' + prepared.receiptName + '" on ' + (ms.label || 'this milestone') + '?',
        confirmLabel: 'Replace receipt',
        cancelLabel: 'Keep current',
        tone: 'warning',
        icon: 'hgi-upload-04',
      });
      if (!confirmed) return false;
    }

    const actor = this.state.user?.name || this.state.user?.email || 'Member';
    const now = new Date().toISOString();
    const receiptPatch = {
      receiptName: prepared.receiptName,
      receiptType: prepared.receiptType,
      receiptData: prepared.receiptData,
      receiptUploadedBy: actor,
      receiptUploadedAt: now,
    };

    const projectedDeals = (this.state.workspaceDeals || []).map(d => d.id === dealId ? {
      ...d,
      paymentMilestones: (Array.isArray(d.paymentMilestones) ? d.paymentMilestones : []).map(m =>
        m.id === milestoneId ? { ...m, ...receiptPatch } : m
      ),
    } : d);
    const projectedSnapshot = JSON.stringify({ ...JSON.parse(this.workspaceSnapshot()), workspaceDeals: projectedDeals });
    const projectedBytes = typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(projectedSnapshot).length
      : projectedSnapshot.length;
    if (projectedBytes > 940000) {
      const msg = 'Workspace storage limit reached (1 MB max). Remove an older receipt or use a smaller image screenshot.';
      this.setState({ receiptError: msg });
      this.flash(msg);
      return false;
    }

    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        paymentMilestones: (Array.isArray(d.paymentMilestones) ? d.paymentMilestones : []).map(m =>
          m.id === milestoneId ? { ...m, ...receiptPatch } : m
        ),
      } : d),
    }));
    if (ok) {
      this.setState({ receiptError: '' });
      this.flash(ms.receiptData ? 'Payment receipt replaced' : 'Payment receipt attached');
    }
    return ok;
  }
  async removeMilestoneReceipt(dealId, milestoneId) {
    if (!dealId || !milestoneId) return false;
    const dealObj = (this.state.workspaceDeals || []).find(d => d.id === dealId);
    const ms = (Array.isArray(dealObj?.paymentMilestones) ? dealObj.paymentMilestones : []).find(m => m.id === milestoneId);
    if (!dealObj || dealObj.sample || !ms || !ms.receiptData) return false;

    const role = this.myRole();
    const canManage = typeof KdPillars !== 'undefined' && KdPillars.canManageMilestoneReceipt
      ? KdPillars.canManageMilestoneReceipt(role, ms.status)
      : (ms.status === 'verified' ? ['finance', 'owner'].includes(role) : ['rep', 'manager', 'finance', 'owner'].includes(role));
    if (!canManage) {
      const msg = 'Only Finance or the workspace owner can modify receipts on verified payments.';
      this.setState({ receiptError: msg });
      this.flash(msg);
      return false;
    }

    const confirmed = await this.askConfirm({
      title: 'Remove payment receipt?',
      message: 'Delete "' + (ms.receiptName || 'this receipt') + '" from ' + (ms.label || 'this milestone') + '? This frees workspace storage immediately and cannot be undone.',
      confirmLabel: 'Remove receipt',
      cancelLabel: 'Cancel',
      tone: 'danger',
      icon: 'hgi-delete-02',
    });
    if (!confirmed) return false;

    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => d.id === dealId ? {
        ...d,
        paymentMilestones: (Array.isArray(d.paymentMilestones) ? d.paymentMilestones : []).map(m => {
          if (m.id !== milestoneId) return m;
          const next = { ...m };
          delete next.receiptName;
          delete next.receiptType;
          delete next.receiptData;
          delete next.receiptUploadedBy;
          delete next.receiptUploadedAt;
          return next;
        }),
      } : d),
    }));
    if (ok) {
      const preview = this.state.receiptPreview;
      if (preview && preview.dealId === dealId && preview.milestoneId === milestoneId) {
        this.setState({ receiptPreview: null, receiptError: '' });
      }
      this.flash('Payment receipt removed');
    }
    return ok;
  }
  openReceiptPreview(dealId, milestoneId) {
    if (!dealId || !milestoneId) return;
    this.setState({ receiptPreview: { dealId, milestoneId }, receiptError: '' });
  }
  closeReceiptPreview() {
    if (this.state.receiptPreview) this.setState({ receiptPreview: null });
  }
  buildFinanceVerifyUrl(dealId, milestoneId) {
    if (!dealId || !milestoneId) return '';
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null')
      ? location.origin
      : 'https://klozdesk.com';
    const params = ['verify=' + encodeURIComponent(milestoneId)];
    if (this.state.workspaceId) params.push('workspace=' + encodeURIComponent(this.state.workspaceId));
    return origin + '/deals/' + encodeURIComponent(dealId) + '?' + params.join('&');
  }
  buildFinanceVerifyWhatsAppMessage(dealObj, ms) {
    if (!dealObj || !ms) return '';
    const dealCur = dealObj.currency || 'NGN';
    const amountLabel = typeof this.money === 'function' ? this.money(ms.amount, dealCur) : String(ms.amount || '');
    const url = this.buildFinanceVerifyUrl(dealObj.id, ms.id);
    const lines = [
      'Finance verification needed — ' + (dealObj.company || 'Deal'),
      'Milestone: ' + (ms.label || 'Payment') + (amountLabel ? ' · ' + amountLabel : ''),
    ];
    if (ms.note) lines.push('Ref / Note: ' + ms.note);
    lines.push(ms.receiptName ? ('Receipt attached: ' + ms.receiptName) : 'Receipt: Not attached yet');
    if (url) lines.push('Verify in Klozdesk: ' + url);
    return lines.join('\n');
  }
  async copyMilestoneVerifyLink(dealId, milestoneId) {
    const url = this.buildFinanceVerifyUrl(dealId, milestoneId);
    if (!url) return false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
        this.flash('Finance verification link copied');
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      this.flash('Finance verification link copied');
      return true;
    } catch {
      this.flash('Copy this link: ' + url);
      return false;
    }
  }
  shareMilestoneWithFinance(dealId, milestoneId) {
    if (!dealId || !milestoneId) return false;
    const dealObj = (this.state.workspaceDeals || []).find(d => d.id === dealId);
    const ms = (Array.isArray(dealObj?.paymentMilestones) ? dealObj.paymentMilestones : []).find(m => m.id === milestoneId);
    if (!dealObj || dealObj.sample || !ms) return false;
    const text = this.buildFinanceVerifyWhatsAppMessage(dealObj, ms);
    const waUrl = 'https://wa.me/?text=' + encodeURIComponent(text);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(this.buildFinanceVerifyUrl(dealId, milestoneId)).catch(() => {});
      }
    } catch {}
    try {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch {}
    this.flash('Opened WhatsApp brief for Finance (verify link copied)');
    return true;
  }
  consumePendingVerifyMilestone() {
    const pending = this._pendingVerifyMilestone;
    if (!pending || !pending.dealId || !pending.milestoneId) return false;
    this._pendingVerifyMilestone = null;
    const dealObj = (this.state.workspaceDeals || []).find(d => d.id === pending.dealId);
    if (!dealObj) {
      this.flash('That payment verification link could not be found in this workspace.');
      return false;
    }
    const ms = (Array.isArray(dealObj.paymentMilestones) ? dealObj.paymentMilestones : []).find(m => m.id === pending.milestoneId);
    if (!ms) {
      this.setState({ screen: 'deal', dealId: dealObj.id });
      this.flash('Opened ' + dealObj.company + ' — milestone was not found.');
      return false;
    }
    if (ms.receiptData) {
      this.setState({
        screen: 'deal',
        dealId: dealObj.id,
        receiptPreview: { dealId: dealObj.id, milestoneId: ms.id },
        receiptError: '',
      });
      this.flash(ms.status === 'verified'
        ? 'This payment milestone is already verified by Finance.'
        : 'Receipt opened for Finance verification.');
    } else {
      this.setState({ screen: 'deal', dealId: dealObj.id, receiptError: '' });
      this.flash(ms.status === 'verified'
        ? 'This payment milestone is already verified by Finance.'
        : 'Milestone opened — no receipt image is attached yet.');
    }
    return true;
  }
  async updateOpsHandover(dealId, patch) {
    if (!dealId) return false;
    const actor = this.state.user?.name || this.state.user?.email || 'Member';
    const now = new Date().toISOString();
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: (state.workspaceDeals || []).map(d => {
        if (d.id !== dealId) return d;
        const prev = (d.opsHandover && typeof d.opsHandover === 'object') ? d.opsHandover : {};
        return {
          ...d,
          opsHandover: {
            ...prev,
            lead: patch.lead !== undefined ? String(patch.lead || '').trim() : (prev.lead || ''),
            kickoffDate: patch.kickoffDate !== undefined ? String(patch.kickoffDate || '').trim() : (prev.kickoffDate || ''),
            checks: patch.checks ? { ...(prev.checks || {}), ...patch.checks } : (prev.checks || {}),
            updatedAt: now,
            updatedBy: actor,
          },
        };
      }),
    }));
    if (ok && patch.flash) this.flash(patch.flash);
    return ok;
  }
  async toggleOpsHandoverCheck(dealId, key) {
    if (!dealId || !key) return false;
    const dealObj = (this.state.workspaceDeals || []).find(d => d.id === dealId);
    const cur = !!(dealObj?.opsHandover?.checks && dealObj.opsHandover.checks[key]);
    return this.updateOpsHandover(dealId, { checks: { [key]: !cur } });
  }
  async authorizeReleaseOverride(dealId, reason) {
    const role = this.myRole();
    if (!['owner', 'manager'].includes(role)) {
      return 'Only a manager or the owner can authorize a release override.';
    }
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 8 || cleanReason.length > 500) {
      return 'Provide a clear override reason (at least 8 characters).';
    }
    const s = this.state;
    const dealObj = (s.workspaceDeals || []).find(d => d.id === dealId);
    if (!dealObj || dealObj.sample) return 'Choose a live deal first.';
    if (dealObj.opsHandover?.acceptedBy) return 'An accepted handoff cannot be edited.';
    const actor = s.user?.name || s.user?.email || 'Manager';
    const byId = s.user?.id || '';
    const now = new Date().toISOString();
    const override = { by: actor, byId, role, at: now, reason: cleanReason };
    const nextDeals = (s.workspaceDeals || []).map(d =>
      d.id === dealId
        ? { ...d, opsHandover: { ...(d.opsHandover || {}), override } }
        : d
    );
    const auditEntry = {
      id: crypto.randomUUID(),
      dealId,
      field: 'release override',
      decision: 'accepted',
      kind: 'release.override',
      value: 'Payment gate overridden',
      proposedValue: 'Payment gate overridden',
      quote: cleanReason,
      actor,
      when: now,
    };
    const nextHistory = [auditEntry, ...(s.reviewHistory || [])];
    const issue = KlozRules.releaseProblem(
      s,
      { ...s, workspaceDeals: nextDeals, reviewHistory: nextHistory },
      role,
      byId
    );
    if (issue) return issue;
    const ok = await this.applyWorkspace(() => ({
      workspaceDeals: nextDeals,
      reviewHistory: nextHistory,
    }));
    if (ok) {
      this.flash('Release override authorized and logged in audit history');
      return '';
    }
    return this.state.saveError || 'Could not save release override. Retry.';
  }
  async createFollowOnDeal(dealId, cycleType = 'renewal') {
    const s = this.state;
    const source = (s.workspaceDeals || []).find(d => d.id === dealId && !d.sample);
    if (!source) return false;
    const validCycle = ['renewal', 'repeat_order', 'expansion'].includes(cycleType) ? cycleType : 'renewal';
    const labelMap = { renewal: 'Renewal', repeat_order: 'Repeat order', expansion: 'Expansion' };
    const cycleLabel = labelMap[validCycle];
    const confirmed = await this.askConfirm({
      title: 'Create ' + cycleLabel.toLowerCase() + ' for ' + source.company + '?',
      message: 'This opens a linked active deal carrying the company, owner, currency, and release policy while starting a fresh approval and payment cycle.',
      confirmLabel: 'Create ' + cycleLabel,
      cancelLabel: 'Cancel',
      tone: 'positive',
      icon: 'hgi-refresh',
    });
    if (!confirmed) return false;
    const actor = s.user?.name || s.user?.email || 'Member';
    const now = new Date().toISOString();
    const newId = 'deal-' + crypto.randomUUID().slice(0, 8);
    const baseCompany = String(source.company || 'Account').replace(/\s*·\s*(Renewal|Repeat order|Expansion)$/i, '');
    const nextDeal = {
      id: newId,
      company: baseCompany + ' · ' + cycleLabel,
      hq: source.hq || '',
      stage: 'Discovery',
      value: Number(source.value) || 0,
      currency: source.currency || 'NGN',
      product: source.product || '',
      owner: source.owner || actor,
      contactName: source.contactName || '',
      contact: source.contact || '',
      contacts: Array.isArray(source.contacts) ? source.contacts.map(c => ({ ...c })) : [],
      ...(source.releasePolicy ? { releasePolicy: source.releasePolicy } : {}),
      ...(source.creditTerms ? { creditTerms: source.creditTerms } : {}),
      parentDealId: source.id,
      cycleType: validCycle,
    };
    const auditEntry = {
      id: crypto.randomUUID(),
      dealId: newId,
      field: 'deal cycle',
      decision: 'completed',
      kind: 'deal_cycle',
      value: cycleLabel + ' linked to ' + source.company,
      proposedValue: cycleLabel,
      quote: 'Created ' + cycleLabel.toLowerCase() + ' cycle from Closed Won deal ' + source.company,
      actor,
      when: now,
    };
    const ok = await this.applyWorkspace(state => ({
      workspaceDeals: [nextDeal, ...(state.workspaceDeals || [])],
      reviewHistory: [auditEntry, ...(state.reviewHistory || [])],
    }));
    if (ok) {
      this.setState({ screen: 'deal', dealId: newId, dealTab: 'overview' });
      this.flash(cycleLabel + ' created and linked to ' + source.company);
    }
    return ok;
  }
