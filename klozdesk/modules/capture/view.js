//@ Capture and source-linked review bindings
      isCapture:s.screen === 'capture', captureText:s.captureText, captureConsent:s.captureConsent, captureError:s.captureError,
      captureDeal:s.captureDeal, captureDeals:[{id:'',name:'Choose a deal'},...allDeals.map(d=>({id:d.id,name:d.company+(d.sample?' · Sample':'')}))],captureContext:allDeals.find(d=>d.id===s.captureDeal)?.product||'',
      captures:s.captures.map(c => ({...c,company:allDeals.find(d => d.id === c.dealId)?.company || 'Unavailable deal',status:s.proposals.filter(p => p.sourceId === c.id && p.status === 'pending').length + ' fields awaiting review',review:() => this.go('queue',{reviewSource:c.id})})),hasCaptures:s.captures.length > 0,
      onCaptureDeal:e => this.setState({captureDeal:e.target.value,captureError:''}),
      onCaptureText:e => this.setState({captureText:e.target.value,captureError:''}),
      onCaptureConsent:e => this.setState({captureConsent:e.target.checked,captureError:''}),
      manualFieldsOpen:!isMobile || !!s.manualFields || Object.values(s.captureValues||{}).some(Boolean),
      showManualToggle:isMobile && !Object.values(s.captureValues||{}).some(Boolean),
      manualToggleLabel:s.manualFields?'Hide fields':'Add fields',
      toggleManual:()=>this.setState({manualFields:!s.manualFields}),
      captureBlocked:s.workspaceBusy || !!s.saveError || s.suggestBusy || s.voiceBusy || s.voiceRecording || !s.online,
      focusedReview:!!focusDeal,
      reviewHeading:focusDeal?focusDeal.company+' · This debrief':'Review',
      reviewCount:reviewItems.length+' fields awaiting a decision',
      focusDone:!!focusDeal && !reviewItems.length && !s.workspaceBusy && !s.saveError,
      globalEmpty:!focusDeal && !reviewItems.length && !paymentQueueVisible && !s.workspaceBusy && !s.saveError,
      focusSummary:focusDeal && (s.proposals.some(p=>p.sourceId===focusSource.id && p.status==='unknown')?'Review paused · unresolved fields remain':s.proposals.some(p=>p.sourceId===focusSource.id && p.status==='accepted')?'Approved changes saved':'Debrief saved · no changes approved'),
      focusNext:focusAction?.nextAction && !focusAction.actionDone?[focusAction.nextAction,focusAction.actionOwner,focusAction.actionDue].filter(Boolean).join(' · '):'',
      finishFocus:()=>this.completeAction(focusDeal.id),
      focusFollow:!!focusDeal && !!Workflow.approvedFacts(s,focusDeal.id).length,
      followFocus:()=>this.go('deal',{dealId:focusDeal.id,dealTab:'outbound',emailOpen:true,emailError:'',emailBaseline:JSON.stringify(Workflow.approvedFacts(s,focusDeal.id))}),
      captureFocus:()=>this.go('capture',{captureDeal:focusDeal.id}),
      openFocus:()=>this.go('deal',{dealId:focusDeal.id,dealTab:'overview'}),
      allReviews:()=>this.go('queue'),
      duplicateReview:s.captures.some(c=>c.id===s.existingSource && c.dealId===s.captureDeal && c.text.trim()===s.captureText.trim()),
      reviewExisting:()=>this.go('queue',{reviewSource:s.existingSource}),
      saveCapture:() => this.captureDebrief(),
      captureFields:(() => {
        const capDeal = allDeals.find(d => d.id === s.captureDeal) || allDeals[0];
        const rawCur = String((capDeal && capDeal.currency) || 'NGN').trim().toUpperCase();
        const dc = typeof KdPillars !== 'undefined' && KdPillars.normalizeCurrency ? KdPillars.normalizeCurrency(rawCur) : (['NGN','USD','GBP','EUR'].includes(rawCur) ? rawCur : 'NGN');
        return [...[{field:'requirement',label:'Requirement',type:'text',placeholder:'e.g. Backup power for a 3-floor office'},{field:'next action',label:'Next action',type:'text',placeholder:'e.g. Send revised proposal'},{field:'amount',label:'Amount (' + dc + ')',type:'text',placeholder:dc === 'NGN' ? 'e.g. 12,500,000' : 'e.g. 25,000'},{field:'decision date',label:'Decision date',type:'date',placeholder:''},{field:'next action owner',label:'Next action owner',type:'text',placeholder:'Who owns the next step?'},{field:'next action due',label:'Next action due',type:'date',placeholder:''}],...Workflow.defs(s).filter(d => !d.archived).map(d => ({field:d.key,label:d.label + (d.type === 'currency' ? ' (' + dc + ')' : ''),type:d.type === 'date' ? 'date' : 'text',placeholder:d.type === 'number' ? 'Enter a number' : d.type === 'currency' ? (dc === 'NGN' ? 'e.g. 500,000' : 'e.g. 5,000') : d.type === 'date' ? '' : 'Add '+d.label.toLowerCase()}))].map(f => { const ai = s.captureSuggestions[f.field]; const v = s.captureValues[f.field] || ''; return {...f,value:v,aiNote:ai && ai.value === v ? 'AI suggestion · '+Math.round(ai.confidence*100)+'% · "'+(ai.quote.length > 80 ? ai.quote.slice(0,80)+'…' : ai.quote)+'"' : '',set:e => this.setState({captureValues:{...this.state.captureValues,[f.field]:e.target.value},captureError:''})}; });
      })(),
      suggestFields:() => this.suggestFields(),suggestLabel:s.suggestBusy ? 'Reading…' : 'Suggest fields with AI',suggestBusy:s.suggestBusy || !s.captureText.trim(),captureAgentAnimation:s.suggestBusy || s.voiceBusy ? 'reading' : 'idle',
      hasCaptureBusy:!!s.voiceBusy || !!s.suggestBusy,
      captureBusyNotice:s.voiceBusy ? 'Transcribing your voice debrief into editable text…' : s.suggestBusy ? 'Reading your debrief and matching source-linked quotes…' : '',
      recordingActive:!!s.voiceRecording,voiceRecording:s.voiceRecording ? 'true' : 'false',voiceBusy:!!s.voiceBusy,
      voiceWarning:s.voiceRecording && (s.voiceDuration || 0) >= 630 ? 'Approaching 11:45 recording limit — Klozdesk will auto-stop and save your audio.' : '',
      canRetryVoice:!!this._lastVoiceBlob && !s.voiceBusy && !s.voiceRecording,
      retryVoiceTranscription:() => this.retryVoiceTranscription(),
      voiceRecordLabel:s.voiceBusy ? 'Transcribing…' : s.voiceRecording ? 'Stop recording ('+Math.floor(s.voiceDuration/60)+':'+String(s.voiceDuration%60).padStart(2,'0')+')' : 'Record voice note',
      voiceRecordDisabled:s.voiceBusy || s.workspaceBusy || !!s.saveError,
      voiceUploadDisabled:s.voiceBusy || s.voiceRecording || s.workspaceBusy || !!s.saveError,
      toggleVoiceRecording:() => this.toggleVoiceRecording(),
      triggerVoiceUpload:() => document.getElementById('capture-voice-file')?.click(),
      onVoiceFile:e => this.uploadVoiceNote(e),
      ingestEvents:s.ingestEvents.map(ev => ({...ev,channelLabel:{whatsapp:'WhatsApp',voice:'Voice note',email:'Forwarded email',mobile:'Mobile',other:'Other'}[ev.channel] || ev.channel,when:new Date(ev.received_at).toLocaleString(),preview:ev.body.length > 280 ? ev.body.slice(0,280) + '…' : ev.body,hasMedia:!!ev.media_url,active:s.captureEventId === ev.id,use:() => this.useIngestEvent(ev),dismiss:() => this.markIngestEvent(ev.id,'dismissed')})),
      hasIngestEvents:s.ingestEvents.length > 0,ingestCount:String(s.ingestEvents.length),captureFromEvent:!!s.captureEventId,
      isIosCapture:typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)),
      canJumpToDealPayment:(() => {
        const target = allDeals.find(d => d.id === s.captureDeal) || allDeals[0];
        return !!(target && !target.sample);
      })(),
      openCaptureDealPayments:() => {
        const target = allDeals.find(d => d.id === s.captureDeal) || allDeals[0];
        if (!target || target.sample) return;
        this.go('deal', { dealId: target.id });
      },
      shareTargetNotice:s.shareTargetNotice || '',clearShareTargetNotice:() => this.setState({shareTargetNotice:''}),
      refreshIngest:() => this.loadIngest(),goIntake:() => this.go('settings',{settingsTab:'sources'}),
      isEvidenceReview:s.screen === 'queue',reviewError:s.reviewError,hasProposals:reviewItems.length > 0,
      evidenceProposals:reviewItems.map(item => {
        const dealObj = allDeals.find(d => d.id === item.dealId);
        const dc = Workflow.dealCurrency ? Workflow.dealCurrency(s, item.dealId) : ((dealObj && dealObj.currency) || 'NGN');
        const isCur = Workflow.typeOf(s, item.field) === 'currency';
        const rawPrev = Workflow.current(s, item.dealId, item.field);
        const prevLabel = rawPrev ? (isCur ? DealExperience.formatFact(rawPrev, 'currency', dc) : rawPrev) : 'Unknown';
        const editedLabel = item.edited ? (isCur ? DealExperience.formatFact(item.edited, 'currency', dc) : item.edited) : 'Needs input';
        const rule = KlozRules.approvers({field:item.field,decision:'accepted',value:item.edited,kind:item.kind,currency:dc},{policy:KlozRules.policyOf(s),fieldDefs:s.fieldDefs});
        const role = this.myRole();
        const myId = s.user?.id || '';
        const myNames = [s.user?.name, s.user?.email].filter(Boolean).map(v => String(v).trim().toLowerCase());
        const dealOwnerName = String(dealObj?.owner || '').trim();
        const otherRepNames = (s.team?.members || []).filter(m => m && this.isRepRole(m.role) && m.user_id !== myId).flatMap(m => [m.name, m.email]).filter(Boolean).map(v => String(v).trim().toLowerCase());
        const teammateOwned = this.isRepRole(role) && !!dealObj && !dealObj.sample && (
          (!!dealObj.ownerId && !!myId && dealObj.ownerId !== myId) ||
          (!dealObj.ownerId && !!dealOwnerName && !myNames.includes(dealOwnerName.toLowerCase()) && otherRepNames.includes(dealOwnerName.toLowerCase()))
        );
        const financeOutOfScope = role === 'finance' && !isCur && item.field !== 'amount' && item.kind !== 'payment_verification' && item.field !== 'payment verification';
        const allowed = !!role && rule.roles.includes(role) && !teammateOwned && !financeOutOfScope;
        const risk = KlozRules.riskOf({field:item.field,decision:'accepted',value:item.edited,kind:item.kind,currency:dc},{policy:KlozRules.policyOf(s),fieldDefs:s.fieldDefs},Workflow.current(s,item.dealId,item.field) !== item.previous);
        const isFinanceGate = rule.roles.includes('finance') && !rule.roles.includes('manager');
        const isOwnerOnlyGate = rule.roles.length === 1 && rule.roles[0] === 'owner';
        const approvalTitle = teammateOwned ? ('Owned by ' + (dealOwnerName || 'a teammate')) : financeOutOfScope ? 'Sales team scope' : isFinanceGate ? 'Finance verification required' : isOwnerOnlyGate ? 'Owner approval required' : 'Manager approval required';
        const requestApprovalLabel = isFinanceGate ? 'Request Finance verification' : isOwnerOnlyGate ? 'Request owner approval' : 'Request manager approval';
        const approvalStatusTitle = isFinanceGate ? 'Awaiting Finance verification' : isOwnerOnlyGate ? 'Awaiting owner approval' : 'Awaiting manager approval';
        const req = item.approvalRequest && typeof item.approvalRequest === 'object' ? item.approvalRequest : null;
        let reqWhen = '';
        if (req && req.requestedAt) {
          try { reqWhen = new Date(req.requestedAt).toLocaleString('en-NG', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { reqWhen = String(req.requestedAt).slice(0, 16); }
        }
        return {
        ...item,...(item.field==='next action'&&allowed?this.taskLink(s,item):{}),handoverFlag:!!item.handoverFlag,previousLabel:prevLabel,editedLabel,isCur,
        company:dealObj?.company || 'Unavailable deal',
        sample:!!dealObj?.sample,
        conflict:Workflow.current(s,item.dealId,item.field) !== item.previous,
        acceptLabel:Workflow.trio.includes(item.field)?"Approve task, owner and date":"Accept value",taskSummary:Workflow.trio.includes(item.field)?'Reviewed together · '+reviewItems.filter(x=>x.sourceId===item.sourceId&&x.dealId===item.dealId&&Workflow.trio.includes(x.field)).map(x=>x.field+' — '+(x.edited||'required')).join(' · '):'',
        sourceLabel:item.origin==='transcript'?'Transcript suggestion · check against the source':item.kind === 'dispute' ? 'Reason for dispute' : item.origin === 'ai' ? 'AI-suggested · quoted from the source' : item.line ? 'Line '+item.line : 'Manual debrief',
        needsInput:!item.line && item.kind !== 'dispute' && item.origin !== 'ai',isDispute:item.kind === 'dispute',
        whyLines:Workflow.explain(s,item).concat(rule.reason).map(text => ({text})),
        approverLabel:rule.roles.length >= 4 ? 'Any member can approve' : 'Approver: ' + rule.roles.filter(r => r !== 'owner').concat('owner').join(' or '),
        ruleReason:teammateOwned ? 'Only the deal owner, a manager, or the workspace owner can review proposals on another teammate\'s deal.' : financeOutOfScope ? 'Finance can only review money fields and payment verification.' : (allowed ? '' : rule.reason),
        approvalTitle,
        requestApprovalLabel,
        approvalStatusTitle,
        approvalRequested:!!req,
        canRequestApproval:!teammateOwned && !financeOutOfScope && !allowed && !req,
        approvalAssignedTo:req?.assignedTo || (isFinanceGate ? 'Finance or workspace owner' : 'Manager or workspace owner'),
        approvalRequestedBy:req?.requestedBy || '',
        approvalRequestedWhen:reqWhen,
        blockedNote:teammateOwned ? 'Only ' + (dealOwnerName || 'the deal owner') + ', a manager, or the workspace owner can review or reject proposals on this deal.' : financeOutOfScope ? 'Finance reviews money fields and payment verification only. Sales team members handle this field.' : (allowed ? '' : rule.reason + ' Only ' + rule.roles.filter(r => r !== 'owner').concat('owner').join(' or ') + ' can approve this.'),
        needsSignoff:!rule.roles.some(r => this.isRepRole(r)),cannotAccept:!allowed,acceptBlocked:!allowed || s.workspaceBusy || !!s.saveError,
        actionBlocked:teammateOwned || financeOutOfScope || s.workspaceBusy || !!s.saveError,
        fields:Workflow.fieldsOf(s).map(field => ({field})),
        changeField:e => this.setState({proposals:this.state.proposals.map(p => p.id === item.id ? {...p,field:e.target.value,previous:Workflow.current(this.state,p.dealId,e.target.value)} : p)}),
        edit:e => this.setState({proposals:this.state.proposals.map(p => p.id === item.id ? {...p,edited:e.target.value} : p),reviewError:''}),
        rebase:() => this.setState({proposals:this.state.proposals.map(p => p.id === item.id ? {...p,previous:Workflow.current(this.state,p.dealId,p.field)} : p),reviewError:''}),
        risk,riskIcon:{high:'hgi-alert-diamond',medium:'hgi-alert-02',low:'hgi-checkmark-circle-02'}[risk],riskLabel:{high:'High risk',medium:'Medium risk',low:'Low risk'}[risk],riskNote:{high:'Approving changes a high-stakes fact. A manager or the owner must sign off.',medium:'Check the money value or the latest approved value before accepting.',low:'Routine update. Any reviewer named above can accept it.'}[risk],
        confidenceLabel:item.kind === 'dispute' ? 'Challenged by a teammate' : item.origin === 'ai' ? (typeof item.confidence === 'number' ? 'AI · '+Math.round(item.confidence*100)+'% confident' : 'AI suggestion') : 'Written by a person',
        lineLabel:item.kind === 'dispute' ? 'Dispute note' : item.line ? 'Source line '+item.line : 'Whole debrief',open:s.drawerId === item.id,explain:() => this.setState({drawerId:item.id}),
        requestApproval:() => this.requestProposalApproval(item.id),
        accept:() => this.reviewProposal(item.id,'accepted'),reject:() => this.reviewProposal(item.id,'rejected'),unknown:() => this.reviewProposal(item.id,'unknown'),openDeal:() => this.go('deal',{dealId:item.dealId})
      }; }).filter(p => {
        const qTab = s.reviewQueueTab || 'all';
        if (qTab === 'high') return p.risk === 'high' || p.needsSignoff;
        if (qTab === 'money') return p.isCur || String(p.field || '').toLowerCase() === 'amount';
        return true;
      }),
      closeDrawer:() => this.setState({drawerId:''}),disputeId:s.disputeId,disputeReason:s.disputeReason,onDisputeReason:e => this.setState({disputeReason:e.target.value,reviewError:''}),sendDispute:() => this.sendDispute(),cancelDispute:() => this.setState({disputeId:'',disputeReason:''}),
      evidenceHistory:s.reviewHistory.filter(e=>!focusDeal || (e.dealId===focusDeal.id && e.sourceId===focusSource.id)).map(item => {
        const canDispute = item.decision === 'accepted' && Workflow.current(s,item.dealId,item.field) === item.value && !s.proposals.some(p => p.disputes === item.id && p.status === 'pending');
        const dealObj = allDeals.find(d => d.id === item.dealId);
        const dc = Workflow.dealCurrency ? Workflow.dealCurrency(s, item.dealId) : ((dealObj && dealObj.currency) || 'NGN');
        const isCur = Workflow.typeOf(s, item.field) === 'currency';
        const val = item.value && isCur ? DealExperience.formatFact(item.value, 'currency', dc) : item.value;
        const propVal = item.proposedValue && isCur ? DealExperience.formatFact(item.proposedValue, 'currency', dc) : item.proposedValue;
        return {...item,actor:formatAttribution(item.actor || 'A member') || 'A member',value:val,proposedValue:propVal,decisionLabel:item.kind === 'dispute' ? (item.decision === 'accepted' ? 'undone after dispute' : 'dispute '+item.decision) : item.decision,
          canDispute,
          disputing:s.disputeId === item.id,startDispute:() => this.setState({disputeId:item.id,disputeReason:'',reviewError:''}),company:dealObj?.company || 'Unavailable deal',unresolved:s.proposals.some(p => p.id === item.id && p.status === 'unknown'),reopen:() => this.reopenProposal(item.id),openDeal:() => this.go('deal',{dealId:item.dealId})};
      }),
      goCapture:() => this.go('capture'),
      // M3: Review Master-Detail + Weekly Summary + Escalation & Who-can-approve tiers
      ...(() => {
        const qTab = s.reviewQueueTab || 'all';
        const allPendingViews = reviewItems.map(item => {
          const dealObj = allDeals.find(d => d.id === item.dealId);
          const dc = Workflow.dealCurrency ? Workflow.dealCurrency(s, item.dealId) : ((dealObj && dealObj.currency) || 'NGN');
          const isCur = Workflow.typeOf(s, item.field) === 'currency';
          const rawPrev = Workflow.current(s, item.dealId, item.field);
          const prevLabel = rawPrev ? (isCur ? DealExperience.formatFact(rawPrev, 'currency', dc) : rawPrev) : 'Unknown';
          const editedLabel = item.edited ? (isCur ? DealExperience.formatFact(item.edited, 'currency', dc) : item.edited) : 'Needs input';
          const rule = KlozRules.approvers({ field: item.field, decision: 'accepted', value: item.edited, kind: item.kind, currency: dc }, { policy: KlozRules.policyOf(s), fieldDefs: s.fieldDefs });
          const role = this.myRole();
          const allowed = !!role && rule.roles.includes(role);
          const risk = KlozRules.riskOf({ field: item.field, decision: 'accepted', value: item.edited, kind: item.kind, currency: dc }, { policy: KlozRules.policyOf(s), fieldDefs: s.fieldDefs }, Workflow.current(s, item.dealId, item.field) !== item.previous);
          return {
            ...item,
            handoverFlag: !!item.handoverFlag,
            company: dealObj?.company || 'Unavailable deal',
            previousLabel: prevLabel,
            editedLabel,
            isCur,
            risk,
            riskLabel: { high: 'High risk', medium: 'Medium risk', low: 'Low risk' }[risk],
            needsSignoff: !rule.roles.includes('rep'),
            cannotAccept: !allowed,
            acceptBlocked: !allowed || s.workspaceBusy || !!s.saveError,
            approverLabel: rule.roles.length === 4 ? 'Any member can approve' : rule.roles.filter(r => r !== 'owner').concat('owner').join(' or '),
            blockedNote: allowed ? '' : 'Requires ' + rule.roles.filter(r => r !== 'owner').concat('owner').join(' or ') + ' approval. ' + rule.reason,
            whyLines: Workflow.explain(s, item).concat(rule.reason).map(text => ({ text })),
            sourceLabel: item.kind === 'dispute' ? 'Reason for dispute' : item.origin === 'ai' ? 'AI-suggested · quoted from source' : item.line ? 'Line ' + item.line : 'Manual debrief',
            confidenceLabel: item.kind === 'dispute' ? 'Challenged by a teammate' : item.origin === 'ai' ? (typeof item.confidence === 'number' ? Math.round(item.confidence * 100) + '%' : 'AI') : '100% manual',
            isEscalated: !allowed || !rule.roles.includes('rep') || !!item.handoverFlag,
            edit: e => this.setState({ proposals: this.state.proposals.map(p => p.id === item.id ? { ...p, edited: e.target.value } : p), reviewError: '' }),
            accept: () => this.reviewProposal(item.id, 'accepted'),
            reject: () => this.reviewProposal(item.id, 'rejected'),
            unknown: () => this.reviewProposal(item.id, 'unknown'),
            openDeal: () => this.go('deal', { dealId: item.dealId }),
            select: () => this.setState({ reviewSelectedId: item.id }),
          };
        });
        const filteredPending = allPendingViews.filter(p => {
          if (qTab === 'high') return p.risk === 'high' || p.needsSignoff;
          if (qTab === 'money') return p.isCur || String(p.field || '').toLowerCase() === 'amount';
          return true;
        });
        const activeProposal = filteredPending.find(p => p.id === s.reviewSelectedId) || filteredPending[0] || null;
        const acceptedCount = (s.reviewHistory || []).filter(h => h.decision === 'accepted').length;
        const rejectedCount = (s.reviewHistory || []).filter(h => h.decision === 'rejected').length;
        const totalDecided = acceptedCount + rejectedCount;
        const approvalRate = totalDecided > 0 ? Math.round((acceptedCount / totalDecided) * 100) + '%' : '—';
        const signoffAmtLabel = this.money(KlozRules.policyOf(s).signoffAmount);
        const routinePending = qTab==='resolved'?[]:filteredPending.filter(p => !Workflow.trio.includes(p.field) && !p.needsSignoff && !p.cannotAccept && !p.isCur && String(p.field || '').toLowerCase() !== 'stage' && String(p.field || '').toLowerCase() !== 'amount' && p.kind !== 'dispute' && p.risk === 'low' && String(p.edited || '').trim());
        return {
          routinePendingCount: String(routinePending.length),
          hasRoutinePending: routinePending.length > 0,
          approveAllRoutine: async () => {
            if (!routinePending.length) return;
            await this.reviewProposalsBatch(routinePending.map(p => p.id), 'accepted');
          },
          reviewQueueTabs: [
            ['all', 'All · ' + allPendingViews.length],
            ['high', 'High risk · ' + allPendingViews.filter(p => p.risk === 'high' || p.needsSignoff).length],
            ['money', 'Money · ' + allPendingViews.filter(p => p.isCur || String(p.field || '').toLowerCase() === 'amount').length],
            ...(!focusDeal ? [['resolved', 'Resolved · ' + (s.reviewHistory || []).length]] : [])
          ].map(([k, label]) => ({ key: k, label, on: qTab === k, pick: () => this.setState({ reviewQueueTab: k }) })),
          reviewShowResolvedOnly: qTab === 'resolved',
          hasHiddenByFilter: allPendingViews.length > 0 && filteredPending.length === 0 && qTab !== 'resolved',
          resetReviewFilter: () => this.setState({ reviewQueueTab: 'all' }),
          reviewQueueItems: filteredPending.map(p => ({ ...p, active: activeProposal && p.id === activeProposal.id })),
          hasReviewQueueItems: filteredPending.length > 0,
          hasActiveProposal: !!activeProposal,
          activeProposal: activeProposal || {},
          reviewSummaryRate: approvalRate,
          hasReviewDecisions: totalDecided > 0,
          reviewSummaryAccepted: String(acceptedCount),
          reviewSummaryRejected: String(rejectedCount),
          reviewSummaryPending: String(allPendingViews.length),
          reviewSummaryWaitingLabel: allPendingViews.length + ' waiting',
          reviewProgressTicks: Array.from({ length: 20 }, (_, i) => {
            const total = Math.max(1, acceptedCount + rejectedCount + allPendingViews.length);
            const accCut = Math.round((acceptedCount / total) * 20);
            const rejCut = accCut + Math.round((rejectedCount / total) * 20);
            const tone = acceptedCount + rejectedCount + allPendingViews.length === 0
              ? 'empty'
              : i < accCut ? 'ok' : i < rejCut ? 'danger' : 'pending';
            return { tone };
          }),
          reviewWhoCanApprove: [
            { role: 'Rep', scope: 'Routine fields & amounts below ' + signoffAmtLabel, highlight: activeProposal ? !activeProposal.needsSignoff : false },
            { role: 'Finance', scope: 'Payment verification & amounts below ' + signoffAmtLabel, highlight: false },
            { role: 'Manager / Owner', scope: 'Amounts ≥ ' + signoffAmtLabel + ', Committed stage & disputes', highlight: activeProposal ? !!activeProposal.needsSignoff : false }
          ],
        };
      })(),
      // M4: Knowledge screen (/knowledge) + In-context Bulk Upload & Playbook Drawer
      isKnowledge: s.screen === 'knowledge',
      ...(() => {
        const kTab = s.knowledgeTab || 'all';
        const kq = (s.knowledgeQuery || '').trim().toLowerCase();
        const docsRaw = Array.isArray(s.knowledgeDocs) ? s.knowledgeDocs : [];
        const fmtSize = bytes => {
          const n = Number(bytes) || 0;
          if (n < 1024) return n + ' B';
          if (n < 1024 * 1024) return Math.round(n / 102.4) / 10 + ' KB';
          return Math.round(n / (1024 * 102.4)) / 10 + ' MB';
        };
        const extOf = name => {
          const m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
          return m ? m[1] : 'txt';
        };
        const iconForExt = ext => (
          ext === 'pdf' ? 'hgi-pdf-01'
          : (ext === 'xlsx' || ext === 'xls' || ext === 'csv') ? 'hgi-xls-01'
          : (ext === 'md' || ext === 'markdown') ? 'hgi-file-02'
          : 'hgi-document-validation'
        );
        const docRows = docsRaw.map(doc => {
          const ext = extOf(doc.fileName || doc.title);
          return {
            id: doc.id,
            kind: 'documents',
            kindLabel: doc.extLabel || ext.toUpperCase(),
            icon: iconForExt(ext),
            title: doc.title || doc.fileName || 'Untitled document',
            detail: doc.preview || (doc.content ? String(doc.content).slice(0, 120) : (doc.sizeLabel || 'Uploaded document')),
            content: doc.content || doc.preview || '',
            sizeLabel: doc.sizeLabel || (doc.size ? fmtSize(doc.size) : ''),
            status: 'Indexed',
            statusTone: 'ok',
            updated: doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'Today',
            canDelete: true,
            isPlaybookKey: '',
            open: () => this.setState({ knowledgeSelectedId: doc.id, knowledgeEditDraft: doc.content || '' }),
            remove: () => {
              this.setState({
                knowledgeDocs: (this.state.knowledgeDocs || []).filter(d => d.id !== doc.id),
                knowledgeSelectedId: this.state.knowledgeSelectedId === doc.id ? '' : this.state.knowledgeSelectedId,
              });
              this.flash('Removed from Knowledge');
            }
          };
        });
        const playbookFields = [
          ['positioning', 'Positioning & ICP', s.playbook?.positioning],
          ['pricingRules', 'Pricing & terms guardrails', s.playbook?.pricingRules],
          ['objections', 'Common objections', s.playbook?.objections],
          ['tone', 'Brand tone', s.playbook?.tone],
        ];
        const playbookSections = playbookFields.filter(([, , val]) => val && String(val).trim()).map(([pbKey, title, val]) => ({
          id: 'pb-' + pbKey,
          kind: 'playbook',
          kindLabel: 'Playbook',
          icon: 'hgi-book-open-01',
          title,
          detail: String(val).slice(0, 120) + (String(val).length > 120 ? '…' : ''),
          content: String(val),
          sizeLabel: 'Workspace rule',
          status: 'Active',
          statusTone: 'ok',
          updated: 'Playbook',
          canDelete: false,
          isPlaybookKey: pbKey,
          open: () => this.setState({ knowledgeSelectedId: 'pb-' + pbKey, knowledgeEditDraft: String(val) })
        }));
        const captureRows = (s.captures || []).map(c => {
          const dealObj = allDeals.find(d => d.id === c.dealId);
          const cited = (s.reviewHistory || []).filter(h => h.sourceId === c.id && h.decision === 'accepted').length;
          return {
            id: 'cap-' + c.id,
            kind: 'debriefs',
            kindLabel: 'Debrief',
            icon: 'hgi-note-01',
            title: (dealObj?.company || 'Deal') + ' · Debrief',
            detail: String(c.text || '').slice(0, 120) + (String(c.text || '').length > 120 ? '…' : ''),
            content: String(c.text || ''),
            sizeLabel: 'Deal evidence',
            status: cited > 0 ? cited + ' cited' : 'Captured',
            statusTone: cited > 0 ? 'ok' : 'idle',
            updated: c.when ? new Date(c.when).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'Recent',
            canDelete: false,
            isPlaybookKey: '',
            open: () => this.setState({ knowledgeSelectedId: 'cap-' + c.id, knowledgeEditDraft: String(c.text || '') })
          };
        });
        const incomingRows = (s.ingestEvents || []).map(ev => ({
          id: 'ing-' + ev.id,
          kind: 'incoming',
          kindLabel: 'Intake',
          icon: 'hgi-plug-01',
          title: (ev.deal_hint || ev.deal || 'Incoming') + ' · ' + (ev.channel || 'intake'),
          detail: String(ev.body || '').slice(0, 120),
          content: String(ev.body || ''),
          sizeLabel: 'Inbound message',
          status: 'Waiting capture',
          statusTone: 'warn',
          updated: ev.received_at ? new Date(ev.received_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'New',
          canDelete: false,
          isPlaybookKey: '',
          open: () => this.setState({ knowledgeSelectedId: 'ing-' + ev.id, knowledgeEditDraft: String(ev.body || '') })
        }));
        const allSources = [...docRows, ...playbookSections, ...captureRows, ...incomingRows];
        const filteredSources = allSources.filter(row => {
          if (kTab !== 'all' && row.kind !== kTab) return false;
          if (kq && !(row.title + ' ' + row.detail + ' ' + row.kindLabel).toLowerCase().includes(kq)) return false;
          return true;
        });
        const totalCitations = (s.reviewHistory || []).filter(h => h.decision === 'accepted' && h.quote).length;
        const selectedSource = allSources.find(r => r.id === s.knowledgeSelectedId) || null;
        const modalTab = s.addSourceTab || 'upload';
        const queuedFiles = Array.isArray(s.addSourceFiles) ? s.addSourceFiles : [];
        const ingestFiles = fileList => {
          const files = Array.from(fileList || []);
          if (!files.length) return;
          const allowed = new Set(['pdf', 'md', 'markdown', 'xlsx', 'xls', 'csv', 'txt', 'docx']);
          const accepted = [];
          const rejected = [];
          for (const f of files) {
            const ext = extOf(f.name);
            if (!allowed.has(ext)) { rejected.push(f.name); continue; }
            accepted.push(f);
          }
          if (!accepted.length) {
            this.setState({ addSourceError: 'Supported formats: PDF, Markdown (.md), Excel (.xlsx, .xls), CSV, TXT, or DOCX.' });
            return;
          }
          Promise.all(accepted.map(f => new Promise(resolve => {
            const ext = extOf(f.name);
            const baseItem = {
              id: 'kdoc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
              fileName: f.name,
              title: f.name.replace(/\.[^.]+$/, ''),
              extLabel: ext === 'markdown' ? 'MD' : ext.toUpperCase(),
              size: f.size,
              sizeLabel: fmtSize(f.size),
              uploadedAt: new Date().toISOString(),
            };
            if (['md', 'markdown', 'csv', 'txt'].includes(ext)) {
              const reader = new FileReader();
              reader.onload = () => {
                const txt = String(reader.result || '').slice(0, 12000);
                resolve({ ...baseItem, content: txt, preview: txt.replace(/\s+/g, ' ').slice(0, 120) || (baseItem.extLabel + ' · ' + baseItem.sizeLabel) });
              };
              reader.onerror = () => resolve({ ...baseItem, content: '', preview: baseItem.extLabel + ' · ' + baseItem.sizeLabel });
              reader.readAsText(f);
            } else {
              resolve({ ...baseItem, content: '', preview: baseItem.extLabel + ' document · ' + baseItem.sizeLabel + ' · ready for agent citation' });
            }
          }))).then(parsed => {
            const existing = Array.isArray(this.state.addSourceFiles) ? this.state.addSourceFiles : [];
            this.setState({
              addSourceFiles: [...existing, ...parsed],
              addSourceError: rejected.length ? 'Skipped unsupported file(s): ' + rejected.join(', ') : '',
            });
          });
        };
        return {
          knowledgeTabs: [
            ['all', 'All · ' + allSources.length],
            ['documents', 'Documents · ' + docRows.length],
            ['debriefs', 'Debriefs · ' + captureRows.length],
            ['incoming', 'Incoming · ' + incomingRows.length],
            ['playbook', 'Playbook · ' + playbookSections.length]
          ].map(([k, label]) => ({ key: k, label, on: kTab === k, pick: () => this.setState({ knowledgeTab: k }) })),
          knowledgeQuery: s.knowledgeQuery || '',
          onKnowledgeQuery: e => this.setState({ knowledgeQuery: e.target.value }),
          knowledgeSources: filteredSources,
          hasKnowledgeSources: filteredSources.length > 0,
          knowledgeTotalCount: String(allSources.length),
          knowledgeDocsCount: String(docRows.length),
          knowledgeCitationsCount: String(totalCitations),
          knowledgePlaybookCount: String(playbookSections.length),
          // In-context Knowledge detail/editor side drawer
          hasKnowledgeSelected: !!selectedSource,
          knowledgeSelected: selectedSource || {},
          knowledgeSelectedEditable: !!(selectedSource && (selectedSource.isPlaybookKey || selectedSource.kind === 'documents')),
          knowledgeEditDraft: s.knowledgeEditDraft || '',
          onKnowledgeEditDraft: e => this.setState({ knowledgeEditDraft: e.target.value }),
          closeKnowledgeSelected: () => this.setState({ knowledgeSelectedId: '', knowledgeEditDraft: '' }),
          saveKnowledgeSelected: () => {
            if (!selectedSource) return;
            const val = (this.state.knowledgeEditDraft || '').trim();
            if (selectedSource.isPlaybookKey) {
              this.setState({
                playbook: { ...(this.state.playbook || {}), [selectedSource.isPlaybookKey]: val },
                knowledgeSelectedId: '',
              });
              this.flash('Playbook rule updated');
            } else if (selectedSource.kind === 'documents') {
              this.setState({
                knowledgeDocs: (this.state.knowledgeDocs || []).map(d => d.id === selectedSource.id ? { ...d, content: val, preview: val.replace(/\s+/g, ' ').slice(0, 120) || d.preview } : d),
                knowledgeSelectedId: '',
              });
              this.flash('Document updated');
            }
          },
          // In-context Add Source Modal (Upload Bulk Files OR Write Playbook/Note — NEVER exits Knowledge)
          addSourceOpen: !!s.addSourceOpen,
          addSourceTabs: [
            ['upload', 'Upload files'],
            ['note', 'Write note or playbook']
          ].map(([k, label]) => ({ key: k, label, on: modalTab === k, pick: () => this.setState({ addSourceTab: k, addSourceError: '' }) })),
          addSourceIsUpload: modalTab === 'upload',
          addSourceIsNote: modalTab === 'note',
          openAddSourceModal: () => this.setState({ addSourceOpen: true, addSourceTab: 'upload', addSourceFiles: [], addSourceTitle: '', addSourceCategory: 'playbook', addSourceContent: '', addSourceError: '' }),
          closeAddSourceModal: () => this.setState({ addSourceOpen: false, addSourceFiles: [], addSourceError: '' }),
          triggerKnowledgeFilePick: () => {
            const el = document.getElementById('kd-knowledge-files');
            if (el) { el.multiple = true; el.click(); }
          },
          onKnowledgeFilesPicked: e => {
            ingestFiles(e.target.files);
            e.target.value = '';
          },
          addSourceFiles: queuedFiles.map(f => ({
            ...f,
            remove: () => this.setState({ addSourceFiles: (this.state.addSourceFiles || []).filter(x => x.id !== f.id) })
          })),
          hasAddSourceFiles: queuedFiles.length > 0,
          addSourceTitle: s.addSourceTitle || '',
          onAddSourceTitle: e => this.setState({ addSourceTitle: e.target.value, addSourceError: '' }),
          addSourceCategory: s.addSourceCategory || 'playbook',
          onAddSourceCategory: e => this.setState({ addSourceCategory: e.target.value }),
          addSourceContent: s.addSourceContent || '',
          onAddSourceContent: e => this.setState({ addSourceContent: e.target.value, addSourceError: '' }),
          addSourceError: s.addSourceError || '',
          addSourceCtaLabel: modalTab === 'upload'
            ? (queuedFiles.length > 1 ? 'Upload ' + queuedFiles.length + ' files' : queuedFiles.length === 1 ? 'Upload 1 file' : 'Select files to upload')
            : 'Save to Knowledge',
          addSourceSubmitDisabled: modalTab === 'upload' ? queuedFiles.length === 0 : !(s.addSourceContent || '').trim(),
          confirmAddSource: () => {
            if (modalTab === 'upload') {
              if (!queuedFiles.length) {
                this.setState({ addSourceError: 'Choose one or more PDF, Markdown, Excel, CSV, or TXT files.' });
                return;
              }
              this.setState({
                knowledgeDocs: [...queuedFiles, ...(this.state.knowledgeDocs || [])],
                addSourceOpen: false,
                addSourceFiles: [],
                addSourceError: '',
                knowledgeTab: 'all',
              });
              this.flash(queuedFiles.length === 1 ? '1 document added to Knowledge' : queuedFiles.length + ' documents added to Knowledge');
              return;
            }
            const content = (this.state.addSourceContent || '').trim();
            if (!content) {
              this.setState({ addSourceError: 'Add content before saving.' });
              return;
            }
            const cat = this.state.addSourceCategory || 'playbook';
            if (['positioning', 'pricingRules', 'objections', 'tone'].includes(cat)) {
              this.setState({
                playbook: { ...(this.state.playbook || {}), [cat]: content },
                addSourceOpen: false,
                addSourceTitle: '',
                addSourceContent: '',
                addSourceError: '',
                knowledgeTab: 'playbook',
              });
              this.flash('Saved to Sales Playbook');
            } else {
              const title = (this.state.addSourceTitle || '').trim() || 'Workspace note';
              const doc = {
                id: 'kdoc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
                fileName: title + '.md',
                title,
                extLabel: 'NOTE',
                size: content.length,
                sizeLabel: fmtSize(content.length),
                content,
                preview: content.replace(/\s+/g, ' ').slice(0, 120),
                uploadedAt: new Date().toISOString(),
              };
              this.setState({
                knowledgeDocs: [doc, ...(this.state.knowledgeDocs || [])],
                addSourceOpen: false,
                addSourceTitle: '',
                addSourceContent: '',
                addSourceError: '',
                knowledgeTab: 'all',
              });
              this.flash('Note saved to Knowledge');
            }
          },
        };
      })(),
