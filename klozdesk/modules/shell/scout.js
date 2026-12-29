// Kloza: Klozdesk's bottom-right conversational AI Deal Brain assistant.
// Read-only & grounded in workspace records; never silently approves facts or sends customer messages.
window.KdScout = function KdScout({ config: c }) {
  const R = window.React, h = R.createElement;
  const workspaceKey = (c.state && c.state.workspaceId) || 'demo';
  const chatsStorageKey = 'kd-kloza-chats:' + workspaceKey;
  const savedStorageKey = 'kd-kloza-saved:' + workspaceKey;

  const readJson = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  };
  const writeJson = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {/* optional */}
  };

  const [open, setOpen] = R.useState(false);
  const [expanded, setExpanded] = R.useState(false);
  const [lookup, setLookup] = R.useState(false);
  const [drawer, setDrawer] = R.useState(''); // '' | 'history' | 'saved' | 'scope'
  const [chats, setChats] = R.useState(() => readJson(chatsStorageKey, []));
  const [savedAnswers, setSavedAnswers] = R.useState(() => readJson(savedStorageKey, []));
  const [activeChatId, setActiveChatId] = R.useState('');
  const [draft, setDraft] = R.useState('');
  const [busy, setBusy] = R.useState(false);
  const [listening, setListening] = R.useState(false);
  const [copiedId, setCopiedId] = R.useState('');
  const [dismissedNudges, setDismissedNudges] = R.useState({});
  const [nudgeStatus, setNudgeStatus] = R.useState({});
  const [draftRecipients, setDraftRecipients] = R.useState({});
  const [draftOutcomes, setDraftOutcomes] = R.useState({}); // msgId -> 'HANDED_OFF' | 'KEPT_UNSENT'
  const openerRef = R.useRef(null);

  const triggerRef = R.useRef(null);
  const fabRef = R.useRef(null);
  const panelRef = R.useRef(null);
  const inputRef = R.useRef(null);
  const threadEndRef = R.useRef(null);
  const recognitionRef = R.useRef(null);

  const uid = R.useId();

  R.useEffect(() => {
    setChats(readJson(chatsStorageKey, []));
    setSavedAnswers(readJson(savedStorageKey, []));
    setActiveChatId('');
  }, [chatsStorageKey, savedStorageKey]);



  const summary = ScoutSearch.summary(c.state, c.today);
  const briefing = ScoutSearch.briefing(c.state, c.today);
  const userRole = c.role || (c.state && c.state.team && c.state.team.role) || 'owner';
  const nudges = typeof ScoutSearch.proactiveNudges === 'function'
    ? ScoutSearch.proactiveNudges(c.state, c.today, userRole).filter(n => !dismissedNudges[n.id])
    : [];
  const activeChat = chats.find(ch => ch.id === activeChatId) || null;

  const firstName = (() => {
    const raw = (c.state && c.state.user && c.state.user.name) || '';
    const clean = String(raw).trim().split(/\s+/)[0] || '';
    if (!clean || clean.includes('@')) return 'there';
    return clean;
  })();

  const greeting = (() => {
    const hr = new Date().getHours();
    const salutation = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    return firstName === 'there' ? salutation : salutation + ', ' + firstName;
  })();

  const statusLine = (() => {
    const parts = [summary.dealCount + ' active deal' + (summary.dealCount === 1 ? '' : 's')];
    if (summary.approvedTotal > 0) parts.push(summary.approvedLabel + ' approved');
    if (summary.signoffCount > 0) parts.push(summary.signoffCount + ' need sign-off');
    else if (summary.pendingCount > 0) parts.push(summary.pendingCount + ' awaiting review');
    return parts.join(' · ');
  })();

  const activeDealName = (() => {
    if (c.state && c.state.screen === 'deal' && c.state.dealId) {
      const found = [...(c.state.workspaceDeals || []), ...(typeof DEALS !== 'undefined' ? DEALS : [])].find(d => d.id === c.state.dealId);
      if (found && found.company) return found.company;
    }
    return '';
  })();

  const prompts = [
    { label: activeDealName ? 'Prep call: ' + activeDealName : 'Prep for call', query: activeDealName ? 'Build a concise pre-call battle card for ' + activeDealName + ' using approved facts, open risks, and our sales playbook.' : 'Build a pre-call battle card for my highest-priority active deal using approved facts, open risks, and our sales playbook.', icon: 'hgi-note-01', tone: 'purple' },
    { label: 'Needing sign-off', query: 'Which deals need sign-off?', icon: 'hgi-shield-01', tone: 'purple' },
    { label: 'Overdue follow-ups', query: 'Show overdue follow-ups', icon: 'hgi-alarm-clock', tone: 'rose' },
    { label: 'Drafts ready', query: 'Which email drafts are ready?', icon: 'hgi-mail-edit-01', tone: 'blue' },
    { label: 'Pipeline summary', query: 'Summarize my active pipeline', icon: 'hgi-chart-line-data-01', tone: 'emerald' }
  ];

  const icons = {
    Deal: 'hgi-agreement-01',
    Review: 'hgi-document-validation',
    'Sign-off': 'hgi-shield-01',
    Overdue: 'hgi-alarm-clock',
    'Email draft': 'hgi-mail-edit-01',
    'Captured evidence': 'hgi-note-01'
  };

  const close = R.useCallback((outside) => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {/* ignore */}
      recognitionRef.current = null;
      setListening(false);
    }
    setOpen(false);
    setDrawer('');
    if(outside!==true){
      setDraft('');
      (openerRef.current || triggerRef.current)?.focus();
    }
  }, []);

  R.useEffect(()=>{
    if(!open)return;
    const dismiss=e=>{
      if([panelRef,triggerRef,fabRef].some(ref=>ref.current?.contains(e.target)))return;
      if(e.target.closest?.('.kd-select-menu'))return;
      close(true);
    };
    document.addEventListener('pointerdown',dismiss,true);
    document.addEventListener('focusin',dismiss,true);
    return ()=>{
      document.removeEventListener('pointerdown',dismiss,true);
      document.removeEventListener('focusin',dismiss,true);
    };
  },[open,close]);

  const show = R.useCallback(event => {
    if(open){close();return;}
    openerRef.current = event?.currentTarget || document.activeElement;
    setLookup(event?.currentTarget !== fabRef.current);
    setOpen(true);
    setDrawer('');
  }, [open,close]);

  R.useEffect(() => {
    const onKey = e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!document.querySelector('.kd-guide-panel')) {
          if (open) close();
          else show();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close, show]);

  R.useEffect(() => {
    if (open && !drawer && (window.innerWidth>768 || openerRef.current!==fabRef.current)) {
      const t = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [open, activeChatId, drawer]);

  R.useEffect(() => {
    if (open && activeChat && threadEndRef.current && typeof threadEndRef.current.scrollIntoView === 'function') {
      threadEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, activeChat && activeChat.messages.length, busy]);

  const icon = name => h('i', { className: 'hgi-stroke ' + name, 'aria-hidden': true });

  const renderKlozaMark = compact => {
    if (typeof window !== 'undefined' && window.KdAgentAvatar) {
      return h(window.KdAgentAvatar, {
        agent: 'extract',
        preview: 'cloud',
        status: busy ? 'reading' : 'idle',
        identity: 'kloza-ai',
        compact: !!compact
      });
    }
    return h('svg', { viewBox: '0 0 24 24', width: compact ? 18 : 22, height: compact ? 18 : 22, fill: 'none', 'aria-hidden': true },
      h('path', { d: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z', fill: 'currentColor' }),
      h('circle', { cx: 18.5, cy: 5.5, r: 1.5, fill: 'currentColor', opacity: 0.7 })
    );
  };

  const openResult = result => {
    setOpen(false);
    setDraft('');
    if (result.target === 'review') c.review(result);
    else if (result.target === 'evidence') c.evidence(result.dealId);
    else if (result.target === 'outreach') c.outreach(result.dealId);
    else c.deal(result.dealId);
  };

  const formatTime = iso => {
    try {
      const d = new Date(iso);
      const now = new Date();
      if (d.toDateString() === now.toDateString()) {
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const sendMessage = async rawText => {
    const text = String(rawText != null ? rawText : draft).trim();
    if (!text || busy) return;

    setLookup(false);
    const nowIso = new Date().toISOString();
    const userMsg = { id: 'u-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), role: 'user', text, when: nowIso };
    const report = ScoutSearch.search(c.state, text, c.today, activeChat?.messages.filter(m => m.role === 'assistant').at(-1)?.results || []);
    const baseChatId = activeChat ? activeChat.id : 'chat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const historyTurns = activeChat
      ? activeChat.messages.slice(-6).map(m => ({ role: m.role, content: m.text }))
      : [];

    const updateChats = updater => {
      setChats(prev => {
        const next = updater(prev).slice(0, 24);
        writeJson(chatsStorageKey, next);
        return next;
      });
    };

    const title = text.length > 40 ? text.slice(0, 40).trim() + '…' : text;
    updateChats(prev => {
      const existing = prev.find(ch => ch.id === baseChatId);
      if (existing) {
        return [
          { ...existing, updatedAt: nowIso, messages: [...existing.messages, userMsg] },
          ...prev.filter(ch => ch.id !== baseChatId)
        ];
      }
      return [{ id: baseChatId, title, createdAt: nowIso, updatedAt: nowIso, messages: [userMsg] }, ...prev];
    });

    setActiveChatId(baseChatId);
    setDrawer('');
    setDraft('');

    let replyText = '';
    const canCallAi = Boolean(c.state && c.state.signedIn && typeof fetch === 'function');
    if (canCallAi && !['priority','summary','gaps','signoff','inline_draft'].includes(report.intent)) {
      setBusy(true);
      try {
        const res = await fetch('/api/kloza', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            workspaceId: c.state.workspaceId || undefined,
            message: text,
            history: historyTurns,
            contextSummary: ScoutSearch.aiContext(c.state, c.today)
          })
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload && typeof payload.reply === 'string' && payload.reply.trim()) {
            replyText = payload.reply.trim();
          }
        }
      } catch {
        // Graceful fallback to local grounded workspace response
      } finally {
        setBusy(false);
      }
    }

    if (!replyText) {
      replyText = report.answer + (report.intent === 'search' && !report.results.length ? '. Try a company name or a phrase from a captured debrief.' : '');
    }

    const assistantId = 'a-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const assistantMsg = {
      id: assistantId,
      role: 'assistant',
      text: replyText,
      when: new Date().toISOString(),
      question: text,
      intent: report.intent,
      results: report.results,
      ...(report.inlineDraft ? { inlineDraft: report.inlineDraft } : {})
    };

    updateChats(prev =>
      prev.map(ch =>
        ch.id === baseChatId
          ? { ...ch, updatedAt: assistantMsg.when, messages: [...ch.messages, assistantMsg] }
          : ch
      )
    );

  };

  const toggleSaveAnswer = msg => {
    setSavedAnswers(prev => {
      const exists = prev.some(item => item.id === msg.id);
      const next = exists
        ? prev.filter(item => item.id !== msg.id)
        : [{ id: msg.id, question: msg.question || 'Kloza answer', text: msg.text, when: msg.when, results: msg.results || [] }, ...prev].slice(0, 30);
      writeJson(savedStorageKey, next);
      return next;
    });
  };

  const deleteChat = (id, ev) => {
    ev.stopPropagation();
    setChats(prev => {
      const next = prev.filter(ch => ch.id !== id);
      writeJson(chatsStorageKey, next);
      return next;
    });
    if (activeChatId === id) setActiveChatId('');
  };

  const copyText = (id, text) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(cur => (cur === id ? '' : cur)), 1600);
  };

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {/* ignore */}
      recognitionRef.current = null;
      setListening(false);
      return;
    }
    const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      inputRef.current?.focus();
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-NG';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = event => {
        const spoken = event.results?.[0]?.[0]?.transcript || '';
        if (spoken.trim()) setDraft(prev => (prev ? prev + ' ' + spoken.trim() : spoken.trim()));
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => { setListening(false); recognitionRef.current = null; };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const onDialogKeyDown = e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (drawer) setDrawer('');
      else close();
    }
  };

  const onComposerKeyDown = e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const runNudgeAction = async (nudge, action) => {
    if (!action) return;
    if (action.kind === 'dismiss') {
      setDismissedNudges(prev => ({ ...prev, [nudge.id]: true }));
      return;
    }
    if (action.kind === 'open_deal') {
      setOpen(false);
      c.deal(action.dealId);
      return;
    }
    if (action.kind === 'open_review') {
      setOpen(false);
      c.reviewAll ? c.reviewAll() : c.deal(action.dealId);
      return;
    }
    if (action.kind === 'ack_handover') {
      if (typeof c.acknowledgeHandover === 'function') {
        setNudgeStatus(prev => ({ ...prev, [nudge.id]: 'Acknowledging…' }));
        const ok = await c.acknowledgeHandover(action.dealId);
        if (ok) {
          setNudgeStatus(prev => ({ ...prev, [nudge.id]: 'Handover acknowledged' }));
          setTimeout(() => setDismissedNudges(prev => ({ ...prev, [nudge.id]: true })), 900);
        } else {
          setNudgeStatus(prev => ({ ...prev, [nudge.id]: 'Could not acknowledge right now' }));
        }
      } else {
        setOpen(false);
        c.deal(action.dealId);
      }
      return;
    }
    if (action.kind === 'snooze_7d') {
      if (typeof c.snoozeRisk === 'function') {
        const until = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
        setNudgeStatus(prev => ({ ...prev, [nudge.id]: 'Snoozing…' }));
        const ok = await c.snoozeRisk(action.dealId, action.signalType || 'silent_stall', until, 'Snoozed 7 days via Ask Kloza');
        if (ok) {
          setNudgeStatus(prev => ({ ...prev, [nudge.id]: 'Snoozed until ' + until }));
          setTimeout(() => setDismissedNudges(prev => ({ ...prev, [nudge.id]: true })), 900);
        } else {
          setNudgeStatus(prev => ({ ...prev, [nudge.id]: 'Could not snooze right now' }));
        }
      } else {
        setOpen(false);
        c.deal(action.dealId);
      }
      return;
    }
    if (action.kind === 'draft_inline') {
      sendMessage('Draft follow-up email for ' + nudge.company);
    }
  };

  const copyInlineDraft = async (msg, inlineDraft) => {
    const toVal = (draftRecipients[msg.id] !== undefined ? draftRecipients[msg.id] : inlineDraft.to || '').trim();
    const liveDraft = typeof ScoutSearch.buildInlineDraft === 'function'
      ? ScoutSearch.buildInlineDraft(c.state, inlineDraft.dealId, { to: toVal })
      : { ...inlineDraft, to: toVal };
    if (!liveDraft.recipientOk || liveDraft.empty) return;
    const full = 'To: ' + liveDraft.to + '\nSubject: ' + liveDraft.subject + '\n\n' + liveDraft.body;
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(full); } catch {/* ignore */}
    }
    if (typeof c.recordOutboundCopy === 'function') {
      await c.recordOutboundCopy(liveDraft.dealId, liveDraft);
    }
    setDraftOutcomes(prev => ({ ...prev, [msg.id]: 'HANDED_OFF' }));
  };

  const renderInlineDraftCard = (msg, inlineDraft) => {
    const toVal = draftRecipients[msg.id] !== undefined ? draftRecipients[msg.id] : (inlineDraft.to || '');
    const liveDraft = typeof ScoutSearch.buildInlineDraft === 'function'
      ? ScoutSearch.buildInlineDraft(c.state, inlineDraft.dealId, { to: toVal })
      : { ...inlineDraft, to: toVal };
    const outcome = draftOutcomes[msg.id] || '';
    const stateLabel = outcome === 'HANDED_OFF' ? 'HANDED_OFF · Copied (not confirmed sent)' : liveDraft.blueprintState;
    const canCopy = !liveDraft.empty && liveDraft.recipientOk && outcome !== 'HANDED_OFF';
    return h(
      'div',
      { className: 'kd-kloza-inline-draft', 'aria-label': 'Inline email draft preview' },
      h(
        'div',
        { className: 'kd-kloza-draft-head' },
        h('strong', null, liveDraft.company + ' · Follow-up draft'),
        h('span', { className: 'kd-kloza-card-kind kd-kloza-bp-' + (outcome === 'HANDED_OFF' ? 'muted' : liveDraft.blueprintTone || 'muted') }, stateLabel)
      ),
      !liveDraft.empty
        ? h(
            R.Fragment,
            null,
            h(
              'label',
              { className: 'kd-kloza-draft-to' },
              h('span', null, 'To'),
              h('input', {
                type: 'email',
                'aria-label': 'Draft recipient email',
                placeholder: 'buyer@company.com',
                value: toVal,
                onChange: e => setDraftRecipients(prev => ({ ...prev, [msg.id]: e.target.value }))
              })
            ),
            h('div', { className: 'kd-kloza-draft-subj' }, h('span', null, 'Subject'), ' ', liveDraft.subject),
            h('pre', { className: 'kd-kloza-draft-body' }, liveDraft.body),
            outcome === 'HANDED_OFF'
              ? h('p', { className: 'kd-kloza-draft-note' }, 'Copied to clipboard (HANDED_OFF). Paste into your mail app to send — Klozdesk never auto-sends.')
              : outcome === 'KEPT_UNSENT'
                ? h('p', { className: 'kd-kloza-draft-note' }, 'Nothing has been sent yet. You can edit or send this anytime from the Deal Room.')
                : h(
                    'div',
                    { className: 'kd-kloza-decision-stack' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'kd-kloza-decision-btn is-primary',
                        disabled: !canCopy,
                        onClick: () => copyInlineDraft(msg, inlineDraft)
                      },
                      icon('hgi-copy-01'),
                      canCopy ? 'Copy email (HANDED_OFF)' : 'Add valid recipient to copy'
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'kd-kloza-decision-btn',
                        onClick: () => setDraftOutcomes(prev => ({ ...prev, [msg.id]: 'KEPT_UNSENT' }))
                      },
                      'Keep unsent'
                    )
                  )
          )
        : h(
            'div',
            { className: 'kd-kloza-decision-stack' },
            h(
              'button',
              {
                type: 'button',
                className: 'kd-kloza-decision-btn is-primary',
                onClick: () => { setOpen(false); c.reviewAll ? c.reviewAll() : c.deal(liveDraft.dealId); }
              },
              'Open Review to approve facts'
            )
          )
    );
  };

  const renderMessageText = text =>
    String(text || '')
      .split(/\n{2,}/)
      .map((para, idx) => h('p', { key: idx, className: 'kd-kloza-para' }, para));

  const renderResultCard = result =>
    h(
      'button',
      {
        type: 'button',
        key: result.id,
        className: 'kd-kloza-card',
        onClick: () => openResult(result)
      },
      h('span', { className: 'kd-kloza-card-icon' }, icon(icons[result.kind] || 'hgi-search-01')),
      h(
        'span',
        { className: 'kd-kloza-card-body' },
        h(
          'span',
          { className: 'kd-kloza-card-top' },
          h('span', { className: 'kd-kloza-card-title' }, result.title),
          h('span', { className: 'kd-kloza-card-kind' }, result.kind)
        ),
        h('span', { className: 'kd-kloza-card-detail' }, result.detail),
        result.quote && result.target !== 'review' && !String(result.detail || '').includes(result.quote)
          ? h('span', { className: 'kd-kloza-card-quote' }, '“' + (result.quote.length > 96 ? result.quote.slice(0, 96) + '…' : result.quote) + '”')
          : null
      ),
      h('span', { className: 'kd-kloza-card-arrow' }, result.target === 'review' ? 'Review ' : '', icon('hgi-arrow-right-01'))
    );

  // Cursor-tracking eye gaze + pointer sheen on the floating Kloza launcher (zero re-renders)
  R.useEffect(() => {
    if (open) return;
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const onMove = (e) => {
      const btn = fabRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const cx = rect.left + 22;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const maxShift = 2.2;
      const factor = Math.min(1, dist / 260);
      btn.style.setProperty('--kx', ((dx / dist) * maxShift * factor).toFixed(2) + 'px');
      btn.style.setProperty('--ky', ((dy / dist) * maxShift * factor).toFixed(2) + 'px');
      btn.style.setProperty('--mx', (e.clientX - rect.left).toFixed(1) + 'px');
      btn.style.setProperty('--my', (e.clientY - rect.top).toFixed(1) + 'px');
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [open]);

  const renderLiveKlozaAvatar = () =>
    h(
      'span',
      { className: 'kd-kloza-orb', 'aria-hidden': true },
      h(
        'svg',
        { className: 'kd-kloza-svg', viewBox: '0 0 32 32', width: 32, height: 32, fill: 'none' },
        h(
          'defs',
          null,
          h(
            'linearGradient',
            { id: 'kd-kloza-body-' + uid, x1: '6', y1: '6', x2: '26', y2: '26', gradientUnits: 'userSpaceOnUse' },
            h('stop', { offset: '0%', stopColor: '#9D7BFF' }),
            h('stop', { offset: '55%', stopColor: '#6D42F0' }),
            h('stop', { offset: '100%', stopColor: '#3B218C' })
          ),
          h(
            'radialGradient',
            { id: 'kd-kloza-glow-' + uid, cx: '50%', cy: '35%', r: '60%' },
            h('stop', { offset: '0%', stopColor: '#FFFFFF', stopOpacity: '0.35' }),
            h('stop', { offset: '100%', stopColor: '#FFFFFF', stopOpacity: '0' })
          )
        ),
        // Custom sculpted Kloza silhouette
        h('path', {
          d: 'M10.5 23.5h11.2c3.2 0 5.3-2 5.3-4.9 0-2.5-1.7-4.4-4.1-4.8-.6-3.7-3.4-6.3-7.1-6.3-3.5 0-6.3 2.3-7 5.7-2.4.4-4.3 2.3-4.3 5 0 3.1 2.4 5.3 6 5.3Z',
          fill: 'url(#kd-kloza-body-' + uid + ')',
          stroke: 'rgba(255,255,255,0.28)',
          strokeWidth: '0.9'
        }),
        h('path', {
          d: 'M10.5 23.5h11.2c3.2 0 5.3-2 5.3-4.9 0-2.5-1.7-4.4-4.1-4.8-.6-3.7-3.4-6.3-7.1-6.3-3.5 0-6.3 2.3-7 5.7-2.4.4-4.3 2.3-4.3 5 0 3.1 2.4 5.3 6 5.3Z',
          fill: 'url(#kd-kloza-glow-' + uid + ')'
        }),
        // Interactive cursor-tracking & blinking eyes
        h(
          'g',
          { className: 'kd-kloza-eyes' },
          h('rect', { className: 'kd-kloza-eye', x: '12.4', y: '15', width: '2.3', height: '4.2', rx: '1.15', fill: '#FFFFFF' }),
          h('rect', { className: 'kd-kloza-eye', x: '17.4', y: '15', width: '2.3', height: '4.2', rx: '1.15', fill: '#FFFFFF' })
        )
      )
    );

  // Floating Bottom-Right Launcher Button
  const fabNode =
    typeof document !== 'undefined' && window.ReactDOM && window.ReactDOM.createPortal
      ? window.ReactDOM.createPortal(
          h(
            'button',
            {
              type: 'button',
              ref: fabRef,
              className: 'kd-kloza-fab' + (open ? ' is-hidden' : '') + (summary.signoffCount > 0 ? ' has-alerts' : ''),
              'aria-label': 'Ask Kloza AI assistant',
              'aria-haspopup': 'dialog',
              'aria-expanded': open,
              onClick: show
            },
            h('span', { className: 'kd-kloza-fab-sheen', 'aria-hidden': true }),
            renderLiveKlozaAvatar(),
            h('span', { className: 'kd-kloza-fab-label' }, 'Ask Kloza'),
            summary.signoffCount > 0
              ? h('span', { className: 'kd-kloza-fab-badge', 'aria-hidden': true }, String(summary.signoffCount))
              : h('kbd', { className: 'kd-kloza-fab-kbd', 'aria-hidden': true }, '⌘K')
          ),
          document.body
        )
      : null;

  // Anchored Bottom-Right AI Chatbot Panel
  const panelNode =
    open && typeof document !== 'undefined' && window.ReactDOM && window.ReactDOM.createPortal
      ? window.ReactDOM.createPortal(
          h(
            'section',
            {
              ref: panelRef,
              className: 'kd-kloza-panel' + (expanded ? ' is-expanded' : ''),
              role: 'dialog',
              'aria-modal': false,
              'aria-labelledby': uid + '-title',
              onKeyDown: onDialogKeyDown
            },
            // Clean 1-row Chatbot Header
            h(
              'header',
              { className: 'kd-kloza-topbar' },
              h(
                'div',
                { className: 'kd-kloza-brand' },
                h('span', { className: 'kd-kloza-brand-avatar' }, renderKlozaMark(true)),
                h(
                  'div',
                  { className: 'kd-kloza-brand-text' },
                  h('h2', { id: uid + '-title' }, 'Ask Kloza'),
                  h('span', null, (c.state.workspaceName || 'Workspace') + ' · ' + (activeChat ? activeChat.title : 'Read-only'))
                )
              ),
              h(
                'div',
                { className: 'kd-kloza-nav-btns' },
                activeChat || drawer
                  ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'kd-kloza-icon-btn',
                        title: 'New chat',
                        'aria-label': 'New chat',
                        onClick: () => { setActiveChatId(''); setDrawer(''); setDraft(''); setTimeout(() => inputRef.current?.focus(), 20); }
                      },
                      icon('hgi-plus-sign')
                    )
                  : null,
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'kd-kloza-icon-btn' + (drawer === 'scope' ? ' is-active' : ''),
                    title: 'Where Kloza works',
                    'aria-label': 'Where Kloza works',
                    'aria-pressed': drawer === 'scope',
                    onClick: () => setDrawer(d => (d === 'scope' ? '' : 'scope'))
                  },
                  icon('hgi-shield-01')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'kd-kloza-icon-btn' + (drawer === 'history' ? ' is-active' : ''),
                    title: 'Chat history & saved answers',
                    'aria-label': 'Chat history',
                    'aria-pressed': drawer === 'history',
                    onClick: () => setDrawer(d => (d === 'history' || d === 'saved' ? '' : 'history'))
                  },
                  icon('hgi-time-quarter-pass')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'kd-kloza-icon-btn kd-kloza-expand-btn',
                    title: expanded ? 'Compact view' : 'Expand view',
                    'aria-label': expanded ? 'Compact Kloza window' : 'Expand Kloza window',
                    onClick: () => setExpanded(v => !v)
                  },
                  icon(expanded ? 'hgi-arrow-shrink-02' : 'hgi-arrow-expand-02')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'kd-kloza-icon-btn',
                    title: 'Minimize (Esc)',
                    'aria-label': 'Close Kloza',
                    onClick: close
                  },
                  icon('hgi-cancel-01')
                )
              )
            ),

            // Body: either Slide-Over Scope/History/Saved Drawer OR Chat Feed
            drawer === 'scope'
              ? h(
                  'div',
                  { className: 'kd-kloza-drawer', 'aria-label': 'Where Kloza works' },
                  h(
                    'div',
                    { className: 'kd-kloza-scope-head' },
                    h('h3', null, 'Where Kloza can work'),
                    h('p', null, 'Kloza only reads your approved workspace records and captured debriefs. Nothing is ever approved or sent without your click.')
                  ),
                  h(
                    'div',
                    { className: 'kd-kloza-scope-card' },
                    h(
                      'div',
                      { className: 'kd-kloza-scope-row' },
                      h('span', { className: 'kd-kloza-card-icon' }, icon('hgi-agreement-01')),
                      h('div', { className: 'kd-kloza-scope-copy' }, h('strong', null, 'Workspace deals & approved facts'), h('span', null, 'Read-only grounding · role: ' + userRole)),
                      h('span', { className: 'kd-kloza-scope-badge is-on' }, 'Active')
                    ),
                    h(
                      'div',
                      { className: 'kd-kloza-scope-row' },
                      h('span', { className: 'kd-kloza-card-icon' }, icon('hgi-inbox')),
                      h('div', { className: 'kd-kloza-scope-copy' }, h('strong', null, 'Inbound intake link'), h('span', null, (c.state.ingestKeys || []).length > 0 ? (c.state.ingestKeys.length + ' active intake key' + (c.state.ingestKeys.length === 1 ? '' : 's')) : 'Captured manually · no intake keys yet')),
                      h('span', { className: 'kd-kloza-scope-badge' + ((c.state.ingestKeys || []).length > 0 ? ' is-on' : '') }, (c.state.ingestKeys || []).length > 0 ? 'Active' : 'Manual')
                    ),
                    h(
                      'div',
                      { className: 'kd-kloza-scope-row' },
                      h('span', { className: 'kd-kloza-card-icon' }, icon('hgi-mail-01')),
                      h('div', { className: 'kd-kloza-scope-copy' }, h('strong', null, 'Gmail & WhatsApp sync'), h('span', null, 'Not connected · silence signals rely on captured debriefs')),
                      h('span', { className: 'kd-kloza-scope-badge' }, 'Off')
                    ),
                    h(
                      'div',
                      { className: 'kd-kloza-scope-row' },
                      h('span', { className: 'kd-kloza-card-icon' }, icon('hgi-mail-edit-01')),
                      h('div', { className: 'kd-kloza-scope-copy' }, h('strong', null, 'Customer outreach'), h('span', null, 'Copy-only (HANDED_OFF) · never auto-sends')),
                      h('span', { className: 'kd-kloza-scope-badge is-on' }, 'Guarded')
                    )
                  ),
                  c.integrations
                    ? h(
                        'button',
                        { type: 'button', className: 'kd-kloza-decision-btn is-primary', onClick: () => { setOpen(false); c.integrations(); } },
                        'Manage sources in Integrations →'
                      )
                    : null
                )
              : drawer
              ? h(
                  'div',
                  { className: 'kd-kloza-drawer' },
                  h(
                    'div',
                    { className: 'kd-kloza-drawer-tabs', role: 'tablist', 'aria-label': 'Saved and recent chats' },
                    h(
                      'button',
                      { type: 'button', role: 'tab', 'aria-selected': drawer === 'history', className: 'kd-kloza-pill-tab' + (drawer === 'history' ? ' is-active' : ''), onClick: () => setDrawer('history') },
                      'Recent chats (' + chats.length + ')'
                    ),
                    h(
                      'button',
                      { type: 'button', role: 'tab', 'aria-selected': drawer === 'saved', className: 'kd-kloza-pill-tab' + (drawer === 'saved' ? ' is-active' : ''), onClick: () => setDrawer('saved') },
                      'Saved (' + savedAnswers.length + ')'
                    )
                  ),
                  drawer === 'history'
                    ? chats.length
                      ? h(
                          'div',
                          { className: 'kd-kloza-drawer-list' },
                          chats.map(ch =>
                            h(
                              'div',
                              { key: ch.id, className: 'kd-kloza-hist-row' + (ch.id === activeChatId ? ' is-active' : '') },
                              h(
                                'button',
                                {
                                  type: 'button',
                                  className: 'kd-kloza-hist-open',
                                  onClick: () => { setActiveChatId(ch.id); setDrawer(''); }
                                },
                                h('strong', null, ch.title),
                                h('span', null, formatTime(ch.updatedAt || ch.createdAt) + ' · ' + ch.messages.length + ' msgs')
                              ),
                              h(
                                'button',
                                { type: 'button', className: 'kd-kloza-icon-btn', 'aria-label': 'Delete chat', onClick: ev => deleteChat(ch.id, ev) },
                                icon('hgi-delete-02')
                              )
                            )
                          )
                        )
                      : h('p', { className: 'kd-kloza-empty' }, h('span', {className:'kd-art kd-art-capture kd-art-small','aria-hidden':true}), 'No past conversations yet. Ask Kloza a question below to start.')
                    : savedAnswers.length
                      ? h(
                          'div',
                          { className: 'kd-kloza-drawer-list' },
                          savedAnswers.map(item =>
                            h(
                              'article',
                              { key: item.id, className: 'kd-kloza-saved-item' },
                              h(
                                'div',
                                { className: 'kd-kloza-saved-top' },
                                h('strong', null, item.question),
                                h('button', { type: 'button', className: 'kd-kloza-icon-btn', 'aria-label': 'Remove saved answer', onClick: () => toggleSaveAnswer(item) }, icon('hgi-cancel-01'))
                              ),
                              h('div', { className: 'kd-kloza-saved-body' }, renderMessageText(item.text)),
                              item.results && item.results.length
                                ? h('div', { className: 'kd-kloza-card-list', role: 'group' }, item.results.slice(0, 2).map(renderResultCard))
                                : null
                            )
                          )
                        )
                      : h('p', { className: 'kd-kloza-empty' }, 'Tap “Save answer” under any Kloza reply to bookmark key deal insights here.')
                )
              : lookup && draft.trim()
                ? h('div', { className: 'kd-kloza-feed' },
                    h('p', { className: 'kd-kloza-status' }, 'Workspace matches'),
                    ScoutSearch.search(c.state, draft, c.today).results.slice(0, 5).map(renderResultCard),
                    h('button', { type: 'button', className: 'kd-kloza-chip', disabled: busy, onClick: () => sendMessage() }, 'Ask Kloza about this'))
              : !activeChat
                ? // CLEAN CONVERSATIONAL WELCOME FEED
                  h(
                    'div',
                    { className: 'kd-kloza-feed is-welcome' },
                    h(
                      'div',
                      { className: 'kd-kloza-hero' },
                      h('span', { className: 'kd-art kd-art-welcome', 'aria-hidden': true }),
                      h('h3', { className: 'kd-kloza-greeting' }, greeting),
                      h('p', { className: 'kd-kloza-status' }, statusLine)
                    ),
                    nudges.length
                      ? h(
                          'section',
                          { className: 'kd-kloza-nudges', 'aria-label': 'Proactive deal nudges' },
                          nudges.map(nudge =>
                            h(
                              'article',
                              { key: nudge.id, className: 'kd-kloza-nudge' },
                              h('p', { className: 'kd-kloza-nudge-msg' }, nudge.message),
                              nudge.citation
                                ? h(
                                    'button',
                                    { type: 'button', className: 'kd-kloza-cite', onClick: () => { setOpen(false); c.evidence(nudge.dealId); } },
                                    icon('hgi-note-01'),
                                    'Source (' + nudge.citation.label + '): “' + (nudge.citation.quote.length > 72 ? nudge.citation.quote.slice(0, 72) + '…' : nudge.citation.quote) + '”'
                                  )
                                : null,
                              nudgeStatus[nudge.id]
                                ? h('p', { className: 'kd-kloza-draft-note' }, nudgeStatus[nudge.id])
                                : h(
                                    'div',
                                    { className: 'kd-kloza-decision-stack' },
                                    h(
                                      'button',
                                      { type: 'button', className: 'kd-kloza-decision-btn is-primary', onClick: () => runNudgeAction(nudge, nudge.primaryAction) },
                                      nudge.primaryAction.label
                                    ),
                                    h(
                                      'button',
                                      { type: 'button', className: 'kd-kloza-decision-btn', onClick: () => runNudgeAction(nudge, nudge.secondaryAction) },
                                      nudge.secondaryAction.label
                                    )
                                  )
                            )
                          )
                        )
                      : null,
                    briefing.length
                      ? h(
                          'section',
                          { className: 'kd-kloza-briefing', 'aria-label': "Today's briefing" },
                          h(
                            'div',
                            { className: 'kd-kloza-briefing-head' },
                            h('span', { className: 'kd-kloza-briefing-title' }, icon('hgi-sparkles'), "TODAY'S BRIEFING"),
                            h('span', { className: 'kd-kloza-briefing-count' }, briefing.length + ' priorit' + (briefing.length === 1 ? 'y' : 'ies'))
                          ),
                          briefing.map(item =>
                            h(
                              'button',
                              {
                                type: 'button',
                                key: item.id,
                                className: 'kd-kloza-brief-item',
                                onClick: () => openResult(item.result)
                              },
                              h('span', { className: 'kd-kloza-brief-num tone-' + item.tone }, String(item.rank)),
                              h(
                                'span',
                                { className: 'kd-kloza-brief-copy' },
                                h('strong', null, item.title),
                                h('span', null, item.subtitle)
                              ),
                              h('span', { className: 'kd-kloza-brief-cta' }, item.actionLabel, ' →')
                            )
                          )
                        )
                      : null,
                    h(
                      'div',
                      { className: 'kd-kloza-starters', 'aria-label': 'Suggested questions' },
                      prompts.map(p =>
                        h(
                          'button',
                          {
                            type: 'button',
                            key: p.label,
                            className: 'kd-kloza-chip tone-' + p.tone,
                            onClick: () => sendMessage(p.query)
                          },
                          icon(p.icon),
                          p.label
                        )
                      )
                    )
                  )
                : // ACTIVE MULTI-TURN CHAT FEED
                  h(
                    'div',
                    { className: 'kd-kloza-feed', role: 'log', 'aria-live': 'polite' },
                    activeChat.messages.map(msg => {
                      const shownText = msg.text;
                      return msg.role === 'user'
                        ? h(
                            'div',
                            { key: msg.id, className: 'kd-kloza-turn is-user' },
                            h('div', { className: 'kd-kloza-user-bubble' }, msg.text)
                          )
                        : h(
                            'div',
                            { key: msg.id, className: 'kd-kloza-turn is-assistant' },
                            h('span', { className: 'kd-kloza-bot-avatar' }, renderKlozaMark(true)),
                            h(
                              'div',
                              { className: 'kd-kloza-bot-body' },
                              h('div', { className: 'kd-kloza-bot-prose' }, renderMessageText(shownText)),
                              msg.inlineDraft ? renderInlineDraftCard(msg, msg.inlineDraft) : null,
                              msg.results && msg.results.length
                                ? h('div', { className: 'kd-kloza-card-list', role: 'group', 'aria-label': 'Workspace records' }, msg.results.slice(0, 3).map(renderResultCard), msg.results.length > 3 && h('details', null, h('summary', { className: 'kd-kloza-act-btn' }, 'Show ' + (msg.results.length - 3) + ' more records'), msg.results.slice(3).map(renderResultCard)))
                                : null,
                              msg === activeChat.messages.at(-1) && !busy && ((msg.intent === 'signoff' && msg.results?.length) || msg.intent === 'summary') ? h('button', { type: 'button', className: 'kd-kloza-chip', onClick: () => sendMessage(msg.intent === 'summary' ? 'Show missing next steps' : 'Which of those should I review first, and why?') }, msg.intent === 'summary' ? 'Show missing next steps' : 'Which should I review first?') : null,
                              h(
                                'div',
                                { className: 'kd-kloza-turn-actions' },
                                h(
                                  'button',
                                  {
                                    type: 'button',
                                    className: 'kd-kloza-act-btn' + (savedAnswers.some(s => s.id === msg.id) ? ' is-saved' : ''),
                                    onClick: () => toggleSaveAnswer(msg)
                                  },
                                  icon('hgi-bookmark-02'),
                                  savedAnswers.some(s => s.id === msg.id) ? 'Saved' : 'Save answer'
                                ),
                                h(
                                  'button',
                                  { type: 'button', className: 'kd-kloza-act-btn', onClick: () => copyText(msg.id, msg.text) },
                                  icon('hgi-copy-01'),
                                  copiedId === msg.id ? 'Copied' : 'Copy'
                                )
                              )
                            )
                          );
                    }),
                    busy
                      ? h(
                          'div',
                          { className: 'kd-kloza-turn is-assistant' },
                          h('span', { className: 'kd-art kd-art-analysing kd-art-mini kd-art-working', 'aria-hidden': true }),
                          h(
                            'div',
                            { className: 'kd-kloza-typing' },
                            h('span', { className: 'kd-kloza-dots', 'aria-hidden': true }, h('i'), h('i'), h('i')),
                            h('span', null, 'Checking workspace…')
                          )
                        )
                      : null,
                    h('div', { ref: threadEndRef })
                  ),

            // Always-Pinned Bottom Chat Composer
            !drawer
              ? h(
                  'footer',
                  { className: 'kd-kloza-dock' },
                  h(
                    'div',
                    { className: 'kd-kloza-composer' },
                    h('textarea', {
                      ref: inputRef,
                      rows: 1,
                      'aria-label': 'Ask Kloza',
                      placeholder: lookup ? 'Find a record or ask a question…' : 'Ask about deals, evidence or next steps…',
                      value: draft,
                      disabled: busy,
                      onChange: e => setDraft(e.target.value),
                      onKeyDown: onComposerKeyDown
                    }),
                    h(
                      'div',
                      { className: 'kd-kloza-composer-tools' },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'kd-kloza-mic' + (listening ? ' is-listening' : ''),
                          'aria-label': listening ? 'Stop voice input' : 'Speak to Kloza',
                          title: listening ? 'Listening… click to stop' : 'Voice input',
                          onClick: toggleVoiceInput
                        },
                        icon('hgi-mic-01')
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'kd-kloza-send',
                          'aria-label': 'Send message to Kloza',
                          disabled: busy || !draft.trim(),
                          onClick: () => sendMessage()
                        },
                        icon('hgi-arrow-up-02')
                      )
                    )
                  )
                )
              : null
          ),
          document.body
        )
      : null;

  return h(
    R.Fragment,
    null,
    h(
      'button',
      {
        type: 'button',
        ref: triggerRef,
        className: 'kd-scout-trigger',
        'aria-label': 'Ask Kloza or search workspace',
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        onClick: show
      },
      icon('hgi-search-01'),
      h('span',{className:'day-kloza', 'aria-hidden':true},renderKlozaMark(true)),
      h('span', null, 'Search or ask Kloza…'),
      h('kbd', null, '⌘K')
    ),
    fabNode,
    panelNode
  );
};
