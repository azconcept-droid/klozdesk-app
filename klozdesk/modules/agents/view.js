//@ View: agent status pill, agent panel (needs you / activity / team) and run inspector
      ,...(() => {
        const runs = Agents.runs(s,{today:new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'}),dismissed:this.agentDismissed()});
        const needs = runs.filter(r => r.status === 'approval' || r.status === 'attention');
        const identity = (s.workspaceId || 'local') + ':' + (s.user?.id || s.user?.email || 'guest');
        const animationFor = r => s.workspaceSettings?.agents?.[r.agent] === false ? 'paused' : r.status;
        const tab = s.agentTab || (needs.length ? 'needs' : 'activity');
        const fmt = w => { const d = new Date(w); return !w ? 'No date' : /^\d{4}-\d{2}-\d{2}$/.test(w) ? 'Due ' + w : Number.isFinite(d.getTime()) ? d.toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : String(w); };
        const view = r => { const a = Agents.byKey[r.agent]; return Object.assign({}, r, {agentName:a.name,icon:a.icon,statusLabel:Agents.statusLabel[r.status],whenLabel:fmt(r.when),
          animation:animationFor(r),identity,
          open:() => this.setState({agentRun:r.id,agentError:''})}); };
        const sel = runs.find(r => r.id === s.agentRun);
        const to = sel ? ((s.agentTo || {})[sel.dealId] ?? sel.lastTo ?? '') : '';
        const draft = sel && sel.status === 'approval' ? Workflow.draftEmail(s,sel.dealId,{to,name:(s.agentName || {})[sel.dealId] || '',sender:s.user && (s.user.name || s.user.email)}) : null;
        const activeAgents = new Set(runs.map(r => r.agent));
        return {
          agentsOpen: s.menu === 'agents',
          toggleAgents: () => this.setState({menu: s.menu === 'agents' ? '' : 'agents', agentRun:'', agentError:'',characterAgent:''}),
          closeAgents: () => this.setState({menu:'', agentRun:'',characterAgent:''}),
          agentNeedCount: needs.length, agentHasNeeds: needs.length > 0,
          agentPillLabel: s.suggestBusy ? 'Reading evidence' : needs.length ? needs.length + ' need' + (needs.length === 1 ? 's' : '') + ' you' : 'Agents',
          agentIdentity:identity,agentPillAgent:s.suggestBusy ? 'extract' : needs[0]?.agent || 'intake',agentPillAnimation:s.suggestBusy ? 'reading' : 'idle',
          agentCharacterOpen:!!s.characterAgent,
          agentCharacterConfig:{identity,agent:s.characterAgent || 'intake',name:Agents.byKey[s.characterAgent]?.name || 'Intake agent',close:() => this.setState({characterAgent:''})},
          agentTabs: [['needs','Needs you',needs.length],['activity','Activity',runs.length],['team','Agents',Agents.DEFS.length]].map(([k,l,n]) => ({label:l,count:n,active:tab === k,pick:() => this.setState({agentTab:k,agentRun:''})})),
          agentShowNeeds: !sel && tab === 'needs', agentShowActivity: !sel && tab === 'activity', agentShowTeam: !sel && tab === 'team',
          agentNeeds: needs.map(view), agentNoNeeds: !needs.length,
          agentActivity: runs.slice(0,40).map(view), agentNoActivity: !runs.length,
          agentTeam: Agents.DEFS.map(a => { const own = runs.filter(r => r.agent === a.key); const n = own.length; const paused=s.workspaceSettings?.agents?.[a.key]===false; return Object.assign({}, a, {identity,animation:a.key === 'sync' ? 'disconnected' : paused ? 'paused' : s.suggestBusy && a.key === 'extract' ? 'reading' : own[0]?.status || 'idle',choose:() => this.setState({characterAgent:a.key}),state: a.key === 'sync' ? 'Not connected' : paused?'Paused':n ? n + ' action' + (n === 1 ? '' : 's') : 'Idle', tone: a.key === 'sync' || paused ? 'off' : activeAgents.has(a.key) ? 'on' : 'idle'}); }),
          agentSel: !!sel, agentListMode: !sel && !s.characterAgent, agentRunView: sel ? view(sel) : {}, agentSteps: sel ? sel.steps.map(t => ({text:t})) : [],
          agentQuotes: sel && sel.quotes ? sel.quotes : [], agentHasQuotes: !!(sel && sel.quotes && sel.quotes.length),
          agentHasInput: !!(sel && sel.input && !draft), agentInput: sel ? sel.input || '' : '',
          agentNeedsApproval: !!draft, agentTo: to, agentNameVal: sel ? (s.agentName || {})[sel.dealId] || '' : '',
          onAgentTo: e => this.setState({agentTo:Object.assign({}, s.agentTo, {[sel.dealId]:e.target.value}),agentError:''}),
          onAgentName: e => this.setState({agentName:Object.assign({}, s.agentName, {[sel.dealId]:e.target.value})}),
          agentSubject: draft ? draft.subject : '', agentBody: draft ? draft.body : '',
          agentRecipientNote: !draft ? '' : !to.trim() ? 'Add the customer email' : draft.recipientOk ? 'Check this is the right person' : 'This is not a valid email address',
          agentError: s.agentError || '', agentHasError: !!s.agentError,
          approveAgent: () => this.approveAgentRun(sel), dismissAgent: () => this.dismissAgentRun(sel),
          agentOpenDeal: () => { const id = sel.dealId; this.setState({menu:'',agentRun:''}); this.go('deal',{dealId:id}); },
          agentBack: () => this.setState({agentRun:'',agentError:''}),
          agentAttention: sel && sel.status === 'attention',
          // Dedicated /agents workspace screen & 2-col Agent Detail / Playground
          isAgentsScreen: s.screen === 'agents',
          ...(() => {
            const filter = s.agentScreenFilter || 'all';
            const q = (s.agentScreenQuery || '').trim().toLowerCase();
            const configs = s.agentConfigs || {};
            const metaByKey = {
              intake: {
                category: 'Evidence intake',
                accent: 'coral',
                summary: 'Files call notes, WhatsApp messages, and forwarded emails into the right deal.',
                defaultInstructions: 'Collect incoming notes, messages, and emails. Match them to the right company, keep the buyer\'s exact words, and never edit approved deal fields on your own.',
                tools: ['Intake API', 'Manual Capture'],
              },
              extract: {
                category: 'Deal extraction',
                accent: 'violet',
                summary: 'Reads your notes and transcripts to suggest deal updates with exact quotes.',
                defaultInstructions: 'Read captured notes and voice transcripts, quote the buyer\'s exact lines, and suggest updates to amount, stage, close date, and next step for review.',
                tools: ['Debriefs', 'Voice', 'Playbook'],
              },
              followup: {
                category: 'Follow-up tracking',
                accent: 'sky',
                summary: 'Turns agreed next steps into dated reminders on Today and flags quiet deals.',
                defaultInstructions: 'Track overdue next steps, deals with no activity for over 10 days, and missing commitments. Surface clear reminders on Today without adding noise.',
                tools: ['Today', 'Deals', 'Snoozes'],
              },
              outreach: {
                category: 'Email drafts',
                accent: 'emerald',
                summary: 'Drafts customer follow-up emails from approved facts only, ready for your review.',
                defaultInstructions: 'Write customer follow-up emails using only approved deal facts. Never send automatically. Copy to clipboard only after someone reviews the draft.',
                tools: ['Approved facts', 'Clipboard handoff'],
              },
              sync: {
                category: 'CRM sync',
                accent: 'amber',
                summary: 'Prepares approved deal updates for HubSpot, Salesforce, or Zoho once connected.',
                defaultInstructions: 'Keep external CRM records in sync once the workspace owner connects a CRM. Every outbound update waits for approval.',
                tools: ['CRM (Not connected)'],
              },
            };
            const cards = Agents.DEFS.map(a => {
              const meta = metaByKey[a.key] || { category: 'Workspace agent', accent: 'violet', summary: a.role, defaultInstructions: a.role, tools: ['Workspace'] };
              const cfg = configs[a.key] || {};
              const own = runs.filter(r => r.agent === a.key);
              const needOwn = own.filter(r => r.status === 'approval' || r.status === 'attention');
              const wsAgentFlag = s.workspaceSettings?.agents?.[a.key];
              const paused = typeof wsAgentFlag === 'boolean' ? !wsAgentFlag : cfg.paused === true;
              const disconnected = a.key === 'sync';
              const statusKey = disconnected ? 'paused' : paused ? 'paused' : needOwn.length ? 'needs' : 'active';
              const statusLabel = disconnected ? 'Not connected' : paused ? 'Paused' : needOwn.length ? 'Needs attention' : 'Active';
              const statusTone = disconnected ? 'off' : paused ? 'warn' : needOwn.length ? 'danger' : 'ok';
              const instructions = typeof cfg.instructions === 'string' && cfg.instructions.trim() ? cfg.instructions : meta.defaultInstructions;
              const guardrail = a.key === 'outreach'
                ? 'Copy-only handoff. Pending or unapproved notes are never included in customer drafts.'
                : a.key === 'extract'
                ? 'Every suggestion waits in Review. Amounts at or above ' + this.money(KlozRules.policyOf(s).signoffAmount) + ' need Manager or Owner approval.'
                : 'Reads your notes only. Any update to a deal waits for your approval.';
              return {
                ...a,
                category: meta.category,
                accent: meta.accent,
                summary: meta.summary,
                defaultInstructions: meta.defaultInstructions,
                paused,
                disconnected,
                statusKey,
                statusLabel,
                statusTone,
                runsCount: String(own.length),
                needsCount: String(needOwn.length),
                lastRunLabel: own[0] ? fmt(own[0].when) : '—',
                tools: meta.tools,
                toolsSummary: meta.tools.length + (meta.tools.length === 1 ? ' tool connected' : ' tools connected'),
                instructions,
                guardrail,
                responseLength: cfg.responseLength || 'balanced',
                tone: cfg.tone || 'neutral',
                strictReview: cfg.strictReview !== false,
                ownRuns: own.slice(0, 12).map(view),
                hasOwnRuns: own.length > 0,
                openDetail: () => this.setState({
                  agentDetailKey: a.key,
                  agentDetailTab: 'instructions',
                  agentInstructionDraft: instructions,
                  agentInstructionDirty: false,
                  agentSettingsDrawerOpen: false,
                }),
              };
            });
            const visibleCards = cards.filter(c => {
              if (filter === 'needs' && c.statusKey !== 'needs') return false;
              if (filter === 'active' && c.statusKey !== 'active') return false;
              if (filter === 'paused' && c.statusKey !== 'paused') return false;
              if (q && !(c.name + ' ' + c.category + ' ' + c.summary + ' ' + c.instructions).toLowerCase().includes(q)) return false;
              return true;
            });
            const detail = cards.find(c => c.key === s.agentDetailKey) || null;
            const detailTab = s.agentDetailTab || 'instructions';
            const activeCount = cards.filter(c => c.statusKey === 'active' || c.statusKey === 'needs').length;
            const draftVal = detail ? (s.agentInstructionDirty ? s.agentInstructionDraft : detail.instructions) : '';
            const updateDetailConfig = patch => {
              if (!detail) return;
              const next = { ...(this.state.agentConfigs || {}), [detail.key]: { ...(this.state.agentConfigs?.[detail.key] || {}), ...patch } };
              this.setState({ agentConfigs: next });
            };
            return {
              agentsSubtitle: cards.length + ' agents · ' + activeCount + ' active · ' + needs.length + ' waiting for review',
              agentScreenTabs: [
                ['all', 'All agents'],
                ['needs', 'Needs you' + (needs.length ? ' · ' + needs.length : '')],
                ['active', 'Active'],
                ['paused', 'Paused']
              ].map(([k, label]) => ({ key: k, label, on: filter === k, pick: () => this.setState({ agentScreenFilter: k }) })),
              agentScreenQuery: s.agentScreenQuery || '',
              onAgentScreenQuery: e => this.setState({ agentScreenQuery: e.target.value }),
              agentScreenCards: visibleCards,
              hasAgentScreenCards: visibleCards.length > 0,
              hasAgentDetail: !!detail,
              agentDetail: detail || {},
              closeAgentDetail: () => this.setState({ agentDetailKey: '', agentSettingsDrawerOpen: false, agentInstructionDirty: false }),
              agentDetailTabs: [
                ['instructions', 'Instructions'],
                ['knowledge', 'Knowledge'],
                ['tools', 'Tools'],
                ['guardrails', 'Rules']
              ].map(([k, label]) => ({ key: k, label, on: detailTab === k, pick: () => this.setState({ agentDetailTab: k }) })),
              agentDetailIsInstructions: detailTab === 'instructions',
              agentDetailIsKnowledge: detailTab === 'knowledge',
              agentDetailIsTools: detailTab === 'tools',
              agentDetailIsGuardrails: detailTab === 'guardrails',
              // Editable Instructions
              agentInstructionDraft: draftVal,
              agentInstructionCharCount: draftVal.length + ' / 4,000',
              agentInstructionDirty: !!s.agentInstructionDirty,
              onAgentInstructionDraft: e => this.setState({ agentInstructionDraft: e.target.value.slice(0, 4000), agentInstructionDirty: true }),
              saveAgentInstructions: () => {
                if (!detail) return;
                const trimmed = (s.agentInstructionDraft || '').trim() || detail.defaultInstructions;
                updateDetailConfig({ instructions: trimmed });
                this.setState({ agentInstructionDraft: trimmed, agentInstructionDirty: false });
                this.flash(detail.name + ' instructions saved');
              },
              resetAgentInstructions: () => {
                if (!detail) return;
                updateDetailConfig({ instructions: detail.defaultInstructions });
                this.setState({ agentInstructionDraft: detail.defaultInstructions, agentInstructionDirty: false });
                this.flash('Reset to default instructions');
              },
              // In-context Agent Settings side drawer
              agentSettingsDrawerOpen: !!s.agentSettingsDrawerOpen,
              openAgentSettingsDrawer: () => this.setState({ agentSettingsDrawerOpen: true }),
              closeAgentSettingsDrawer: () => this.setState({ agentSettingsDrawerOpen: false }),
              agentDetailPaused: detail ? !!detail.paused : false,
              toggleAgentDetailPaused: async () => {
                if (!detail || detail.disconnected) return;
                if (this.myRole() !== 'owner') {
                  this.flash('Only the workspace owner can pause or resume agents.');
                  return;
                }
                const nextPaused = !detail.paused;
                const currentSettings = s.workspaceSettings || (typeof KdSettings !== 'undefined' ? KdSettings.defaultSettings() : { agents: { intake: true, extract: true, followup: true, outreach: true }, retentionDays: 90 });
                const nextAgents = { ...(currentSettings.agents || {}), [detail.key]: !nextPaused };
                updateDetailConfig({ paused: nextPaused });
                try {
                  if (typeof this.saveSettingsControl === 'function') {
                    await this.saveSettingsControl({ name: s.workspaceName, settings: { ...currentSettings, agents: nextAgents } });
                  }
                  this.flash(detail.name + (nextPaused ? ' paused' : ' activated'));
                } catch (err) {
                  updateDetailConfig({ paused: detail.paused });
                  this.flash(this.formatTypedError(err, 'Could not update agent status.'));
                }
              },
              agentLengthOptions: [['short','Short'],['balanced','Balanced'],['detailed','Detailed']].map(([k, label]) => ({
                key: k, label, on: (detail?.responseLength || 'balanced') === k,
                pick: () => updateDetailConfig({ responseLength: k })
              })),
              agentToneOptions: [['friendly','Friendly'],['neutral','Neutral'],['formal','Formal']].map(([k, label]) => ({
                key: k, label, on: (detail?.tone || 'neutral') === k,
                pick: () => updateDetailConfig({ tone: k })
              })),
              agentStrictReview: detail ? detail.strictReview !== false : true,
              toggleAgentStrictReview: () => {
                if (!detail) return;
                updateDetailConfig({ strictReview: !detail.strictReview });
              },
              openAgentsSettings: () => {
                if (detail) this.setState({ agentSettingsDrawerOpen: true });
                else this.go('settings', { settingsTab: 'agents' });
              },
              openAgentsCapture: () => this.go('capture'),
              openAgentsReview: () => this.go('queue'),
              openAgentsKnowledge: () => this.go('knowledge'),
            };
          })()
        };
      })(),
