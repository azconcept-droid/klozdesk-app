//@ View: Settings → Team & access screen flag and roles & permissions matrix
      isTeamSettings: s.screen === 'settings' && s.settingsTab === 'team',
      workspaceName:s.workspaceName,
      activeWorkspaceId:s.workspaceId,
      teamRole:myRole || s.team?.role || 'member',
      teamOwner:myRole === 'owner',
      teamIsManager:myRole === 'manager',
      copyOwnerInviteRequest:async () => {
        const msg = 'Hi, could you please invite our new teammate to ' + (s.workspaceName || 'our Klozdesk workspace') + ' from Settings → Team & access -> Invite people?\nLink: ' + (typeof location !== 'undefined' ? location.origin + '/team' : '/team');
        try { await navigator.clipboard.writeText(msg); this.flash('Invite request copied — paste to workspace owner'); }
        catch { this.flash('Ask your workspace owner to invite teammates from Settings → Team & access'); }
      },
      canReassignDeals:['owner','manager'].includes(myRole),
      teamBusy:s.teamBusy || s.workspaceBusy,
      teamError:s.teamError,
      sharedUpdate:s.sharedUpdate,
      refreshShared:() => this.refreshSharedWorkspace(),
      returnOwnWorkspace:() => this.switchWorkspace(s.workspaceId),
      workspaceChoices:(s.team?.workspaces || []).map(workspace => ({...workspace,id:workspace.workspace_id || workspace.id,label:workspace.name})),
      workspaceMenuDetails:{name:s.workspaceName,logo:s.brand?.logo || '',members:1+(s.team?.members?.length || 0),role:myRole || s.team?.role || 'member',deals:(s.workspaceDeals || []).filter(d=>!d.sample).length,invite:()=>this.openInviteModal(),settings:()=>this.go('settings',{settingsTab:'workspace'}),billing:()=>this.go('settings',{settingsTab:'billing'}),own:() => this.switchWorkspace(s.workspaceId),isOwn:true},
      inviteModalOpen:!!s.inviteModalOpen,
      closeInviteModal:()=>this.closeInviteModal(),
      openMoneyFromInvite:()=>{this.closeInviteModal();this.go('settings',{settingsTab:'team',teamTab:'members'});},
      selectWorkspace:event => this.switchWorkspace(event.target.value),
      inviteEmail:s.inviteEmail,
      inviteRole:s.inviteRole,
      onInviteEmail:event => this.setState({inviteEmail:event.target.value}),
      onInviteRole:event => this.setState({inviteRole:event.target.value}),
      sendInvite:() => this.inviteTeam(),
      inviteChips:[...KdTeam.parseInviteEmails(s.inviteEmail).emails.map(email=>({email,valid:true})),...KdTeam.parseInviteEmails(s.inviteEmail).invalid.map(email=>({email,valid:false}))].map(item=>({...item,remove:()=>this.setState({inviteEmail:s.inviteEmail.toLowerCase().split(/[\s,;]+/).filter(x=>x && x!==item.email).join(', ')})})),
      inviteIssue:KdTeam.parseInviteEmails(s.inviteEmail).invalid.length?'Correct or remove invalid email addresses before inviting.':KdTeam.parseInviteEmails(s.inviteEmail).emails.length>25?'Invite at most 25 people at a time.':'',
      inviteDisabled:s.teamBusy || !KdTeam.parseInviteEmails(s.inviteEmail).emails.length || !!KdTeam.parseInviteEmails(s.inviteEmail).invalid.length || KdTeam.parseInviteEmails(s.inviteEmail).emails.length>25,
      teamFeedback:s.teamFeedback,
      teamMemberCount:1+(s.team?.members?.length || 0),
      teamPendingCount:s.team?.invitations?.length || 0,
      teamPipelineValue:approvedTotalsByCurrency.formatted,
      openTeamBilling:()=>this.go('settings',{settingsTab:'billing'}),
      openTeamDeals:()=>this.go('pipeline'),
      // M5: Team tabs (Members | Roles | Audit log), search/filter, Member Profile drawer & Audit Log
      ...(() => {
        const tTab = s.teamTab || 'members';
        const tq = (s.teamQuery || '').trim().toLowerCase();
        const rFilter = s.teamRoleFilter || 'all';
        const membersRaw = s.team?.members || [];
        const byRole = {
          owners: 1,
          managers: membersRaw.filter(m => m.role === 'manager').length,
          finance: membersRaw.filter(m => m.role === 'finance').length,
          reps: membersRaw.filter(m => ['rep','sales_rep','field_rep','tech_lead'].includes(m.role)).length,
        };
        const aActor = s.auditActorFilter || 'all';
        const aAction = s.auditActionFilter || 'all';
        const aRange = s.auditRangeFilter || 'all';
        const rangeCutoffMs = aRange === '7d' ? (Date.now() - 7 * 86400000) : aRange === '30d' ? (Date.now() - 30 * 86400000) : 0;
        const fromServer = Array.isArray(s.auditLogs);
        const sourceEvents = fromServer ? s.auditLogs : (s.reviewHistory || []);
        const auditRows = sourceEvents.map(ev => {
          if (fromServer) {
            const action = String(ev.action || '').toUpperCase();
            const meta = ev.metadata && typeof ev.metadata === 'object' ? ev.metadata : {};
            const decision = /REJECT|DECLINE|DENY|FAIL|CONFLICT/.test(action) ? 'rejected'
              : /COMPLETE|CLOSE/.test(action) ? 'completed'
              : /ACCEPT|APPROVE|VERIFY|SAVE|UPDATE|CREATE|EXPORT|DELETE|INVITE|LOGIN/.test(action) ? 'accepted' : 'updated';
            const dealId = meta.dealId || (ev.entityType === 'Deal' ? ev.entityId : '');
            const dealObj = dealId ? (s.workspaceDeals || []).find(d => d.id === dealId) : null;
            const whenMs = ev.createdAt ? Date.parse(String(ev.createdAt)) : NaN;
            const actorId = ev.actorUserId || '';
            const actorName = formatAttribution(actorId || ev.actor?.email || 'A member') || 'A member';
            const title = action.replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
            return {
              id: ev.id,
              whenMs,
              when: Number.isFinite(whenMs) ? new Date(whenMs).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—',
              actor: actorName,
              actorId,
              decision,
              title,
              detail: (dealObj?.company || meta.company || ev.entityType || 'Workspace') + (meta.field ? ' · ' + meta.field : ''),
              tone: decision === 'accepted' || decision === 'completed' ? 'ok' : decision === 'rejected' ? 'danger' : 'neutral',
              open: () => dealId ? this.go('deal', { dealId }) : undefined
            };
          }
          const dealObj = (s.workspaceDeals || []).find(d => d.id === ev.dealId);
          const actor = formatAttribution(ev.actor || 'A member') || 'A member';
          const whenMs = ev.when ? Date.parse(String(ev.when)) : NaN;
          return {
            id: ev.id,
            whenMs,
            when: ev.when ? new Date(ev.when).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—',
            actor,
            actorId: '',
            decision: ev.decision || 'updated',
            title: (ev.decision === 'accepted' ? 'Approved ' : ev.decision === 'rejected' ? 'Rejected ' : ev.decision === 'completed' ? 'Completed ' : 'Updated ') + ev.field,
            detail: (dealObj?.company || 'Deal') + (ev.value ? ' · ' + ev.value : ''),
            tone: ev.decision === 'accepted' || ev.decision === 'completed' ? 'ok' : ev.decision === 'rejected' ? 'danger' : 'neutral',
            open: () => this.go('deal', { dealId: ev.dealId })
          };
        }).filter(row => {
          if (aActor !== 'all' && (fromServer ? (row.actorId !== aActor && row.actor !== aActor) : row.actor !== aActor)) return false;
          if (aAction !== 'all' && !/^[A-Z][A-Z0-9_]*$/.test(aAction) && row.decision !== aAction) return false;
          if (rangeCutoffMs && (!Number.isFinite(row.whenMs) || row.whenMs < rangeCutoffMs)) return false;
          return true;
        });
        const auditActors = fromServer
          ? [...new Map(sourceEvents.filter(e => e.actorUserId || e.actor?.email).map(e => {
              const id = e.actorUserId || e.actor?.email;
              return [id, { name: formatAttribution(id) || id, value: id }];
            })).values()]
          : [...new Set((s.reviewHistory || []).map(e => formatAttribution(e.actor || 'A member') || 'A member'))].map(name => ({ name, value: name }));
        const profileMember = s.teamProfileId ? membersRaw.find(m => m.user_id === s.teamProfileId) || null : null;
        return {
          teamTabs: [
            ['members', 'Members'],
            ['roles', 'Roles & permissions'],
            ['audit', 'Audit log']
          ].map(([k, label]) => ({ key: k, label, on: tTab === k, pick: () => {
            this.setState({ teamTab: k });
            if (k === 'audit' && fromServer) void this.loadActivity({ page: 1 });
          } })),
          teamIsMembers: tTab === 'members',
          teamIsRoles: tTab === 'roles',
          teamIsAudit: tTab === 'audit',
          teamQuery: s.teamQuery || '',
          onTeamQuery: e => this.setState({ teamQuery: e.target.value }),
          teamRoleFilter: rFilter,
          onTeamRoleFilter: e => this.setState({ teamRoleFilter: e.target.value }),
          teamByRoleOwners: String(byRole.owners),
          teamByRoleManagers: String(byRole.managers),
          teamByRoleFinance: String(byRole.finance),
          teamByRoleReps: String(byRole.reps),
          teamAuditRows: auditRows.slice(0, 60),
          hasTeamAuditRows: auditRows.length > 0,
          teamAuditCount: String(auditRows.length),
          teamAuditAcceptedCount: String(auditRows.filter(r => r.decision === 'accepted').length),
          teamAuditRejectedCount: String(auditRows.filter(r => r.decision === 'rejected').length),
          auditActorFilter: aActor,
          onAuditActorFilter: e => {
            this.setState({ auditActorFilter: e.target.value });
            if (fromServer) void this.loadActivity({ page: 1, actor: e.target.value });
          },
          auditActors,
          auditError: s.auditError || '',
          hasMoreAudit: fromServer && !!s.auditMeta && Number(s.auditPage || 1) < Number(s.auditMeta.totalPages || 1),
          loadMoreAudit: () => this.loadActivity({ page: Number(s.auditPage || 1) + 1 }),
          auditActionFilter: aAction,
          onAuditActionFilter: e => {
            this.setState({ auditActionFilter: e.target.value });
            if (fromServer && /^[A-Z][A-Z0-9_]*$/.test(e.target.value)) void this.loadActivity({ page: 1, action: e.target.value });
          },
          auditRangeFilter: aRange,
          onAuditRangeFilter: e => {
            this.setState({ auditRangeFilter: e.target.value });
            if (fromServer) void this.loadActivity({ page: 1, range: e.target.value });
          },
          exportAuditCsv: () => {
            const lines = ['When,Actor,Decision,Field & Deal'];
            for (const r of auditRows) lines.push([r.when, r.actor, r.decision, r.title + ' - ' + r.detail].map(v => '"' + String(v || '').replace(/"/g, '""') + '"').join(','));
            const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = 'klozdesk-audit-log.csv'; a.click();
            URL.revokeObjectURL(url);
            this.flash('Audit log CSV exported');
          },
          teamProfileOpen: !!profileMember,
          teamProfileEmail: profileMember?.email || '',
          teamProfileRole: profileMember?.role || 'rep',
          closeTeamProfile: () => this.setState({ teamProfileId: '' }),
          teamRoleMatrix: [
            {
              role: 'Owner',
              icon: 'hgi-shield-user',
              tone: 'violet',
              countLabel: byRole.owners + (byRole.owners === 1 ? ' person' : ' people'),
              desc: 'Full workspace control, billing, exports, and sign-off thresholds.',
              perms: ['Approve high-value & Committed deals', 'Verify bank payments', 'Invite, remove & manage billing'],
            },
            {
              role: 'Manager',
              icon: 'hgi-user-check-01',
              tone: 'blue',
              countLabel: byRole.managers + (byRole.managers === 1 ? ' person' : ' people'),
              desc: 'Oversees team pipeline, high-value sign-offs, and deal handovers.',
              perms: ['Approve high-value & Committed deals', 'Close or reopen deals', 'Reassign deals & manage handovers'],
            },
            {
              role: 'Finance',
              icon: 'hgi-credit-card-validation',
              tone: 'green',
              countLabel: byRole.finance + (byRole.finance === 1 ? ' person' : ' people'),
              desc: 'Confirms bank receipts and reviews commercial deal values.',
              perms: ['Verify customer payment milestones', 'Review commercial deal amounts', 'Access full payment audit trail'],
            },
            {
              role: 'Rep',
              icon: 'hgi-user',
              tone: 'amber',
              countLabel: byRole.reps + (byRole.reps === 1 ? ' person' : ' people'),
              desc: 'Runs deals, logs debriefs, and tracks day-to-day follow-ups.',
              perms: ['Capture call notes & voice debriefs', 'Approve routine deal updates', 'Log payment claims & request close'],
            }
          ],
          teamSearchMatches: email => (!tq || String(email || '').toLowerCase().includes(tq)),
        };
      })(),
      hasInviteResults:!!s.inviteResults?.length,
      inviteResults:(s.inviteResults || []).map(item=>({...item,copy:async()=>{try{await navigator.clipboard.writeText(item.code);this.flash('Private code copied');}catch{this.flash('Select the code to copy it');}}})),
      hasInbox:!!s.team?.inbox?.length,
      teamInbox:(s.team?.inbox || []).map(inv=>({...inv,expires:new Date(inv.expires_at).toLocaleDateString('en-GB'),accept:()=>this.teamCommand({action:'accept_inbox',invitationId:inv.id}),decline:()=>this.teamCommand({action:'decline_inbox',invitationId:inv.id})})),
      invitationCode:s.invitationCode,
      copyInvite:async () => { try { await navigator.clipboard.writeText(s.invitationCode); this.flash('Invitation code copied'); } catch { this.flash('Select the code to copy it'); } },
      joinCode:s.joinCode,
      onJoinCode:event => this.setState({joinCode:event.target.value.trim()}),
      acceptInvite:() => this.teamCommand({action:'accept',code:s.joinCode}),
      ...(() => {
        const computeInv = (aliases, extra = {}) => {
          if (typeof KdPillars !== 'undefined' && KdPillars.getMemberInventory) {
            return KdPillars.getMemberInventory(s, aliases, { todayIso: today, ...extra });
          }
          const targetSet = new Set((Array.isArray(aliases) ? aliases : [aliases]).map(x => String(x || '').trim().toLowerCase()).filter(Boolean));
          const matched = targetSet.size ? (s.workspaceDeals || []).filter(d => !d.sample && targetSet.has(String(d.owner || '').trim().toLowerCase())) : [];
          const idSet = new Set(matched.map(d => d.id));
          const pendingProposalCount = (s.proposals || []).filter(p => p.status === 'pending' && idSet.has(p.dealId)).length;
          const rf = s.reviewedFields || {};
          let overdueCount = 0;
          for (const d of matched) {
            const na = rf[d.id + ':next action'] || '';
            const done = !!rf[d.id + ':completed action'];
            const due = rf[d.id + ':next action due'] || '';
            if (na && !done && due && due < today) overdueCount += 1;
          }
          const grouped = groupByCurrency(matched, d => Number(d.value) || 0);
          return { deals: matched, dealCount: matched.length, pendingProposalCount, overdueCount, intakeKeyCount: extra.ingestKeysCount || 0, currencyTotals: grouped.totals, formattedExposure: grouped.formatted };
        };
        const invLine = (inv, includeIntake) => {
          const base = `${inv.dealCount} ${inv.dealCount === 1 ? 'deal' : 'deals'} · ${inv.formattedExposure} · ${inv.pendingProposalCount} pending · ${inv.overdueCount} overdue`;
          return includeIntake ? `${base} · ${inv.intakeKeyCount} intake ${inv.intakeKeyCount === 1 ? 'key' : 'keys'}` : base;
        };
        const canReassign = ['owner', 'manager'].includes(myRole);
        const ownerAliases = myRole === 'owner' ? [s.user?.name, s.user?.email, 'Workspace owner', 'Owner'].filter(Boolean) : ['Workspace owner', 'Owner'];
        const ownerAliasSet = new Set(ownerAliases.map(x => String(x).trim().toLowerCase()));
        const ownerInv = computeInv(ownerAliases, { ingestKeysCount: (s.ingestKeys || []).length });
        const ownerCands = allOwnerCandidates.filter(c => !ownerAliasSet.has(c.value.toLowerCase()));

        const membersList = s.team?.members || [];
        const localCounts = new Map();
        for (const m of membersList) {
          const em = String(m.email || '').trim().toLowerCase();
          const at = em.indexOf('@');
          if (at > 0) {
            const loc = em.slice(0, at);
            localCounts.set(loc, (localCounts.get(loc) || 0) + 1);
          }
        }
        const memberData = membersList.map(member => {
          const aliases = [member.email, ...(member.name ? [member.name] : [])];
          if (member.email && s.user?.email && member.email.toLowerCase() === s.user.email.toLowerCase() && s.user?.name) aliases.push(s.user.name);
          const em = String(member.email || '').trim().toLowerCase();
          const at = em.indexOf('@');
          if (at > 0) {
            const loc = em.slice(0, at);
            if (localCounts.get(loc) === 1) {
              aliases.push(loc);
              const spaced = loc.replace(/[._-]+/g, ' ');
              if (spaced !== loc) aliases.push(spaced);
            }
          }
          const aliasSet = new Set(aliases.map(x => String(x || '').trim().toLowerCase()).filter(Boolean));
          const inv = computeInv(aliases);
          const cands = allOwnerCandidates.filter(c => !aliasSet.has(c.value.toLowerCase()));
          return {
            ...member,
            invDeals: inv.deals,
            dealCount: inv.dealCount,
            inventoryLine: invLine(inv, false),
            canReassign: canReassign && inv.dealCount > 0 && cands.length > 0,
            reassign: () => this.openReassignModal({ fromLabel: member.email, deals: inv.deals, defaultReason: 'Team handover', candidates: cands }),
            remove: () => {
              if (this.myRole() !== 'owner') return;
              if (inv.dealCount > 0) {
                this.openReassignModal({ fromLabel: member.email, deals: inv.deals, removeUserId: member.user_id, defaultReason: 'Member offboarding', candidates: cands });
              } else {
                this.askConfirm({
                  title: 'Remove ' + member.email + '?',
                  message: 'They will lose access to this workspace immediately. Their past approvals and audit history remain attributed.',
                  confirmLabel: 'Remove member',
                  cancelLabel: 'Cancel',
                  tone: 'danger',
                  icon: 'hgi-user-remove-01',
                }).then((ok) => {
                  if (ok) this.teamCommand({ action: 'remove', workspaceId: s.workspaceId, userId: member.user_id });
                });
              }
            },
          };
        });

        const matchedIds = new Set([...ownerInv.deals.map(d => d.id), ...memberData.flatMap(m => m.invDeals.map(d => d.id))]);
        const unmatchedGroups = new Map();
        for (const d of (s.workspaceDeals || [])) {
          if (d.sample || matchedIds.has(d.id)) continue;
          const raw = String(d.owner || '').trim();
          const k = raw.toLowerCase();
          if (!unmatchedGroups.has(k)) unmatchedGroups.set(k, { raw, deals: [] });
          unmatchedGroups.get(k).deals.push(d);
        }
        const unmatchedOwners = [...unmatchedGroups.values()].map(g => {
          const inv = g.raw
            ? computeInv([g.raw])
            : (() => {
                const rf = s.reviewedFields || {};
                const idSet = new Set(g.deals.map(d => d.id));
                const pendingProposalCount = (s.proposals || []).filter(p => p.status === 'pending' && idSet.has(p.dealId)).length;
                let overdueCount = 0;
                for (const d of g.deals) {
                  const na = rf[d.id + ':next action'] || '';
                  const done = !!rf[d.id + ':completed action'];
                  const due = rf[d.id + ':next action due'] || '';
                  if (na && !done && due && due < today) overdueCount += 1;
                }
                const grouped = groupByCurrency(g.deals, d => typeof KdPillars !== 'undefined' ? KdPillars.getApprovedDealAmount(s, d) : (Number(d.value) || 0));
                return { deals: g.deals, dealCount: g.deals.length, pendingProposalCount, overdueCount, intakeKeyCount: 0, currencyTotals: grouped.totals, formattedExposure: grouped.formatted };
              })();
          const displayLabel = g.raw ? formatAttribution(g.raw) : 'Unassigned';
          const cands = allOwnerCandidates.filter(c => c.value.toLowerCase() !== g.raw.toLowerCase());
          return {
            rawOwner: g.raw || 'Unassigned',
            label: displayLabel,
            roleLabel: displayLabel.endsWith(' (Former member)') ? 'Former member' : 'Unmatched owner',
            inventoryLine: invLine(inv, false),
            canReassign: canReassign && inv.dealCount > 0 && cands.length > 0,
            reassign: () => this.openReassignModal({ fromLabel: displayLabel, deals: inv.deals, defaultReason: 'Team handover', candidates: cands }),
          };
        });

        const outgoingLow = String(s.reassignFrom || '').replace(/ \(Former member\)$/i, '').trim().toLowerCase();
        const modalBlacklist = new Set([outgoingLow].filter(Boolean));
        if (outgoingLow && ownerAliasSet.has(outgoingLow)) {
          ownerAliasSet.forEach(a => modalBlacklist.add(a));
        }
        if (s.reassignFromUserId) {
          const m = membersList.find(x => x.user_id === s.reassignFromUserId);
          if (m?.email) modalBlacklist.add(m.email.toLowerCase());
          if (m?.name) modalBlacklist.add(m.name.toLowerCase());
        }
        const reassignModalCandidates = allOwnerCandidates.filter(c => !modalBlacklist.has(c.value.toLowerCase()));
        const dealsInModal = s.reassignDealsList || [];
        const selectedSet = new Set(s.reassignDealIds || []);
        const reassignExposure = groupByCurrency(dealsInModal, d => typeof KdPillars !== 'undefined' ? KdPillars.getApprovedDealAmount(s, d) : (Number(d.value) || 0)).formatted;

        return {
          ownerDisplayLabel,
          ownerInventoryLine: invLine(ownerInv, true),
          ownerCanReassign: canReassign && ownerInv.dealCount > 0 && ownerCands.length > 0,
          reassignOwnerDeals: () => this.openReassignModal({ fromLabel: ownerDisplayLabel, deals: ownerInv.deals, defaultReason: 'Team handover', candidates: ownerCands }),
          teamMembers: memberData,
          unmatchedOwners,
          hasUnmatchedOwners: unmatchedOwners.length > 0,
          reassignOpen: !!s.reassignOpen,
          reassignFrom: s.reassignFrom,
          reassignRemoveAfter: !!s.reassignRemoveAfter,
          isReassignBulk: s.reassignMode !== 'selective',
          isReassignSelective: s.reassignMode === 'selective',
          reassignDealsCount: String(dealsInModal.length),
          reassignSelectedCount: String(s.reassignMode === 'selective' ? selectedSet.size : dealsInModal.length),
          reassignExposureLabel: reassignExposure,
          reassignPreviewNames: dealsInModal.map(d => d.company).join(', '),
          hasReassignPreviewNames: dealsInModal.length > 0,
          reassignDealItems: dealsInModal.map(d => ({
            id: d.id,
            company: d.company,
            stage: Workflow.current(s, d.id, 'stage') || d.stage || 'Discovery',
            valueLabel: this.money(typeof KdPillars !== 'undefined' ? KdPillars.getApprovedDealAmount(s, d) : (d.value || 0), d.currency || 'NGN'),
            pendingCount: livePending.filter(p => p.dealId === d.id).length,
            hasPending: livePending.some(p => p.dealId === d.id),
            checked: selectedSet.has(d.id),
            toggle: () => this.toggleReassignDeal(d.id),
          })),
          reassignCandidates: [{ value: '', label: 'Select incoming owner…' }, ...reassignModalCandidates],
          hasReassignCandidates: reassignModalCandidates.length > 0,
          reassignTo: s.reassignTo || '',
          reassignReason: s.reassignReason,
          reassignError: s.reassignError,
          reassignSubmitDisabled: s.workspaceBusy || s.teamBusy || !reassignModalCandidates.length || (s.reassignMode === 'selective' && selectedSet.size === 0),
          closeReassignModal: () => this.closeReassignModal(),
          setReassignBulk: () => this.setReassignMode('bulk'),
          setReassignSelective: () => this.setReassignMode('selective'),
          onReassignTo: e => this.setState({ reassignTo: e.target.value, reassignError: '' }),
          onReassignReason: e => this.setState({ reassignReason: e.target.value, reassignError: '' }),
          submitReassignModal: () => this.submitReassignModal(),
          removeWithoutReassign: () => this.removeWithoutReassign(),
        };
      })(),
      teamInvitations:(s.team?.invitations || []).map(invitation => ({...invitation,expires:new Date(invitation.expires_at).toLocaleDateString('en-GB'),revoke:() => this.teamCommand({action:'revoke',workspaceId:s.workspaceId,invitationId:invitation.id})})),
      hasTeamMembers:!!s.team?.members?.length,
      hasTeamInvitations:!!s.team?.invitations?.length,
      roleRows: [
        { cap:'Read shared deals and review history', r:1, f:1, m:1, a:1 },
        { cap:'Capture evidence and review routine deal fields', r:1, f:0, m:1, a:1 },
        { cap:'Review money fields below the sign-off amount', r:1, f:1, m:1, a:1 },
        { cap:'Verify customer payment receipts', r:0, f:1, m:0, a:1 },
        { cap:'Reassign deals and manage team handovers', r:0, f:0, m:1, a:1 },
        { cap:'High-value sign-offs, Committed stage & disputes', r:0, f:0, m:1, a:1 },
        { cap:'Invite/remove members, export & approval rules', r:0, f:0, m:0, a:1 }
      ].map(r => ({ cap:r.cap,
        rep: r.r ? 'hgi-checkmark-circle-02' : 'hgi-minus-sign', repFg: r.r ? T.green : '#DEDAD3',
        fin: r.f ? 'hgi-checkmark-circle-02' : 'hgi-minus-sign', finFg: r.f ? T.green : '#DEDAD3',
        mgr: r.m ? 'hgi-checkmark-circle-02' : 'hgi-minus-sign', mgrFg: r.m ? T.green : '#DEDAD3',
        adm: r.a ? 'hgi-checkmark-circle-02' : 'hgi-minus-sign', admFg: r.a ? T.green : '#DEDAD3' }))
