//@ Connection watch and on-device debrief drafts for reps on site
  watchMobileViewport() {
    const viewport=window.visualViewport, root=document.documentElement;
    let frame,timer;
    const align=()=>{
      const field=document.activeElement;
      const editing=field?.matches('input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]');
      const keyboard=viewport&&window.innerHeight-viewport.height>100&&viewport.scale<=1.05;
      root.classList.toggle('kd-keyboard',!!keyboard);
      root.classList.toggle('kd-typing',!!(editing&&window.innerWidth<=900));
      root.style.setProperty('--kd-view-height',keyboard?viewport.height+'px':'100dvh');
      root.style.setProperty('--kd-view-top',keyboard?viewport.offsetTop+'px':'0px');
      if(!editing||window.innerWidth>900)return;
      const box=field.getBoundingClientRect(),top=viewport?.offsetTop||0;
      if(box.bottom>top+(viewport?.height||window.innerHeight)-36||box.top<top+60)
        field.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    };
    const sync=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(align)};
    const focus=()=>{sync();clearTimeout(timer);timer=setTimeout(sync,350)};
    viewport?.addEventListener('resize',sync);
    document.addEventListener('focusin',focus);
    document.addEventListener('focusout',focus);
    return ()=>{
      viewport?.removeEventListener('resize',sync);
      document.removeEventListener('focusin',focus);
      document.removeEventListener('focusout',focus);
      cancelAnimationFrame(frame);clearTimeout(timer);
      root.classList.remove('kd-typing','kd-keyboard');
    };
  }
  watchConnection() {
    const onOffline = () => {
      this.setState({online:false});
    };
    const onOnline = () => {
      this._offlineDraftToast=false;this.setState({online:true});
      if (this.state.saveError && !this.state.saveConflict) this.saveWorkspace();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false && !this.state.online) {
        onOnline();
      }
    };
    this._onOnline = onOnline;
    this._onOffline = onOffline;
    this._onVisible = onVisible;
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    // Start optimistic on boot; any real offline event flips online=false, and any successful API request heals online=true.
    this.setState({online:true});
  }
  unwatchConnection() {
    if (this._onOnline) window.removeEventListener('online', this._onOnline);
    if (this._onOffline) window.removeEventListener('offline', this._onOffline);
    if (this._onVisible) document.removeEventListener('visibilitychange', this._onVisible);
  }
  // Keep the unsent debrief on this device so a dropped connection or reload never loses it.
  keepDraft() {
    const s = this.state;
    if (!s.signedIn || !s.workspaceId || this._draftFor !== s.workspaceId) return;
    const next = s.captureText.trim() ? JSON.stringify({text:s.captureText,dealId:s.captureDeal}) : '';
    if (next === this._draftSaved) return;
    this._draftSaved = next;
    try { if (next) {
        localStorage.setItem('kd-draft-' + s.workspaceId,next);
        if(!s.online&&!this._offlineDraftToast){
          this._offlineDraftToast=true;
          setTimeout(()=>this.flash('Draft saved offline on this device'),0);
        }
      } else localStorage.removeItem('kd-draft-' + s.workspaceId); this._draftError = false; }
    catch { this._draftError = true; }
  }
  restoreDraft(workspaceId) {
    this._draftFor = workspaceId; this._draftSaved = '';
    if (this._pendingShareTarget) return;
    try {
      const raw = localStorage.getItem('kd-draft-' + workspaceId);
      if (!raw || this.state.captureText.trim()) return;
      const d = JSON.parse(raw);
      if (typeof d.text === 'string' && d.text.trim()) { this._draftSaved = raw; this.setState({captureText:d.text,captureDeal:typeof d.dealId === 'string' ? d.dealId : this.state.captureDeal}); }
    } catch { this._draftError = true; }
  }
