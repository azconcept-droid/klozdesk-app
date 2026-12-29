//@ Live team updates: joins the workspace's private doorbell channel; each ring triggers the draft-safe shared refresh
  async connectLive() {
    const workspaceId = this.state.workspaceId;
    if (!workspaceId || !this.state.signedIn) return;
    if (this._live && this._live.workspaceId === workspaceId) return;
    this.disconnectLive();
    const live = {workspaceId,ref:1,closed:false};
    this._live = live;
    let info;
    try { info = await this.request('/api/realtime-token?workspaceId=' + encodeURIComponent(workspaceId)); }
    catch { return this.retryLive(live); }
    if (live.closed) return;
    const ws = new WebSocket(info.url.replace(/^http/,'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(info.apikey) + '&vsn=1.0.0');
    live.ws = ws;
    const topic = 'realtime:' + info.topic;
    const send = (event,payload,t) => { if (ws.readyState === 1) ws.send(JSON.stringify({topic:t || topic,event,payload,ref:String(live.ref++),join_ref:'1'})); };
    ws.onopen = () => {
      send('phx_join',{config:{broadcast:{self:false,ack:false},presence:{key:''},postgres_changes:[],private:true},access_token:info.token});
      live.beat = setInterval(() => send('heartbeat',{},'phoenix'),25000);
      // Access tokens expire hourly; hand the channel a fresh one before that.
      live.renew = setInterval(async () => { try { const next = await this.request('/api/realtime-token?workspaceId=' + encodeURIComponent(workspaceId)); send('access_token',{access_token:next.token}); } catch {} },45*60000);
    };
    ws.onmessage = event => {
      let msg; try { msg = JSON.parse(event.data); } catch { return; }
      if (msg.topic !== topic) return;
      if (msg.event === 'phx_reply' && msg.payload && msg.payload.status === 'ok' && !live.joined) { live.joined = true; this._liveOk = true; if (live.reconnected) this.refreshSharedWorkspace(); }
      if (msg.event === 'phx_reply' && msg.payload && msg.payload.status === 'error') { this._liveOk = false; }
      if (msg.event === 'broadcast' && msg.payload && msg.payload.event === 'workspace_saved') {
        const revision = msg.payload.payload && msg.payload.payload.revision;
        if (revision !== this._revision) { clearTimeout(live.debounce); live.debounce = setTimeout(() => this.refreshSharedWorkspace(),400); }
      }
    };
    ws.onclose = () => { if (!live.closed) this.retryLive(live); };
  }
  retryLive(live) {
    this._liveOk = false;
    if (live.ws) { clearInterval(live.beat); clearInterval(live.renew); }
    if (live.closed || this._live !== live) return;
    this._live = null;
    clearTimeout(this._liveRetry);
    this._liveRetry = setTimeout(async () => { await this.connectLive(); if (this._live) this._live.reconnected = true; },8000);
  }
  disconnectLive() {
    const live = this._live;
    this._live = null; this._liveOk = false; clearTimeout(this._liveRetry);
    if (!live) return;
    live.closed = true; clearInterval(live.beat); clearInterval(live.renew); clearTimeout(live.debounce);
    if (live.ws) try { live.ws.close(); } catch {}
  }
