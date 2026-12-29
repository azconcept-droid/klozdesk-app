//@ View: app shell, layout, auth form bindings, save status
      // shell
      showAuth: !s.signedIn, showApp: s.signedIn && !s.journeyGate, showJourney: s.signedIn && !!s.journeyGate,
      frameH: p.frameH ? p.frameH + 'px' : '100vh',
      pos: p.pin ? 'absolute' : 'fixed',
      appH: p.pinExpand ? 'auto' : (p.frameH ? p.frameH + 'px' : '100vh'),
      appMinH: p.pinExpand ? (p.frameH || 900) + 'px' : '0px',
      shellOv: p.pinExpand ? 'visible' : 'hidden',
      scrollOv: p.pinExpand ? 'visible' : 'auto',
      modalMaxH: p.pin ? 'none' : '56vh',
      ddMaxW: p.pin ? (p.frameW || 1440) - 32 + 'px' : 'calc(100vw - 32px)',
      isMobile, isTablet, narrow, wide: !isMobile,
      railStatic: !isMobile, navFull: !(s.sidebarCollapsed ?? false), navW: (s.sidebarCollapsed ?? false) ? '68px' : '236px',
      navCollapsed:!!(s.sidebarCollapsed ?? false),navCollapseLabel:(s.sidebarCollapsed ?? false) ? 'Expand sidebar' : 'Collapse sidebar',navCollapsePath:(s.sidebarCollapsed ?? false) ? 'm13 9 3 3-3 3' : 'm16 9-3 3 3 3',
      toggleSidebar:() => { const next=!(s.sidebarCollapsed ?? false); try {localStorage.setItem('kd-sidebar-collapsed',String(next));}catch{} this.setState({sidebarCollapsed:next}); },
      compactWorkspace:!isMobile && !!(s.sidebarCollapsed ?? false),
      mobileNav:navGroups.flatMap(g => g.items).slice(0,4).map(it => ({...it,current:it.id === activeNav ? 'page' : undefined})),
      mobileMoreCurrent:!['dashboard','pipeline','capture','queue'].includes(activeNav) ? 'page' : undefined,
      navDrawer: isMobile && s.navOpen,
      toggleNav: () => this.setState({ navOpen: !s.navOpen }),
      keepNavOpen: event => event.stopPropagation(),
      toggleRail: () => this.setState({ railOpen: !s.railOpen }),
      showRail: false, // PRD: no named-agent stream in the first release
      railW: narrow ? '300px' : '320px',
      toast: s.toast, personaChips, kpis: kpis, navGroups,
      authError:s.authError, authBusy:s.authBusy, authEmail:s.authEmail, authPassword:s.authPassword, authName:s.authName,
      onAuthEmail:e => this.setState({authEmail:e.target.value,authError:''}),
      onAuthPassword:e => this.setState({authPassword:e.target.value,authError:''}),
      onAuthName:e => this.setState({authName:e.target.value,authError:''}),
      saveStatus:!s.online ? 'Offline · changes kept on this device' : s.saveStatus,syncTone:!s.online ? 'offline' : s.saveError ? 'error' : s.saveStatus === 'Saved' ? 'ok' : 'busy',syncIcon:!s.online ? 'hgi-wifi-disconnected-01' : s.saveError ? 'hgi-alert-02' : s.saveStatus === 'Saved' ? 'hgi-cloud-saving-done-01' : 'hgi-cloud-upload',isOffline:!s.online,saveError:s.saveError,saveErrorCode:s.saveErrorCode || '',saveConflict:s.saveConflict,workspaceBlocked:s.workspaceBusy || !!s.saveError,workspaceBusy:s.workspaceBusy,
      ...(() => {
        const keyCount = Array.isArray(s.ingestKeys) ? s.ingestKeys.length : 0;
        if (!s.online) return { channelCoverageLabel: 'Offline · Sync paused until you reconnect', channelCoverageTone: 'warn' };
        if (s.ingestFailed) return { channelCoverageLabel: 'Channel status unavailable · Captured manually · Gmail & WhatsApp not connected', channelCoverageTone: 'muted' };
        if (keyCount > 0) return { channelCoverageLabel: 'Intake link active (' + keyCount + (keyCount === 1 ? ' key' : ' keys') + ') · Gmail & WhatsApp not connected', channelCoverageTone: 'ok' };
        return { channelCoverageLabel: 'Captured manually · Gmail & WhatsApp not connected', channelCoverageTone: 'muted' };
      })(),
      retrySave:() => this.saveWorkspace(),downloadWorkspace:() => this.downloadWorkspace(),reloadWorkspace:() => this.reloadWorkspace(),createError:s.createError,
      sidebarUsage: (() => {
        const liveCount = liveDeals.length;
        const pendingCount = livePending.length;
        const reviewedCount = Array.isArray(s.reviewHistory) ? s.reviewHistory.length : 0;
        const captureCount = Array.isArray(s.captures) ? s.captures.length : 0;
        const totalDecisions = reviewedCount + pendingCount;
        const pct = totalDecisions > 0 ? Math.round((reviewedCount / totalDecisions) * 100) : (liveCount > 0 ? 100 : 0);
        const filledTicks = Math.max(0, Math.min(10, Math.round(pct / 10)));
        const ticks = Array.from({ length: 10 }, (_, idx) => ({ filled: idx < filledTicks }));
        const billingSub = s.billing?.subscription;
        const plan = billingSub?.plan || s.billing?.plan;
        const planLabel = billingSub?.status === 'cancelled'
          ? 'Cancelled demo'
          : plan
            ? ({ free: 'Free demo', starter: 'Starter demo', growth: 'Growth demo' }[plan] || 'Demo')
            : (!s.online ? 'Offline' : (s.ingestKeys || []).length > 0 ? 'Intake on' : 'Manual');
        return {
          title: 'Workspace',
          badge: planLabel,
          primary: liveCount + (liveCount === 1 ? ' live deal' : ' live deals'),
          secondary: captureCount + (captureCount === 1 ? ' debrief' : ' debriefs'),
          pctLabel: totalDecisions > 0 ? pct + '% reviewed' : (liveCount > 0 ? 'Up to date' : 'Ready'),
          ticks,
          footLeft: pendingCount > 0 ? pendingCount + ' waiting review' : 'No pending review',
          ctaLabel: pendingCount > 0 ? 'Review' : ({ rep: 'Capture', manager: 'Deals', finance: 'ERP exports' }[this.journeyRole()] || 'Billing'),
          go: () => {
            if (pendingCount > 0) return this.go('queue');
            const r = this.journeyRole();
            if (r === 'rep') return this.go('capture');
            if (r === 'manager') return this.go('pipeline');
            if (r === 'finance') return this.go('integrations');
            return this.go('settings', { settingsTab: 'billing' });
          }
        };
      })(),
      unavailableAuth:() => this.setState({authError:'This provider is not connected. Use your email and password.'}),
