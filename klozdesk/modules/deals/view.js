//@ Deals: approved record projection and source-linked activity
      isPipeline:s.screen === 'pipeline',pipeTabs:seg(['Kanban','List'],s.pipeView === 'list' ? 'List' : 'Kanban',v => this.setState({pipeView:v.toLowerCase()})),
      ...(() => {
        const ownerFilter = s.dealOwnerFilter || 'all';
        const isRep = this.isRepRole(myRole);
        const myId = s.user?.id || '';
        const myNames = [s.user?.name, s.user?.email].filter(Boolean).map(v => String(v).trim().toLowerCase());
        const isMyDeal = d => !d.sample && (
          (!!d.ownerId && !!myId && d.ownerId === myId) ||
          (!d.ownerId && !!d.owner && myNames.includes(String(d.owner).trim().toLowerCase()))
        );
        const myActiveDeals = dealPipeline.visible.filter(d => !d.closedStatus && isMyDeal(d));
        const hasMyDeals = myActiveDeals.length > 0;
        const scope = (isRep && !s.dealScopeChosen && hasMyDeals && (!s.dealScope || s.dealScope === 'all')) ? 'mine' : (s.dealScope || 'all');
        const isClosedScope = scope === 'closed';
        const isMineScope = scope === 'mine';
        const owners = [...new Set(deals.filter(d => !d.sample && d.owner).map(d => String(d.owner).trim()))];
        const matchOwner = d => (isMineScope ? isMyDeal(d) : true) && (ownerFilter === 'all' || String(d.owner || '').trim() === ownerFilter);
        const activeVisible = dealPipeline.visible.filter(d => !d.closedStatus && matchOwner(d));
        const closedAll = deals.filter(d => !d.sample && (d.closedStatus === 'won' || d.closedStatus === 'lost') && (ownerFilter === 'all' || String(d.owner || '').trim() === ownerFilter));
        const filteredColumns = columns.map(col => {
          const ds = col.deals.filter(d => !d.closedStatus && matchOwner(d));
          const liveColDeals = ds.filter(d => !d.sample);
          const colTotals = groupByCurrency(liveColDeals, d => Number(d.value) || 0);
          return { ...col, count: ds.length, value: colTotals.formatted, deals: ds };
        });
        return {
          isKanban: !isClosedScope && activeVisible.length > 0 && s.pipeView !== 'list',
          isList: !isClosedScope && activeVisible.length > 0 && s.pipeView === 'list',
          isClosedScope,
          isForecast: false,
          columns: filteredColumns,
          deals: isClosedScope ? closedAll : activeVisible,
          closedDeals: closedAll.map(d => ({
            ...d,
            isWon: d.closedStatus === 'won',
            outcomeLabel: d.closedStatus === 'won' ? 'Closed Won' : 'Closed Lost',
            outcomeTone: d.closedStatus === 'won' ? 'ok' : 'danger',
            closedDateLabel: d.closedAt ? new Date(d.closedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '',
            canReopen: typeof KdPillars !== 'undefined' && KdPillars.canCloseDeal ? KdPillars.canCloseDeal(myRole) : ['owner', 'manager'].includes(myRole),
            reopen: () => this.reopenDealOutcome(d.id),
          })),
          hasClosedDeals: closedAll.length > 0,
          dealOwnerFilter: ownerFilter,
          onDealOwnerFilter: e => this.setState({ dealOwnerFilter: e.target.value }),
          dealOwnerOptions: owners.map(name => ({ name })),
          firstLiveDeal: ['all','live','mine'].includes(scope) && ownerFilter==='all' && !(s.dealQuery || '').trim() && !s.dealStage && !deals.some(d=>!d.sample),
          hasVisibleDeals: isClosedScope ? closedAll.length > 0 : activeVisible.length > 0,
          dealScopes: [
            ...(isRep || hasMyDeals ? [{ key: 'mine', label: 'My deals · ' + myActiveDeals.length }] : []),
            { key: 'all', label: 'All deals' },
            { key: 'live', label: 'Live only' },
            { key: 'closed', label: 'Closed · ' + closedAll.length },
            { key: 'sample', label: 'Samples' }
          ].map(x => ({ ...x, on: scope === x.key, pick: () => this.setState({ dealScope: x.key, dealScopeChosen: true }) })),
        };
      })(),
      dealQuery:s.dealQuery,onDealQuery:e=>this.setState({dealQuery:e.target.value}),pipelineValue:dealPipeline.formattedValue || this.money(dealPipeline.value),pipelineActive:String(dealPipeline.active),pipelineLive:String(dealPipeline.liveCount),
      dealStageFilters:[{stage:"",label:"All stages"},...DealExperience.stages.map(stage=>({stage,label:stage}))].map(x=>({...x,on:(s.dealStage || "")===x.stage,pick:()=>this.setState({dealStage:x.stage})})),
      pipelineDistribution:dealPipeline.stages.map(x=>({...x,share:String(x.share),empty:x.count===0,label:x.stage+": "+x.count+" live deals",pick:()=>this.setState({dealStage:x.stage,dealScope:"live",dealScopeChosen:true})})),
      clearDealFilters:()=>this.setState({dealQuery:"",dealScope:"all",dealScopeChosen:true,dealStage:"",dealOwnerFilter:"all"}),
      ...(() => {
        const activeDeal = deals.find(d => d.id === s.dealId) || deals[0];
        const activeCurrency = (activeDeal && activeDeal.currency) || 'NGN';
        return {
          isDeal:s.screen === 'deal',deal:activeDeal,
          dealFacts:Workflow.fieldsOf(s).map(field => ({k:Workflow.defs(s).find(d => d.key === field)?.label || field,v:DealExperience.formatFact(Workflow.current(s,s.dealId,field),Workflow.typeOf(s,field),activeCurrency),missing:!Workflow.current(s,s.dealId,field)})),
          dealPending:livePending.filter(p => p.dealId === s.dealId).map(p => ({field:p.field,value:p.edited ? (Workflow.typeOf(s,p.field) === 'currency' ? DealExperience.formatFact(p.edited,'currency',activeCurrency) : p.edited) : 'Needs your input',review:() => this.go('queue')})),
          hasDealPending:livePending.some(p => p.dealId === s.dealId),
          dealEvidence:s.reviewHistory.filter(e => e.dealId === s.dealId).map(e => {
            const canDispute = e.decision === 'accepted' && Workflow.current(s,e.dealId,e.field) === e.value;
            const val = e.value && Workflow.typeOf(s,e.field) === 'currency' ? DealExperience.formatFact(e.value,'currency',activeCurrency) : e.value;
            const actorLabel = !activeDeal?.sample ? (formatAttribution(e.actor || 'A member') || 'A member') : (e.actor || 'A member');
            const isHandoverEvent = e.field === 'owner' && !!e.quote;
            return {...e,actor:actorLabel,value:val,hasSource:!!e.sourceText,isHandoverEvent,canDispute,dispute:() => this.go('queue',{disputeId:e.id,disputeReason:''})};
          }),
          hasDealEvidence:s.reviewHistory.some(e => e.dealId === s.dealId),
        };
      })(),
      ...(() => {
        if (s.screen !== 'deal') return { receiptModalConfig: { receipt: null, onClose: () => this.closeReceiptPreview() } };
        const r = Workflow.room(s,s.dealId), when = w => { const d = new Date(w); return Number.isFinite(d.getTime()) ? d.toLocaleString() : (w || ''); };
        const kindIcon = e => e.kind === 'dispute' ? 'hgi-arrow-turn-backward' : e.decision === 'accepted' ? 'hgi-checkmark-circle-02' : e.decision === 'completed' ? 'hgi-task-done-01' : e.decision === 'rejected' ? 'hgi-cancel-circle' : 'hgi-message-question';
        const draft = this.emailDraft();
        const factsKey=JSON.stringify(draft.facts);
        const emailChanged=!!s.emailBaseline && s.emailBaseline!==factsKey;
        const currentStage=Workflow.current(s,s.dealId,'stage'),nextStage=DealExperience.nextStage(currentStage);
        const stageIndex=DealExperience.stages.indexOf(currentStage);
        const sent = (s.outbound || []).filter(o => o.dealId === s.dealId);
        const last = sent[0], diff = last ? Workflow.outboundDiff(s,last) : [];
        const activeDealObj = deals.find(d => d.id === s.dealId) || deals[0];
        const dealCurrency = (activeDealObj && activeDealObj.currency) || 'NGN';
        const todayIso = new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'});
        const battleCard = typeof KdPillars !== 'undefined' && activeDealObj ? KdPillars.buildCallBattleCard(s, activeDealObj, todayIso) : null;
        const formatActor = name => !activeDealObj?.sample ? (formatAttribution(name || 'A member') || 'A member') : (name || 'A member');
        const roomOwnerLabel = !activeDealObj?.sample ? (formatAttribution(activeDealObj?.owner || 'Unassigned') || 'Unassigned') : (activeDealObj?.owner || '');
        const curOwnerLow = String(activeDealObj?.owner || '').trim().toLowerCase();
        const ownerMatchSet = new Set([curOwnerLow].filter(Boolean));
        if (myRole === 'owner' && curOwnerLow && [s.user?.name, s.user?.email, 'workspace owner', 'owner'].filter(Boolean).some(a => a.toLowerCase() === curOwnerLow)) {
          [s.user?.name, s.user?.email, 'Workspace owner', 'Owner'].filter(Boolean).forEach(a => ownerMatchSet.add(a.toLowerCase()));
        }
        for (const m of (s.team?.members || [])) {
          if (m.email && curOwnerLow === m.email.toLowerCase()) {
            if (m.name) ownerMatchSet.add(m.name.toLowerCase());
          } else if (m.email && m.email.includes('@') && curOwnerLow === m.email.split('@')[0].toLowerCase()) {
            ownerMatchSet.add(m.email.toLowerCase());
          }
        }
        const roomReassignCandidates = allOwnerCandidates.filter(c => !ownerMatchSet.has(c.value.toLowerCase()));
        const canReassignDeal = ['owner', 'manager'].includes(myRole) && !!activeDealObj && !activeDealObj.sample;
        const handoverBrief = activeDealObj && activeDealObj.handover && typeof KdPillars !== 'undefined' ? KdPillars.buildHandoverBrief(s, activeDealObj) : null;
        const handoverAcknowledged = !!(handoverBrief && handoverBrief.handover && handoverBrief.handover.acknowledgedAt);
        const handoverAckLabel = handoverAcknowledged ? 'Acknowledged ' + when(handoverBrief.handover.acknowledgedAt) : '';
        const handoverSlaBreached = !handoverAcknowledged && !!(handoverBrief?.handover?.at) && ((Date.now() - Date.parse(handoverBrief.handover.at)) / 36e5 >= 48);
        const handoverSlaLabel = handoverAcknowledged ? handoverAckLabel : (handoverSlaBreached ? 'Handover SLA breached' : 'Acknowledge within 48h');
        const canReportPay = (typeof KdPillars !== 'undefined' ? KdPillars.canReportPayment(myRole) : ['rep','manager','owner'].includes(myRole)) && !!activeDealObj && !activeDealObj.sample;
        const canVerifyPay = (typeof KdPillars !== 'undefined' ? KdPillars.canVerifyPayment(myRole) : ['finance','owner'].includes(myRole)) && !!activeDealObj && !activeDealObj.sample;
        const payReported = activeDealObj?.paymentReported || '';
        const payVerified = activeDealObj?.paymentVerified || '';
        const milestonesList = Array.isArray(activeDealObj?.paymentMilestones) ? activeDealObj.paymentMilestones : [];
        const unverifiedMs = milestonesList.filter(m => m && m.status !== 'verified' && m.status !== 'scheduled');
        const verifiedMs = milestonesList.filter(m => m && m.status === 'verified');
        const scheduledMs = milestonesList.filter(m => m && m.status === 'scheduled');
        const hasUnverifiedPay = unverifiedMs.length > 0 || (!!payReported && !payVerified);
        const hasVerifiedPay = !hasUnverifiedPay && (verifiedMs.length > 0 || !!payVerified);
        const paymentState = hasVerifiedPay ? 'verified' : hasUnverifiedPay ? 'claimed' : 'none';
        const paymentStatusLabel = unverifiedMs.length > 1
          ? unverifiedMs.length + ' milestones awaiting Finance'
          : hasUnverifiedPay
            ? 'Awaiting Finance verification'
            : hasVerifiedPay
              ? 'Payment verified by Finance'
              : scheduledMs.length > 0
                ? scheduledMs.length + (scheduledMs.length === 1 ? ' milestone scheduled' : ' milestones scheduled')
                : 'No payment reported';
        return {
          roomOwnerLabel,
          isLiveDeal: !!activeDealObj && !activeDealObj.sample,
          canReassignDeal,
          hasRoomReassignCandidates: roomReassignCandidates.length > 0,
          roomReassignOpen: !!s.roomReassignOpen,
          roomReassignCandidates,
          roomReassignTo: s.roomReassignTo || (roomReassignCandidates[0] && roomReassignCandidates[0].value) || '',
          roomReassignReason: s.roomReassignReason || 'Team handover',
          roomReassignError: s.roomReassignError || '',
          toggleRoomReassign: () => this.setState({ roomReassignOpen: !s.roomReassignOpen, roomReassignTo: s.roomReassignTo || (roomReassignCandidates[0] && roomReassignCandidates[0].value) || '', roomReassignError: '' }),
          onRoomReassignTo: e => this.setState({ roomReassignTo: e.target.value, roomReassignError: '' }),
          onRoomReassignReason: e => this.setState({ roomReassignReason: e.target.value, roomReassignError: '' }),
          submitRoomReassign: () => activeDealObj && this.reassignDeals([activeDealObj.id], this.state.roomReassignTo || (roomReassignCandidates[0] && roomReassignCandidates[0].value) || '', this.state.roomReassignReason),
          openTeamFromRoom: () => { this.setState({ roomReassignOpen: false }); this.openInviteModal(); },
          hasHandoverBrief: !!handoverBrief,
          handoverAcknowledged,
          handoverSlaBreached,
          handoverSlaLabel,
          handoverFromTo: handoverBrief?.handover ? `${formatAttribution(handoverBrief.handover.fromName)} → ${formatAttribution(handoverBrief.handover.toName)}` : '',
          handoverAtLabel: handoverBrief?.handover?.at ? when(handoverBrief.handover.at) : '',
          handoverReason: handoverBrief?.handover?.reason || 'Team handover',
          handoverFacts: handoverBrief ? handoverBrief.approvedFacts : [],
          handoverQuotes: handoverBrief ? handoverBrief.recentQuotes.map(q => ({ ...q, whenLabel: when(q.when) })) : [],
          hasHandoverQuotes: !!(handoverBrief && handoverBrief.recentQuotes.length),
          handoverOpenProposals: handoverBrief ? String(handoverBrief.openProposalCount) : '0',
          hasHandoverOpenProposals: !!(handoverBrief && handoverBrief.openProposalCount > 0),
          handoverNextAction: handoverBrief ? handoverBrief.nextAction : '',
          handoverNextActionDue: handoverBrief?.nextActionDue || 'Not set',
          acknowledgeRoomHandover: () => activeDealObj && this.acknowledgeHandover(activeDealObj.id),
          openHandoverReview: () => this.go('queue'),
          canReportPayment: canReportPay,
          canVerifyPayment: canVerifyPay,
          hasPaymentReported: !!payReported,
          hasPaymentVerified: !!payVerified,
          hasAnyPaymentClaimed: hasUnverifiedPay,
          hasAnyPaymentVerified: hasVerifiedPay,
          paymentState,
          paymentStatusLabel,
          paymentReportedNote: payReported,
          paymentReportedMeta: payReported ? [activeDealObj?.paymentReportedBy ? formatActor(activeDealObj.paymentReportedBy) : '', activeDealObj?.paymentReportedAt ? when(activeDealObj.paymentReportedAt) : ''].filter(Boolean).join(' · ') : '',
          paymentVerifiedNote: payVerified,
          paymentVerifiedMeta: payVerified ? [activeDealObj?.paymentVerifiedBy ? formatActor(activeDealObj.paymentVerifiedBy) : '', activeDealObj?.paymentVerifiedAt ? when(activeDealObj.paymentVerifiedAt) : ''].filter(Boolean).join(' · ') : '',
          showPaymentRbacLock: !!activeDealObj && !activeDealObj.sample && hasUnverifiedPay && !canVerifyPay,
          paymentClaimDraft: s.paymentClaimDraft || '',
          paymentVerifyDraft: s.paymentVerifyDraft || '',
          paymentError: s.paymentError || '',
          onPaymentClaimDraft: e => this.setState({ paymentClaimDraft: e.target.value, paymentError: '' }),
          onPaymentVerifyDraft: e => this.setState({ paymentVerifyDraft: e.target.value, paymentError: '' }),
          submitPaymentClaim: () => activeDealObj && this.reportPayment(activeDealObj.id, this.state.paymentClaimDraft),
          submitPaymentVerify: () => activeDealObj && this.verifyPayment(activeDealObj.id, this.state.paymentVerifyDraft),
          battleCardOpen:!!s.battleCardOpen,
          battleCardLabel:'Prep for call',
          toggleBattleCard:()=>this.setState({battleCardOpen:!s.battleCardOpen}),
          closeBattleCard:()=>this.setState({battleCardOpen:false}),
          captureFromBattleCard:()=>{this.setState({battleCardOpen:false});this.go('capture',{captureDeal:s.dealId});},
          copyBattleCard:()=>{
            if (!battleCard || typeof KdPillars === 'undefined') return;
            navigator.clipboard?.writeText(KdPillars.formatBattleCardText(battleCard)).then(()=>this.flash('Pre-call brief copied')).catch(()=>this.flash('Could not access clipboard'));
          },
          openPlaybookSettings:()=>{this.setState({battleCardOpen:false});this.go('settings',{settingsTab:'workspace'});},
          battleCardFacts:battleCard ? battleCard.confirmedFacts : [],
          battleCardGaps:battleCard ? battleCard.gapsToClarify : [],
          hasBattleCardGaps:!!(battleCard && battleCard.gapsToClarify.length),
          battleCardQuotes:battleCard ? battleCard.recentQuotes.map(q=>({...q,label:when(q.when)})) : [],
          hasBattleCardQuotes:!!(battleCard && battleCard.recentQuotes.length),
          battleCardPlaybook:battleCard ? battleCard.playbookNotes : [],
          hasBattleCardPlaybook:!!(battleCard && battleCard.hasPlaybook),
          battleCardNextStep:battleCard ? battleCard.targetNextStep : '',
          readiness: this.dealReadiness(s),
          operationsConfig:{useMilestones:true,record:activeDealObj,rules:KlozRules,snapshot:s,account:s.user?.id,manager:['owner','manager'].includes(myRole),property:KlozRules.propertyMode(s,activeDealObj),currency:dealCurrency,
            people:this.assignmentPeople(),
            confirm:opts=>this.askConfirm(opts),
            overrideRelease:reason=>activeDealObj?this.authorizeReleaseOverride(activeDealObj.id,reason):Promise.resolve('Choose a live deal first.'),
            patch:async patch=>{
              if(this.state.workspaceId!==s.workspaceId||this.state.dealId!==s.dealId||this.state.workspaceDeals!==s.workspaceDeals)return 'Deal changed. Reopen before saving.';
              const change={workspaceDeals:s.workspaceDeals.map(d=>d.id===s.dealId?{...d,...patch}:d)};
              const issue=KlozRules.releaseProblem(s,{...s,...change},myRole,s.user?.id);
              if(issue)return issue;
              return await this.applyWorkspace(()=>change)?'':this.state.saveError||'Wait for sync and retry.';
            },
            scope:s.workspaceId+':'+s.dealId,sample:!s.workspaceDeals.some(d=>d.id===s.dealId&&!d.sample),
            busy:s.workspaceBusy||!!s.saveError, finance:['finance','owner'].includes(this.myRole()),
            hasAmount:!!Workflow.current(s,s.dealId,'amount'),book:Workflow.ledger(s,s.dealId),
            save:async(kind,details,eventId)=>{
              let problem='';
              const ok=await this.applyWorkspace(state=>{
                const change=state.workspaceId!==s.workspaceId||state.dealId!==s.dealId?{error:'Reopen the deal.'}:Workflow.operation(state,s.dealId,kind,details,eventId||crypto.randomUUID(),new Date().toISOString(),this.myRole());
                problem=change.error;return change;
              });
              if(ok){this.flash('Deal updated');return '';}
              return problem||this.state.saveError||'Wait for sync and try again.';
            }
          },
          dealOverview:(s.dealTab || 'overview')==='overview',dealRevisions:s.dealTab==='revisions',dealSources:s.dealTab==='sources',dealOutbound:s.dealTab==='outbound',
          viewRoomEvidence:()=>this.setState({dealTab:'sources'}),openRoomOutreach:()=>this.setState({dealTab:'outbound',emailOpen:true}),
          hasRoomActionMeta:!!(activeDealObj?.actionOwner || activeDealObj?.actionDue),
          roomCurrency:dealCurrency,
          roomValue:DealExperience.formatFact(Workflow.current(s,s.dealId,'amount'),'currency',dealCurrency),roomDate:DealExperience.formatFact(Workflow.current(s,s.dealId,'decision date'),'date'),
          roomContact:activeDealObj?.contactName || activeDealObj?.contact || 'No contact recorded',
          ...(() => {
            const toWaHref = raw => {
              const digits = String(raw || '').replace(/\D/g, '');
              if (digits.length < 7) return '';
              const normalized = (digits.length === 11 && digits.startsWith('0')) ? '234' + digits.slice(1) : digits;
              return 'https://wa.me/' + normalized;
            };
            const customContacts = Array.isArray(activeDealObj?.contacts) ? activeDealObj.contacts.map(c => ({
              id: c.id,
              name: c.name,
              role: c.role || 'Stakeholder',
              phone: c.phone || '',
              email: c.email || '',
              emailHref: c.email ? 'mailto:' + c.email : '',
              phoneHref: c.phone ? 'tel:' + c.phone.replace(/[^+\d]/g, '') : '',
              whatsappHref: toWaHref(c.phone),
              canRemove: !activeDealObj.sample,
              remove: () => this.removeDealContact(activeDealObj.id, c.id, c.name),
            })) : [];
            const baseContacts = DealExperience.committee(activeDealObj).map(person => ({
              ...person,
              emailHref: person.email ? 'mailto:' + person.email : '',
              phoneHref: person.phone ? 'tel:' + person.phone.replace(/[^+\d]/g, '') : '',
              whatsappHref: toWaHref(person.phone),
              canRemove: false,
            }));
            const mergedContacts = [...customContacts, ...baseContacts];
            const milestonesRaw = Array.isArray(activeDealObj?.paymentMilestones) ? activeDealObj.paymentMilestones : [];
            const dealTotalNum = activeDealObj
              ? (typeof KdPillars !== 'undefined' && KdPillars.getApprovedDealAmount
                ? KdPillars.getApprovedDealAmount(s, activeDealObj)
                : (() => {
                    const approvedRaw = Workflow.current(s, activeDealObj.id, 'amount');
                    const parsed = approvedRaw ? Workflow.amount(approvedRaw) : NaN;
                    return Number.isFinite(parsed) && parsed >= 0 ? parsed : (Number(activeDealObj.value) || 0);
                  })())
              : 0;
            const verifiedSum = milestonesRaw.filter(m => m.status === 'verified').reduce((acc, m) => acc + (Number(m.amount) || 0), 0);
            const balanceNum = Math.max(0, dealTotalNum - verifiedSum);
            const closedStatus = activeDealObj?.closedStatus || '';
            const canCloseDeal = (typeof KdPillars !== 'undefined' && KdPillars.canCloseDeal ? KdPillars.canCloseDeal(myRole) : ['owner', 'manager'].includes(myRole)) && !!activeDealObj && !activeDealObj.sample;
            const lossReasons = ['Price', 'FX jump', 'Payment terms', 'Delayed quote', 'Went silent', 'Competitor', 'Other'];
            return {
              roomCommittee: mergedContacts,
              hasRoomCommittee: mergedContacts.length > 0,
              contactAddOpen: !!s.contactAddOpen,
              toggleContactAdd: () => this.setState({ contactAddOpen: !s.contactAddOpen, contactError: '' }),
              contactNameDraft: s.contactNameDraft || '',
              contactRoleDraft: s.contactRoleDraft || '',
              contactPhoneDraft: s.contactPhoneDraft || '',
              contactEmailDraft: s.contactEmailDraft || '',
              contactError: s.contactError || '',
              onContactName: e => this.setState({ contactNameDraft: e.target.value, contactError: '' }),
              onContactRole: e => this.setState({ contactRoleDraft: e.target.value }),
              onContactPhone: e => this.setState({ contactPhoneDraft: e.target.value }),
              onContactEmail: e => this.setState({ contactEmailDraft: e.target.value }),
              submitAddContact: () => activeDealObj && this.addDealContact(activeDealObj.id),
              // Milestone payments (Claimed, Scheduled, Verified) + Receipt attachments
              canAddMilestone: canReportPay || canVerifyPay,
              canScheduleMilestone: canVerifyPay,
              milestoneStatusDraft: s.milestoneStatusDraft || 'claimed',
              onMilestoneStatus: e => this.setState({ milestoneStatusDraft: e.target.value }),
              receiptBusy: !!s.receiptBusy,
              receiptError: s.receiptError || '',
              onMilestoneReceiptFile: e => this.onMilestoneReceiptFile(e),
              dealMilestones: milestonesRaw.map(m => {
                const hasReceipt = !!(m.receiptData && m.receiptName);
                const canManageReceipt = !!activeDealObj && !activeDealObj.sample && (
                  typeof KdPillars !== 'undefined' && KdPillars.canManageMilestoneReceipt
                    ? KdPillars.canManageMilestoneReceipt(myRole, m.status)
                    : (m.status === 'verified' ? canVerifyPay : (canReportPay || canVerifyPay))
                );
                const receiptUploader = m.receiptUploadedBy ? formatActor(m.receiptUploadedBy) : '';
                const receiptMeta = hasReceipt
                  ? ['Receipt: ' + m.receiptName, receiptUploader, m.receiptUploadedAt ? when(m.receiptUploadedAt) : ''].filter(Boolean).join(' · ')
                  : '';
                return {
                  ...m,
                  amountLabel: this.money(m.amount, dealCurrency),
                  isVerified: m.status === 'verified',
                  isScheduled: m.status === 'scheduled',
                  pillTone: m.status === 'verified' ? 'ok' : m.status === 'scheduled' ? 'idle' : 'warn',
                  statusLabel: m.status === 'verified' ? 'Verified by Finance' : m.status === 'scheduled' ? 'Scheduled' : 'Awaiting Finance',
                  meta: m.status === 'verified'
                    ? ('Verified by ' + formatActor(m.verifiedBy) + ' · ' + when(m.verifiedAt))
                    : m.status === 'scheduled'
                      ? ('Scheduled by ' + formatActor(m.claimedBy) + ' · ' + when(m.claimedAt))
                      : ('Logged by ' + formatActor(m.claimedBy) + ' · ' + when(m.claimedAt)),
                  canMarkClaimed: m.status === 'scheduled' && canReportPay,
                  markClaimed: () => this.markMilestoneClaimed(activeDealObj.id, m.id),
                  canVerify: canVerifyPay && m.status === 'claimed',
                  verify: () => this.verifyPaymentMilestone(activeDealObj.id, m.id),
                  hasReceipt,
                  receiptName: m.receiptName || '',
                  receiptType: m.receiptType || '',
                  receiptMeta,
                  canManageReceipt,
                  receiptBtnLabel: hasReceipt ? 'Replace receipt' : 'Attach receipt',
                  pickReceipt: () => this.triggerMilestoneReceiptUpload(activeDealObj.id, m.id),
                  viewReceipt: () => this.openReceiptPreview(activeDealObj.id, m.id),
                  canShareFinance: !!activeDealObj && !activeDealObj.sample && m.status !== 'verified',
                  shareWithFinance: () => this.shareMilestoneWithFinance(activeDealObj.id, m.id),
                  copyVerifyLink: () => this.copyMilestoneVerifyLink(activeDealObj.id, m.id),
                };
              }),
              receiptModalConfig: (() => {
                const pv = s.receiptPreview;
                if (!pv || !activeDealObj || pv.dealId !== activeDealObj.id) {
                  return { receipt: null, onClose: () => this.closeReceiptPreview() };
                }
                const targetMs = milestonesRaw.find(m => m.id === pv.milestoneId);
                if (!targetMs || !targetMs.receiptData) {
                  return { receipt: null, onClose: () => this.closeReceiptPreview() };
                }
                const canManage = !activeDealObj.sample && (
                  typeof KdPillars !== 'undefined' && KdPillars.canManageMilestoneReceipt
                    ? KdPillars.canManageMilestoneReceipt(myRole, targetMs.status)
                    : (targetMs.status === 'verified' ? canVerifyPay : (canReportPay || canVerifyPay))
                );
                const canVerifyThis = canVerifyPay && targetMs.status !== 'verified';
                const canShareFinanceThis = !activeDealObj.sample && targetMs.status !== 'verified';
                const uploadedMeta = [
                  targetMs.receiptUploadedBy ? ('Uploaded by ' + formatActor(targetMs.receiptUploadedBy)) : '',
                  targetMs.receiptUploadedAt ? when(targetMs.receiptUploadedAt) : '',
                ].filter(Boolean).join(' · ');
                return {
                  receipt: {
                    company: activeDealObj.company,
                    milestoneLabel: targetMs.label || 'Milestone',
                    amountLabel: this.money(targetMs.amount, dealCurrency),
                    receiptName: targetMs.receiptName || 'Receipt',
                    receiptType: targetMs.receiptType || 'image/jpeg',
                    receiptData: targetMs.receiptData,
                    uploadedMeta,
                    statusLabel: targetMs.status === 'verified' ? 'Verified by Finance' : targetMs.status === 'scheduled' ? 'Scheduled' : 'Awaiting Finance',
                    pillTone: targetMs.status === 'verified' ? 'ok' : targetMs.status === 'scheduled' ? 'idle' : 'warn',
                    canManageReceipt: canManage,
                    canVerify: canVerifyThis,
                    canShareFinance: canShareFinanceThis,
                  },
                  onClose: () => this.closeReceiptPreview(),
                  onReplace: () => this.triggerMilestoneReceiptUpload(activeDealObj.id, targetMs.id),
                  onRemove: () => this.removeMilestoneReceipt(activeDealObj.id, targetMs.id),
                  onVerify: () => this.verifyPaymentMilestone(activeDealObj.id, targetMs.id),
                  onCopyVerifyLink: () => this.copyMilestoneVerifyLink(activeDealObj.id, targetMs.id),
                };
              })(),
              hasDealMilestones: milestonesRaw.length > 0,
              milestoneTotalDealLabel: dealTotalNum > 0 ? this.money(dealTotalNum, dealCurrency) : 'Not set',
              milestoneVerifiedPaidLabel: this.money(verifiedSum, dealCurrency),
              milestoneBalanceLabel: dealTotalNum > 0 ? this.money(balanceNum, dealCurrency) : '—',
              milestoneAddOpen: !!s.milestoneAddOpen,
              toggleMilestoneAdd: () => this.setState({ milestoneAddOpen: !s.milestoneAddOpen, milestoneError: '', milestoneStatusDraft: canVerifyPay && !canReportPay ? 'scheduled' : 'claimed' }),
              milestoneLabelDraft: s.milestoneLabelDraft || '',
              milestoneAmountDraft: s.milestoneAmountDraft || '',
              milestoneNoteDraft: s.milestoneNoteDraft || '',
              milestoneError: s.milestoneError || '',
              onMilestoneLabel: e => this.setState({ milestoneLabelDraft: e.target.value, milestoneError: '' }),
              onMilestoneAmount: e => this.setState({ milestoneAmountDraft: e.target.value, milestoneError: '' }),
              onMilestoneNote: e => this.setState({ milestoneNoteDraft: e.target.value }),
              submitAddMilestone: () => activeDealObj && this.addPaymentMilestone(activeDealObj.id),
              // Closed Won / Lost + Rep Request Close + Sales-to-Ops Handover
              canCloseDeal,
              canRequestClose: !canCloseDeal && !!activeDealObj && !activeDealObj.sample && !(closedStatus === 'won' || closedStatus === 'lost'),
              closeMenuOpen: !!s.closeMenuOpen,
              toggleCloseMenu: () => this.setState({ closeMenuOpen: !s.closeMenuOpen }),
              closeCloseMenu: () => this.setState({ closeMenuOpen: false }),
              dealIsClosed: closedStatus === 'won' || closedStatus === 'lost',
              dealIsWon: closedStatus === 'won',
              dealIsLost: closedStatus === 'lost',
              dealClosedLabel: closedStatus === 'won' ? 'Closed Won' : closedStatus === 'lost' ? 'Closed Lost' : '',
              dealLossReason: activeDealObj?.lossReason === 'Competitor' && activeDealObj?.competitor
                ? ('Competitor · ' + activeDealObj.competitor)
                : (activeDealObj?.lossReason || ''),
              dealLossNote: activeDealObj?.lossNote || '',
              closeLostOpen: s.closePanelMode === 'lost',
              closeReqOpen: s.closePanelMode === 'request',
              openCloseLost: () => this.setState({ closeMenuOpen: false, closePanelMode: s.closePanelMode === 'lost' ? '' : 'lost', closeLossReason: s.closeLossReason || 'Price' }),
              toggleCloseReq: () => this.setState({ closePanelMode: s.closePanelMode === 'request' ? '' : 'request', closeReqOutcome: s.closeReqOutcome || 'lost', closeReqReason: s.closeReqReason || 'Price' }),
              cancelClosePanel: () => this.setState({ closePanelMode: '', closeLossNote: '', closeCompetitorName: '', closeReqNote: '', closeReqCompetitor: '' }),
              lossReasonChoices: lossReasons.map(r => ({ label: r, on: (s.closeLossReason || 'Price') === r, pick: () => this.setState({ closeLossReason: r }) })),
              isCompetitorLoss: (s.closeLossReason || 'Price') === 'Competitor',
              closeCompetitorName: s.closeCompetitorName || '',
              onCloseCompetitorName: e => this.setState({ closeCompetitorName: e.target.value }),
              closeLossNote: s.closeLossNote || '',
              onCloseLossNote: e => this.setState({ closeLossNote: e.target.value }),
              closeReqOutcomeChoices: [
                { key: 'won', label: 'Request Closed Won', on: s.closeReqOutcome === 'won', pick: () => this.setState({ closeReqOutcome: 'won' }) },
                { key: 'lost', label: 'Request Closed Lost', on: (s.closeReqOutcome || 'lost') === 'lost', pick: () => this.setState({ closeReqOutcome: 'lost' }) },
              ],
              closeReqIsLost: (s.closeReqOutcome || 'lost') === 'lost',
              closeReqReasonChoices: lossReasons.map(r => ({ label: r, on: (s.closeReqReason || 'Price') === r, pick: () => this.setState({ closeReqReason: r }) })),
              closeReqIsCompetitor: (s.closeReqOutcome || 'lost') === 'lost' && (s.closeReqReason || 'Price') === 'Competitor',
              closeReqCompetitor: s.closeReqCompetitor || '',
              onCloseReqCompetitor: e => this.setState({ closeReqCompetitor: e.target.value }),
              closeReqNote: s.closeReqNote || '',
              onCloseReqNote: e => this.setState({ closeReqNote: e.target.value }),
              submitRequestClose: () => activeDealObj && this.requestDealClose(activeDealObj.id),
              markDealWon: () => { this.setState({ closeMenuOpen: false }); return activeDealObj && this.closeDealOutcome(activeDealObj.id, 'won'); },
              confirmDealLost: () => activeDealObj && this.closeDealOutcome(activeDealObj.id, 'lost', this.state.closeLossReason || 'Price', this.state.closeLossNote || '', this.state.closeCompetitorName || ''),
              reopenDeal: () => activeDealObj && this.reopenDealOutcome(activeDealObj.id),
              ...(() => {
                const ops = (activeDealObj && activeDealObj.opsHandover) || {};
                const checks = ops.checks || {};
                const ready=activeDealObj&&!!ops.acceptedBy&&!KlozRules.releaseChecks(s,activeDealObj).length;
                const baseChecklist = KlozRules.releaseChecklistFor
                  ? KlozRules.releaseChecklistFor(s, activeDealObj)
                  : [
                      { key: 'scope', label: 'Technical scope & approved specs confirmed' },
                      { key: 'contacts', label: 'Site location & key contacts handed over' },
                      { key: 'mobilization', label: 'Mobilization payment status confirmed with Finance' },
                      { key: 'siteAccess', label: 'Site access & installation kickoff date locked' },
                    ];
                const items = baseChecklist.map(it => ({
                  ...it,
                  done: !!checks[it.key],
                  toggle: () => activeDealObj && this.toggleOpsHandoverCheck(activeDealObj.id, it.key),
                }));
                const doneCount = items.filter(it => it.done).length;
                const leadVal = s.opsLeadDraft !== '' ? s.opsLeadDraft : (ops.lead || '');
                const kickoffVal = s.opsKickoffDraft !== '' ? s.opsKickoffDraft : (ops.kickoffDate || '');
                const latestQuote = r.quotes.at(-1);
                const parentDeal = activeDealObj?.parentDealId
                  ? (s.workspaceDeals || []).find(x => x.id === activeDealObj.parentDealId)
                  : null;
                return {
                  opsHandoverChecks: items,
                  opsHandoverDoneCount: String(doneCount),
                  opsHandoverComplete: ready,canPrepareHandoff:!ops.acceptedBy&&['owner','manager'].includes(myRole),
                  opsHandoverStatusLabel: ready?'Handed over to Ops':doneCount+' / 4 checks · release pending',
                  opsHandoverLead: leadVal,
                  opsHandoverKickoff: kickoffVal,
                  onOpsHandoverLead: e => this.setState({ opsLeadDraft: e.target.value }),
                  onOpsHandoverKickoff: e => this.setState({ opsKickoffDraft: e.target.value }),
                  createRenewalDeal: () => activeDealObj && this.createFollowOnDeal(activeDealObj.id, 'renewal'),
                  createRepeatOrderDeal: () => activeDealObj && this.createFollowOnDeal(activeDealObj.id, 'repeat_order'),
                  hasParentDeal: !!parentDeal,
                  parentDealLabel: parentDeal ? parentDeal.company : '',
                  openParentDeal: () => parentDeal && this.setState({ screen: 'deal', dealId: parentDeal.id, dealTab: 'overview' }),
                  saveOpsHandover: async () => {
                    if (!activeDealObj) return;
                    const ok = await this.updateOpsHandover(activeDealObj.id, { lead: leadVal, kickoffDate: kickoffVal, flash: 'Ops handover details saved' });
                    if (ok) this.setState({ opsLeadDraft: '', opsKickoffDraft: '' });
                  },
                  copyOpsHandover: async () => {
                    if (!activeDealObj) return;
                    const reqFact = Workflow.current(s, activeDealObj.id, 'requirement') || activeDealObj.product || 'Not set';
                    const contactLines = mergedContacts.map(c => '  - ' + c.name + ' (' + c.role + ')' + (c.phone ? ' · ' + c.phone : '') + (c.email ? ' · ' + c.email : ''));
                    const policyName = KlozRules.releasePolicyLabel ? KlozRules.releasePolicyLabel(KlozRules.releasePolicyOf(s, activeDealObj)) : 'Deposit before work';
                    const brief = [
                      (ready?'ACCEPTED HANDOFF — ':'DRAFT · DO NOT RELEASE — ') + activeDealObj.company,
                      'Site / Location: ' + (activeDealObj.hq || 'Not set'),
                      'Approved scope: ' + reqFact,
                      ...(latestQuote ? ['Approved quote version: Rev ' + latestQuote.revision + (latestQuote.actor ? ' (approved by ' + formatActor(latestQuote.actor) + ')' : '')] : []),
                      'Release policy: ' + policyName + (ops.override ? ' · Override by ' + ops.override.by + ' (' + ops.override.reason + ')' : ''),
                      'Deal value: ' + (dealTotalNum > 0 ? this.money(dealTotalNum, dealCurrency) : 'Not set'),
                      'Finance-verified paid: ' + this.money(verifiedSum, dealCurrency) + (dealTotalNum > 0 ? ' · Balance: ' + this.money(balanceNum, dealCurrency) : ''),
                      'Ops / Technical Lead: ' + (leadVal || 'Unassigned'),
                      'Target kickoff date: ' + (kickoffVal || 'TBD'),
                      'Sales Owner: ' + roomOwnerLabel,
                      ...(contactLines.length ? ['Key contacts:', ...contactLines] : ['Key contacts: None recorded']),
                      'Handover checklist (' + doneCount + '/' + items.length + '):',
                      ...items.map(it => '  [' + (it.done ? 'x' : ' ') + '] ' + it.label),
                    ].join('\n');
                    try { await navigator.clipboard.writeText(brief); this.flash('Ops handover brief copied for WhatsApp / delivery'); }
                    catch { this.flash('Could not copy Ops handover brief.'); }
                  },
                };
              })(),
              copyWinNote: async () => {
                if (!activeDealObj) return;
                const reqFact = Workflow.current(s, activeDealObj.id, 'requirement');
                const contactSummary = mergedContacts.slice(0, 3).map(c => c.name + (c.phone ? ' (' + c.phone + ')' : '')).join(', ');
                const note = [
                  'CLOSED WON — ' + activeDealObj.company + (activeDealObj.hq ? ' (' + activeDealObj.hq + ')' : ''),
                  ...(reqFact ? ['Scope: ' + reqFact] : []),
                  'Approved value: ' + (dealTotalNum > 0 ? this.money(dealTotalNum, dealCurrency) : 'Not set'),
                  'Finance-verified paid: ' + this.money(verifiedSum, dealCurrency) + (dealTotalNum > 0 ? ' (Balance: ' + this.money(balanceNum, dealCurrency) + ')' : ''),
                  ...(contactSummary ? ['Key contacts: ' + contactSummary] : []),
                  'Owner: ' + roomOwnerLabel,
                ].join('\n');
                try { await navigator.clipboard.writeText(note); this.flash('Win note copied for team / MD'); }
                catch { this.flash('Could not copy win note.'); }
              },
            };
          })(),
          roomSignoff:this.money(KlozRules.policyOf(s).signoffAmount),openRoomRules:()=>this.go('settings',{settingsTab:'guardrails'}),
          roomRecent:r.timeline.slice(0,4).map(e=>({icon:kindIcon(e),title:this.activityLabel(e).title,value:DealExperience.formatFact(e.value || e.proposedValue,Workflow.typeOf(s,e.field),dealCurrency),who:formatActor(e.actor)+' · '+when(e.when)})),
          dealRoomTabs:[{key:'overview',label:'Overview',icon:'hgi-dashboard-square-01'},{key:'revisions',label:'Decisions'+(r.decisions.length?' · '+r.decisions.length:''),icon:'hgi-document-validation'},{key:'sources',label:'Evidence',icon:'hgi-note-01'},{key:'outbound',label:'Outreach',icon:'hgi-mail-edit-01'}].map(x=>({...x,on:(s.dealTab || 'overview')===x.key,pick:()=>this.setState({dealTab:x.key})})),
          ...(()=>{
            const stageGuide = {
              Discovery: 'Early buyer conversations. Note what they need, who decides, and when they want to move.',
              Qualified: 'Buyer need, budget range, and decision timeline are confirmed and worth active pursuit.',
              Evaluation: 'Buyer is actively reviewing technical fit, solution scope, or commercial options.',
              Proposal: 'Formal pricing and scope have been shared and are under buyer review.',
              Committed: 'Buyer has agreed to proceed. Moving a deal to Committed requires manager or owner sign-off.',
            };
            const rawPreview = s.stagePreviewDealId === s.dealId && DealExperience.stages.includes(s.stagePreview) ? s.stagePreview : '';
            const rawPreviewIdx = rawPreview ? DealExperience.stages.indexOf(rawPreview) : -1;
            const previewStage = rawPreviewIdx >= 0 && rawPreviewIdx <= stageIndex + 1 ? rawPreview : '';
            const previewIndex = previewStage ? rawPreviewIdx : -1;
            const pendingStageProposal = previewStage ? r.decisions.find(d => String(d.field || '').toLowerCase() === 'stage' && String(d.value || '') === previewStage) : null;
            const isPreviewCurrent = previewStage === currentStage;
            const isPreviewEarlier = previewIndex >= 0 && previewIndex < stageIndex;
            const isPreviewCommitted = previewStage === 'Committed';
            return {
              dealStageSteps: DealExperience.stages.map((stage, i) => {
                const locked = i > stageIndex + 1;
                return {
                  stage,
                  number: String(i + 1),
                  reached: i <= stageIndex,
                  current: stage === currentStage ? 'step' : undefined,
                  selected: previewStage === stage ? 'true' : 'false',
                  note: stage === currentStage ? 'Current stage' : i < stageIndex ? 'Completed' : stage === nextStage ? 'Next stage' : 'Upcoming',
                  title: locked ? 'Complete ' + DealExperience.stages[i - 1] + ' before moving to ' + stage : stage,
                  pick: () => {
                    if (locked) return;
                    this.setState({
                      stagePreview: previewStage === stage ? '' : stage,
                      stagePreviewDealId: s.dealId,
                      stageNote: '',
                      stageError: '',
                    });
                  },
                  disabled: locked || !!s.workspaceBusy,
                };
              }),
              hasStagePreview: !!previewStage,
              stagePreviewName: previewStage,
              stagePreviewGuide: stageGuide[previewStage] || '',
              stagePreviewBadge: isPreviewCurrent ? 'Current stage' : isPreviewEarlier ? 'Completed earlier' : isPreviewCommitted ? 'Manager or owner sign-off' : previewStage === nextStage ? 'Next stage' : 'Target stage',
              stagePreviewBadgeTone: isPreviewCurrent ? 'kd-ok' : isPreviewCommitted ? 'kd-warn' : '',
              stagePreviewIsCurrent: isPreviewCurrent,
              stagePreviewHasPending: !!pendingStageProposal,
              stagePreviewCanPropose: !!previewStage && !isPreviewCurrent && !pendingStageProposal,
              stagePreviewActionLabel: isPreviewEarlier ? 'Propose move back to ' + previewStage : 'Propose move to ' + previewStage,
              stageNote: s.stageNote || '',
              stageError: s.stageError || '',
              onStageNote: e => this.setState({ stageNote: e.target.value, stageError: '' }),
              submitStageProposal: () => this.proposeDealStage(previewStage),
              openStageDecisions: () => this.setState({ dealTab: 'revisions', stagePreview: '', stageError: '' }),
              closeStagePreview: () => this.setState({ stagePreview: '', stageNote: '', stageError: '' }),
            };
          })(),
          roomCaptures:s.captures.filter(c=>c.dealId===s.dealId).map(c=>({...c,label:when(c.when || c.createdAt)})),hasRoomCaptures:s.captures.some(c=>c.dealId===s.dealId),
          roomTimeline:r.timeline.map(e => {
            const rawVal = e.value || e.proposedValue || '';
            const val = rawVal && Workflow.typeOf(s, e.field) === 'currency' ? DealExperience.formatFact(rawVal, 'currency', dealCurrency) : rawVal;
            return {icon:kindIcon(e),title:e.kind === 'dispute' && e.decision === 'accepted' ? e.field+' · undone after dispute' : this.activityLabel(e).title,value:val,who:formatActor(e.actor) + ' · ' + when(e.when)};
          }),hasRoomTimeline:r.timeline.length > 0,
          roomStages:r.stages.map(x => ({...x,who:formatActor(x.actor) + ' · ' + when(x.when),note:x.undo ? 'Undo' : ''})),hasRoomStages:r.stages.length > 0,
          roomQuotes:r.quotes.map(x => ({...x,from:DealExperience.formatFact(x.from,Workflow.typeOf(s,x.field),dealCurrency),to:DealExperience.formatFact(x.to,Workflow.typeOf(s,x.field),dealCurrency),label:'Rev ' + x.revision,who:formatActor(x.actor) + ' · ' + when(x.when)})),hasRoomQuotes:r.quotes.length > 0,
          roomDecisions:r.decisions.map(x => ({...x,label:x.dispute ? 'Undo request' : x.status === 'unknown' ? 'Unresolved' : 'Awaiting review',value:x.value ? (Workflow.typeOf(s,x.field) === 'currency' ? DealExperience.formatFact(x.value,'currency',dealCurrency) : x.value) : 'Needs your input',open:() => this.go('queue')})),hasRoomDecisions:r.decisions.length > 0,roomDecisionCount:String(r.decisions.length),
          emailOpen:s.emailOpen,emailToggleLabel:s.emailOpen ? 'Close draft' : 'Draft email',toggleEmail:() => this.setState({emailOpen:!s.emailOpen,emailError:''}),
          emailTo:s.emailTo,emailName:s.emailName,onEmailTo:e => this.setState({emailTo:e.target.value,emailBaseline:s.emailBaseline||factsKey,emailError:''}),onEmailName:e => this.setState({emailName:e.target.value}),
          emailSubject:draft.subject || '',emailBody:draft.body || '',emailFacts:draft.facts || [],emailEmpty:!!draft.empty,
          recipientState:!s.emailTo.trim() ? 'Add the customer email' : draft.recipientOk ? 'Recipient looks valid · check it is the right person' : 'This is not a valid email address',recipientOk:!!draft.recipientOk,
          emailPending:r.decisions.length > 0,emailError:s.emailError,copyEmail:() => this.copyEmail(),
          isSendUnknown:s.emailSendState === 'SEND_UNKNOWN',
          emailSendState:s.emailSendState || '',
          emailSendNote:s.emailSendNote || 'Provider delivery outcome is unknown. Do not blindly retry; reconcile status first.',
          emailDraftState:s.emailSendState === 'SEND_UNKNOWN' ? 'Delivery unconfirmed' : draft.empty ? 'Approval needed' : draft.recipientOk ? 'Ready to copy' : 'Add recipient email',
          emailDraftTone:s.emailSendState === 'SEND_UNKNOWN' ? 'kd-risk-high' : draft.empty ? 'kd-warn' : draft.recipientOk ? 'kd-ok' : '',
          reconcileOutboundStatus:() => this.reconcileOutboundStatus(),
          emailChanged,acknowledgeDraft:()=>this.setState({emailBaseline:factsKey,emailError:""}),emailBlocked:emailChanged || !s.online || !draft.recipientOk || !!draft.empty || s.workspaceBusy || (s.emailSendState === 'SEND_UNKNOWN' && sent.length > 0),
          emailHistory:sent.map(o => {
            const st = String(o.status || 'copied').toLowerCase();
            const badge = st === 'sent_confirmed' ? 'Sent' : st === 'queued' ? 'Queued · Waiting for provider' : st === 'send_unknown' ? 'Delivery unconfirmed · Reconcile first' : 'Copied · send from your mail app';
            const tone = st === 'sent_confirmed' ? 'kd-ok' : st === 'queued' ? 'kd-warn' : st === 'send_unknown' ? 'kd-risk-high' : '';
            return {to:o.to,who:formatActor(o.actor) + ' · ' + when(o.when),statusLabel:badge,statusTone:tone};
          }),hasEmailHistory:sent.length > 0,
          emailDiff:diff.map(x => ({field:x.field,was:x.was || 'Not set',now:x.now || 'Not set'})),hasEmailDiff:diff.length > 0,
        };
      })(),
      captureForDeal:() => this.go('capture',{captureDeal:s.dealId}),completeDealAction:() => this.completeAction(s.dealId),
