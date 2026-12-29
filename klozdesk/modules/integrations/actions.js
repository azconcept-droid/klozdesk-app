//@ Integrations actions: 1-click ERP CSV/XML exports, ERP outbound webhook config/test, and WhatsApp helpers
  erpExportOptions() {
    const s = this.state;
    return {
      scope: s.erpScope || 'all',
      range: s.erpRange || 'all',
      todayIso: new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' }),
      companyName: s.workspaceName || 'Klozdesk Workspace',
      qboBankAccount: (s.erpQboBank || '').trim() || undefined,
      qboRevenueAccount: (s.erpQboRevenue || '').trim() || undefined,
      sageBankNominal: (s.erpSageBank || '').trim() || undefined,
      sageRevenueNominal: (s.erpSageRevenue || '').trim() || undefined,
      sageDepartment: (s.erpSageDept || '').trim() || undefined,
      sageTaxCode: (s.erpSageTax || '').trim() || undefined,
      tallyBankLedger: (s.erpTallyBank || '').trim() || undefined,
      tallyRevenueLedger: (s.erpTallyRevenue || '').trim() || undefined,
      sapBankGl: (s.erpSapBank || '').trim() || undefined,
      sapArGl: (s.erpSapAr || '').trim() || undefined,
      sapRevenueGl: (s.erpSapRevenue || '').trim() || undefined,
    };
  }
  downloadErpFile(providerId) {
    const role = this.myRole();
    const canExport = typeof KlozRules !== 'undefined' && KlozRules.canExportErp
      ? KlozRules.canExportErp(role)
      : ['owner', 'finance', 'manager'].includes(role);
    if (!canExport) {
      this.flash('Only the workspace owner, Finance, or a manager can export accounting files.');
      return false;
    }
    if (typeof KdErp === 'undefined') {
      this.flash('ERP export engine is unavailable.');
      return false;
    }
    const opts = this.erpExportOptions();
    const records = KdErp.extractErpRecords(this.state, opts);
    if (!records.length) {
      this.flash('No verified milestones or Closed Won deals match this filter yet.');
      return false;
    }
    const dateStamp = opts.todayIso;
    let content = '';
    let mime = 'text/csv;charset=utf-8';
    let filename = '';
    if (providerId === 'quickbooks') {
      content = KdErp.formatQuickBooksCsv(records, opts);
      filename = 'klozdesk-quickbooks-' + dateStamp + '.csv';
    } else if (providerId === 'sage') {
      content = KdErp.formatSageCsv(records, opts);
      filename = 'klozdesk-sage-' + dateStamp + '.csv';
    } else if (providerId === 'tally') {
      content = KdErp.formatTallyPrimeXml(records, opts);
      mime = 'application/xml;charset=utf-8';
      filename = 'klozdesk-tallyprime-' + dateStamp + '.xml';
    } else if (providerId === 'sap') {
      content = KdErp.formatSapJournalCsv(records, opts);
      filename = 'klozdesk-sap-journal-' + dateStamp + '.csv';
    } else {
      return false;
    }
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1000);
    this.flash('Downloaded ' + filename + ' (' + records.length + (records.length === 1 ? ' record' : ' records') + ')');
    return true;
  }
  async copyErpJsonPayload() {
    const role = this.myRole();
    const canExport = typeof KlozRules !== 'undefined' && KlozRules.canExportErp
      ? KlozRules.canExportErp(role)
      : ['owner', 'finance', 'manager'].includes(role);
    if (!canExport) {
      this.flash('Only the workspace owner, Finance, or a manager can copy ERP payloads.');
      return false;
    }
    if (typeof KdErp === 'undefined') return false;
    const opts = this.erpExportOptions();
    const records = KdErp.extractErpRecords(this.state, opts);
    const ws = { id: this.state.workspaceId || 'workspace', name: this.state.workspaceName || 'Klozdesk Workspace' };
    const payloads = records.map(r => KdErp.buildErpWebhookPayload(r.kind === 'milestone' ? 'milestone.verified' : 'deal.won', r, ws));
    const jsonText = JSON.stringify({ exportedAt: new Date().toISOString(), count: payloads.length, events: payloads }, null, 2);
    try {
      await navigator.clipboard.writeText(jsonText);
      this.flash('ERP JSON payload copied (' + payloads.length + (payloads.length === 1 ? ' record' : ' records') + ')');
      return true;
    } catch {
      this.flash('Could not access clipboard.');
      return false;
    }
  }
  generateErpWebhookSecret() {
    let hex = '';
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(24);
      crypto.getRandomValues(bytes);
      hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    } else {
      hex = (Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2) + Date.now().toString(16)).slice(0, 48);
    }
    const saved = this.state.erpWebhook || { enabled: false, url: '', events: { milestoneVerified: true, dealWon: true } };
    this.setState({
      erpWhEnabledDraft: this.state.erpWhDirty ? !!this.state.erpWhEnabledDraft : !!saved.enabled,
      erpWhUrlDraft: this.state.erpWhDirty ? String(this.state.erpWhUrlDraft ?? '') : String(saved.url ?? ''),
      erpWhEvMilestoneDraft: this.state.erpWhDirty ? !!this.state.erpWhEvMilestoneDraft : (saved.events?.milestoneVerified !== false),
      erpWhEvWonDraft: this.state.erpWhDirty ? !!this.state.erpWhEvWonDraft : (saved.events?.dealWon !== false),
      erpWhSecretDraft: 'kdw_' + hex,
      erpWhDirty: true,
      erpWhSecretVisible: true,
      erpWhError: '',
    });
  }
  async saveErpWebhookConfig() {
    const role = this.myRole();
    const canCfg = typeof KlozRules !== 'undefined' && KlozRules.canConfigureErpWebhook
      ? KlozRules.canConfigureErpWebhook(role)
      : ['owner', 'finance', 'manager'].includes(role);
    if (!canCfg) {
      const msg = 'Only the owner, Finance, or a manager can configure ERP webhooks.';
      this.setState({ erpWhError: msg });
      this.flash(msg);
      return false;
    }
    const saved = this.state.erpWebhook || { enabled: false, url: '', secret: '', events: { milestoneVerified: true, dealWon: true } };
    const enabled = this.state.erpWhDirty ? !!this.state.erpWhEnabledDraft : !!saved.enabled;
    const url = String(this.state.erpWhDirty ? (this.state.erpWhUrlDraft ?? '') : (saved.url ?? '')).trim();
    const secret = String(this.state.erpWhDirty ? (this.state.erpWhSecretDraft ?? '') : (saved.secret ?? '')).trim();
    const milestoneVerified = this.state.erpWhDirty ? !!this.state.erpWhEvMilestoneDraft : (saved.events?.milestoneVerified !== false);
    const dealWon = this.state.erpWhDirty ? !!this.state.erpWhEvWonDraft : (saved.events?.dealWon !== false);

    if ((enabled || url) && typeof KdErp !== 'undefined' && KdErp.validateWebhookUrlSync) {
      const check = KdErp.validateWebhookUrlSync(url);
      if (!check.ok) {
        this.setState({ erpWhError: check.error });
        return false;
      }
    } else if (enabled && !url) {
      this.setState({ erpWhError: 'Enter an HTTPS webhook URL before enabling.' });
      return false;
    }

    const nextCfg = {
      enabled,
      url,
      ...(secret ? { secret } : {}),
      events: { milestoneVerified, dealWon },
      ...(saved.lastDelivery ? { lastDelivery: saved.lastDelivery } : {}),
    };
    const ok = await this.applyWorkspace(() => ({ erpWebhook: nextCfg }));
    if (ok) {
      this.setState({ erpWhDirty: false, erpWhError: '' });
      this.flash(enabled ? 'ERP outbound webhook saved and active' : 'ERP outbound webhook settings saved');
    } else {
      this.setState({ erpWhError: this.state.saveError || 'Could not save ERP webhook settings.' });
    }
    return ok;
  }
  async testErpWebhook() {
    const role = this.myRole();
    const canCfg = typeof KlozRules !== 'undefined' && KlozRules.canConfigureErpWebhook
      ? KlozRules.canConfigureErpWebhook(role)
      : ['owner', 'finance', 'manager'].includes(role);
    if (!canCfg) {
      this.setState({ erpWhError: 'Only the owner, Finance, or a manager can test ERP webhooks.' });
      return false;
    }
    const saved = this.state.erpWebhook || { enabled: false, url: '', secret: '', events: { milestoneVerified: true, dealWon: true } };
    const url = String(this.state.erpWhDirty ? (this.state.erpWhUrlDraft ?? '') : (saved.url ?? '')).trim();
    const secret = String(this.state.erpWhDirty ? (this.state.erpWhSecretDraft ?? '') : (saved.secret ?? '')).trim();
    if (typeof KdErp !== 'undefined' && KdErp.validateWebhookUrlSync) {
      const check = KdErp.validateWebhookUrlSync(url);
      if (!check.ok) {
        this.setState({ erpWhError: check.error });
        return false;
      }
    }
    if (!url) {
      this.setState({ erpWhError: 'Enter an HTTPS webhook URL first.' });
      return false;
    }
    this.setState({ erpWhTestBusy: true, erpWhError: '' });
    try {
      const result = await this.request('/api/erp-webhook-test', 'POST', {
        workspaceId: this.state.workspaceId,
        url,
        ...(secret ? { secret } : {}),
        event: 'webhook.test',
      });
      this.setState({ erpWhTestResult: result, erpWhError: result.ok ? '' : (result.error || 'Endpoint returned HTTP ' + result.status) });
      this.flash(result.ok ? 'Test webhook delivered (HTTP ' + result.status + ')' : 'Test webhook failed (' + (result.error || ('HTTP ' + result.status)) + ')');
      return !!result.ok;
    } catch (error) {
      const msg = this.formatTypedError(error, 'Test webhook failed.');
      this.setState({ erpWhError: msg, erpWhTestResult: { ok: false, status: error.status || 0, deliveredAt: new Date().toISOString(), event: 'webhook.test', signed: !!secret, error: msg } });
      return false;
    } finally {
      this.setState({ erpWhTestBusy: false });
    }
  }
  async copyWhatsAppWebhookUrl() {
    const url = location.origin + '/api/public/whatsapp-webhook';
    try {
      await navigator.clipboard.writeText(url);
      this.flash('WhatsApp webhook URL copied');
      return true;
    } catch {
      this.flash('Could not copy webhook URL.');
      return false;
    }
  }
