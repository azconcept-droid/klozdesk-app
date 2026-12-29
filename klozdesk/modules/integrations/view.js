//@ View: Integrations directory — search, categories, ERP exports, outbound webhooks, WhatsApp & setup details
      ,...(() => {
        const intakeLive = (s.ingestKeys || []).length > 0;
        const waConfigured = !!(s.whatsappBot && s.whatsappBot.configured);
        const savedWh = s.erpWebhook && typeof s.erpWebhook === 'object'
          ? s.erpWebhook
          : { enabled: false, url: '', secret: '', events: { milestoneVerified: true, dealWon: true } };
        const erpWhLive = !!(savedWh.enabled && savedWh.url);
        const canExportErp = typeof KlozRules !== 'undefined' && KlozRules.canExportErp
          ? KlozRules.canExportErp(myRole)
          : ['owner', 'finance', 'manager'].includes(myRole);
        const canConfigErpWh = typeof KlozRules !== 'undefined' && KlozRules.canConfigureErpWebhook
          ? KlozRules.canConfigureErpWebhook(myRole)
          : ['owner', 'finance', 'manager'].includes(myRole);

        const ST = {
          live:{label:'Connected', tone:'on', icon:'hgi-checkmark-circle-02'},
          export:{label:'Export ready', tone:'idle', icon:'hgi-download-01'},
          ready:{label:'Ready to set up', tone:'idle', icon:'hgi-clock-01'},
          pending:{label:'Needs registration', tone:'off', icon:'hgi-hourglass'}
        };

        const LIST = [
          {id:'quickbooks', group:'ERP & Accounting', category:'erp', name:'QuickBooks Online', icon:'hgi-invoice-03', status:'export', access:'Finance, manager, or workspace owner',
            formatLabel:'QuickBooks Online CSV', downloadCta:'Download QuickBooks CSV',
            summary:'Export Finance-verified payment milestones (Sales Receipts) and Closed Won deals (Invoices) directly in QuickBooks Online CSV format.',
            agents:['Exports structured verified milestones & Closed Won deals only','Strips receipt images automatically to keep ledger files clean'],
            approval:'Only Finance-verified milestones and approved Closed Won amounts are included.',
            steps:['Filter by verified milestones, Closed Won deals, or date range below','Optionally set your QuickBooks Bank and Revenue account names','Click Download QuickBooks CSV and import under Transactions or Invoices in QuickBooks Online']},
          {id:'sage', group:'ERP & Accounting', category:'erp', name:'Sage (Sage 50 / Evolution)', icon:'hgi-invoice-03', status:'export', access:'Finance, manager, or workspace owner',
            formatLabel:'Sage Audit Trail CSV', downloadCta:'Download Sage CSV',
            summary:'Export verified customer receipts (SA) and Closed Won sales invoices (SI) formatted for Sage 50 and Sage Evolution audit trail import.',
            agents:['Generates 10-column Sage Audit Trail CSV with DD/MM/YYYY dates','Maps customer slugs, nominal codes (1200 / 4000), department, and T0 tax defaults'],
            approval:'Only Finance-verified milestones and approved Closed Won amounts are included.',
            steps:['Choose scope and date range below','Adjust Sage nominal codes (default 1200 Bank / 4000 Sales) if your chart of accounts differs','Click Download Sage CSV and import via File → Import → Audit Trail Transactions']},
          {id:'tally', group:'ERP & Accounting', category:'erp', name:'TallyPrime', icon:'hgi-invoice-03', status:'export', access:'Finance, manager, or workspace owner',
            formatLabel:'TallyPrime XML Voucher', downloadCta:'Download TallyPrime XML',
            summary:'Export balanced TallyPrime XML Receipt and Sales vouchers ready for direct import into your TallyPrime company books.',
            agents:['Builds XML 1.0 Vouchers envelope with strictly balanced debit/credit ledgers','Formats YYYYMMDD dates, party ledgers, and audit narrations'],
            approval:'Only Finance-verified milestones and approved Closed Won amounts are included.',
            steps:['Confirm your TallyPrime company name and Bank / Revenue ledger names below','Click Download TallyPrime XML','In TallyPrime, press Alt+O (Import) → Transactions and select the downloaded XML file']},
          {id:'sap', group:'ERP & Accounting', category:'erp', name:'SAP (Business One / S/4HANA)', icon:'hgi-invoice-03', status:'export', access:'Finance, manager, or workspace owner',
            formatLabel:'SAP Balanced Journal CSV', downloadCta:'Download SAP Journal CSV',
            summary:'Export balanced double-entry Journal Entry CSV files (DZ payments & DR invoices) ready for SAP Business One DTW or S/4HANA import.',
            agents:['Emits paired Debit/Credit journal lines per record so every entry balances to 0.00','Maps GL accounts (101000 Bank, 120000 AR, 400000 Revenue) and ISO currency codes'],
            approval:'Only Finance-verified milestones and approved Closed Won amounts are included.',
            steps:['Select scope, date range, and optional SAP GL account codes below','Click Download SAP Journal CSV','Import via SAP Business One Data Transfer Workbench (DTW) or S/4HANA Upload General Journal Entries']},
          {id:'erp-webhook', group:'ERP & Accounting', category:'erp', name:'ERP Outbound Webhook', icon:'hgi-exchange-01', status:erpWhLive ? 'live' : 'ready', access:'Finance, manager, or workspace owner',
            summary:'Stream HMAC-SHA256 signed JSON events to your ERP middleware, Make, n8n, or Zapier whenever Finance verifies a payout or a deal closes Won.',
            agents:['Fires milestone.verified when Finance verifies a milestone payment','Fires deal.won when a manager or owner marks a deal Closed Won'],
            approval:'Fires strictly after human verification or closure — never on unverified claims.',
            steps:['Enter your HTTPS endpoint URL (Make, n8n, Zapier, or enterprise ERP gateway)','Generate a signing secret to verify X-Klozdesk-Signature-256 HMAC headers','Save configuration and click Send test webhook to confirm HTTP 2xx delivery']},
          {id:'intake', group:'Evidence intake', category:'intake', name:'Intake link', icon:'hgi-plug-01', status:intakeLive ? 'live' : 'ready', access:'Shared by everyone in this workspace',
            summary:'Bring forwarded emails, WhatsApp exports, call notes and voice transcripts into Klozdesk from any tool.',
            agents:['Intake agent files every message as evidence','Extraction agent proposes deal fields with source quotes'],
            approval:'Proposed fields wait in Review until a person accepts them.',
            steps:['Create an intake key below and copy it once','Point your forwarding tool or phone shortcut at the intake link','New evidence appears in Capture for a member to review'], action:'Manage intake keys', go:() => document.querySelector('.kd-intake')?.scrollIntoView({block:'start',behavior:'smooth'})},
          {id:'whatsapp', group:'Messaging', category:'communication', name:'WhatsApp Bot & Direct Share', icon:'hgi-whatsapp', status:waConfigured ? 'live' : 'ready', access:'Android Direct Share for every rep + workspace WhatsApp Bot',
            summary:'Share WhatsApp voice notes directly to Klozdesk from Android today, or forward voice notes & messages to the official Klozdesk WhatsApp Bot.',
            agents:['Auto-transcribes .ogg / .opus WhatsApp voice notes with Gemini','Matches the rep by Settings phone number and suggests the right deal'],
            approval:'Every shared or forwarded WhatsApp note lands in Capture — never auto-approved.',
            steps:['Path A (Works today on Android): Install Klozdesk to your home screen, long-press any WhatsApp voice note or message → Share → Klozdesk','Path B (WhatsApp Cloud API Bot): Save your WhatsApp number in Settings → Profile & security','Configure Meta Cloud API webhook URL & WHATSAPP_* credentials in deployment settings','Forward voice notes or texts to the Klozdesk WhatsApp number — they appear in Capture → Incoming evidence']},
          {id:'gmail', group:'Email', category:'communication', name:'Gmail', icon:'hgi-google', status:'pending', access:'Each member connects their own inbox',
            summary:'Read deal threads and send approved customer emails from the rep’s own address.',
            agents:['Intake agent reads threads with known customers','Outreach agent sends emails you approved'],
            approval:'Every outgoing email waits for a person to approve it.',
            steps:['Klozdesk admin registers a Google OAuth app and publishes it','Admin links the registration to Klozdesk','Each member selects Connect and signs in with Google']},
          {id:'outlook', group:'Email', category:'communication', name:'Outlook', icon:'hgi-microsoft', status:'pending', access:'Each member connects their own inbox',
            summary:'Read deal threads and send approved customer emails from Microsoft 365 or Outlook.com.',
            agents:['Intake agent reads threads with known customers','Outreach agent sends emails you approved'],
            approval:'Every outgoing email waits for a person to approve it.',
            steps:['Klozdesk admin registers an app in Microsoft Entra','Admin links the registration to Klozdesk','Each member selects Connect and signs in with Microsoft']},
          {id:'hubspot', group:'CRM', category:'crm', name:'HubSpot', icon:'hgi-exchange-01', status:'pending', access:'Each member connects their own HubSpot login',
            summary:'Keep HubSpot deals in step with facts approved in Klozdesk.',
            agents:['CRM sync agent reads matching deals and contacts','CRM sync agent prepares updates from approved facts'],
            approval:'Each update to HubSpot waits for a person to approve it.',
            steps:['Klozdesk admin sets up the HubSpot app','Each member selects Connect and approves access in HubSpot']},
          {id:'salesforce', group:'CRM', category:'crm', name:'Salesforce', icon:'hgi-cloud', status:'pending', access:'Each member connects their own Salesforce login',
            summary:'Push approved deal facts to Salesforce opportunities and accounts.',
            agents:['CRM sync agent matches accounts and opportunities','CRM sync agent prepares updates from approved facts'],
            approval:'Each update to Salesforce waits for a person to approve it.',
            steps:['Klozdesk admin creates a Salesforce external client app','Admin links the registration to Klozdesk','Each member selects Connect and signs in with Salesforce']},
          {id:'zoho', group:'CRM', category:'crm', name:'Zoho CRM', icon:'hgi-database-02', status:'pending', access:'One Zoho organisation per workspace',
            summary:'Push approved deal facts to Zoho leads, contacts and deals.',
            agents:['CRM sync agent matches leads and deals','CRM sync agent prepares updates from approved facts'],
            approval:'Each update to Zoho waits for a person to approve it.',
            steps:['Owner signs in with a Zoho admin account','Owner connects the Zoho organisation to this workspace']}
        ];

        const query = (s.integrationQuery || '').trim().toLowerCase();
        const activeFilter = s.integrationFilter || 'all';
        const filtered = LIST.filter(item => (activeFilter === 'all' || item.category === activeFilter) && (!query || [item.name,item.group,item.summary,item.access].join(' ').toLowerCase().includes(query)));
        const erpProviderIds = new Set(['quickbooks','sage','tally','sap']);
        const view = item => {
          const isErp = erpProviderIds.has(item.id);
          const isErpWebhook = item.id === 'erp-webhook';
          const isWhatsApp = item.id === 'whatsapp';
          return Object.assign({}, item, ST[item.status], {
            icon:item.icon,
            logo:INTEGRATION_LOGOS[item.id] || null,
            isIntake:item.id==='intake',
            isErp,
            isErpWebhook,
            isWhatsApp,
            isQbo:item.id==='quickbooks',
            isSage:item.id==='sage',
            isTally:item.id==='tally',
            isSap:item.id==='sap',
            icon2:ST[item.status].icon,
            statusKey:item.status,
            open:() => this.setState({integrationId:item.id}),
            isLive:item.status === 'live',
            hasAction:!!item.go,
            actionLabel:isErp ? 'Export' : isErpWebhook ? 'Configure' : isWhatsApp ? 'Set up' : (item.go ? 'Manage' : 'View setup'),
            ariaLabel:item.name + ', ' + ST[item.status].label + '. ' + (isErp ? 'Export accounting file' : isErpWebhook ? 'Configure ERP webhook' : item.go ? 'Manage connection' : 'View setup'),
            stepList:item.steps.map((text, index) => ({n:index + 1, t:text}))
          });
        };
        const groups = ['ERP & Accounting','Evidence intake','Messaging','Email','CRM'].map(label => {
          const items = filtered.filter(item => item.group === label).map(view);
          return {label, items, countLabel:items.length + (items.length === 1 ? ' service' : ' services')};
        }).filter(group => group.items.length > 0);
        const sel = LIST.find(item => item.id === s.integrationId);
        const selView = sel ? view(sel) : null;

        const erpOpts = typeof this.erpExportOptions === 'function' ? this.erpExportOptions() : { scope: s.erpScope || 'all', range: s.erpRange || 'all' };
        const erpRecords = typeof KdErp !== 'undefined' && KdErp.extractErpRecords ? KdErp.extractErpRecords(s, erpOpts) : [];
        const erpMsCount = erpRecords.filter(r => r.kind === 'milestone').length;
        const erpWonCount = erpRecords.filter(r => r.kind === 'won').length;
        const erpPreviewText = (() => {
          if (!selView || !selView.isErp || typeof KdErp === 'undefined') return '';
          const sample = erpRecords.slice(0, 6);
          if (!sample.length) return 'No verified payment milestones or Closed Won deals match the selected filters yet.';
          if (selView.isQbo) return KdErp.formatQuickBooksCsv(sample, erpOpts);
          if (selView.isSage) return KdErp.formatSageCsv(sample, erpOpts);
          if (selView.isTally) return KdErp.formatTallyPrimeXml(sample, erpOpts);
          if (selView.isSap) return KdErp.formatSapJournalCsv(sample, erpOpts);
          return '';
        })();

        const whEnabled = s.erpWhDirty ? !!s.erpWhEnabledDraft : !!savedWh.enabled;
        const whUrl = s.erpWhDirty ? String(s.erpWhUrlDraft ?? '') : String(savedWh.url ?? '');
        const whSecret = s.erpWhDirty ? String(s.erpWhSecretDraft ?? '') : String(savedWh.secret ?? '');
        const whEvMs = s.erpWhDirty ? !!s.erpWhEvMilestoneDraft : (savedWh.events?.milestoneVerified !== false);
        const whEvWon = s.erpWhDirty ? !!s.erpWhEvWonDraft : (savedWh.events?.dealWon !== false);
        const setWhDraft = patch => this.setState({
          erpWhDirty: true,
          erpWhEnabledDraft: whEnabled,
          erpWhUrlDraft: whUrl,
          erpWhSecretDraft: whSecret,
          erpWhEvMilestoneDraft: whEvMs,
          erpWhEvWonDraft: whEvWon,
          erpWhError: '',
          ...patch,
        });
        const whTestRes = s.erpWhTestResult || (savedWh.lastDelivery ? {
          ok: savedWh.lastDelivery.ok,
          status: savedWh.lastDelivery.status,
          deliveredAt: savedWh.lastDelivery.at,
          event: savedWh.lastDelivery.event,
          error: savedWh.lastDelivery.message || '',
        } : null);
        const whSamplePayload = (() => {
          if (typeof KdErp === 'undefined' || !KdErp.buildErpWebhookPayload) return '';
          const rec = erpRecords[0] || {
            id: 'ms:sample:1',
            kind: 'milestone',
            dealId: 'deal-sample',
            company: 'Ogun Steel Mills Ltd',
            customerCode: 'OGUNSTEE',
            amount: 42500000,
            currency: 'NGN',
            dateIso: today,
            timestamp: today + 'T09:00:00Z',
            reference: 'GTB-REF-90412',
            description: 'Ogun Steel Mills Ltd - 50% Mobilization',
            verifiedBy: 'Finance',
            milestoneId: 'ms-1',
            milestoneLabel: '50% Mobilization',
            hasReceipt: true,
            receiptName: 'gtbank-slip.jpg',
            receiptUploadedAt: today + 'T08:45:00Z',
          };
          return JSON.stringify(KdErp.buildErpWebhookPayload(rec.kind === 'milestone' ? 'milestone.verified' : 'deal.won', rec, { id: s.workspaceId || 'workspace', name: s.workspaceName || 'Klozdesk Workspace' }), null, 2);
        })();

        const filters = [
          {id:'all', label:'All'},
          {id:'erp', label:'ERP & Accounting'},
          {id:'intake', label:'Intake'},
          {id:'communication', label:'Email & messaging'},
          {id:'crm', label:'CRM'}
        ].map(filter => Object.assign({}, filter, {
          count:LIST.filter(item => filter.id === 'all' || item.category === filter.id).length,
          on:activeFilter === filter.id,
          pick:() => this.setState({integrationFilter:filter.id})
        }));

        const whatsappWebhookUrl = (typeof location !== 'undefined' ? location.origin : '') + '/api/public/whatsapp-webhook';
        return {
          isIntegrations:s.screen === 'integrations',
          integrationGroups:groups,
          integrationFilters:filters,
          integrationConnectedCount: String(LIST.filter(i => i.status === 'live').length),
          integrationTotalCount: String(LIST.length),
          integrationIntakeEventsCount: String((s.ingestEvents || []).length),
          integrationNeedsCount: String(LIST.filter(i => i.status !== 'live').length),
          integrationConnectedModal: !!s.integrationConnectedModal,
          closeIntegrationConnectedModal: () => this.setState({ integrationConnectedModal: null }),
          tryIntakeInCapture: () => { this.setState({ integrationConnectedModal: null }); this.go('capture'); },
          integrationQuery:s.integrationQuery || '',
          onIntegrationQuery:event => this.setState({integrationQuery:event.target.value}),
          clearIntegrationSearch:() => this.setState({integrationQuery:'',integrationFilter:'all'}),
          integrationEmpty:filtered.length === 0,
          integrationsResultCount:filtered.length + (filtered.length === 1 ? ' service' : ' services'),
          integrationsLiveCount:LIST.filter(item => item.status === 'live').length + ' of ' + LIST.length + ' connected',
          integrationSel:selView,
          closeIntegration:() => this.setState({integrationId:null}),
          // WhatsApp Bot & Direct Share drawer bindings
          whatsappWebhookUrl,
          whatsappBotConfigured: waConfigured,
          whatsappBotStatusLabel: waConfigured ? 'Cloud API webhook live' : 'Webhook ready · awaiting Meta credentials',
          whatsappBotNumber: (s.whatsappBot && s.whatsappBot.botNumber) || '',
          hasWhatsappBotNumber: !!(s.whatsappBot && s.whatsappBot.botNumber),
          userWhatsAppPhone: (s.user && s.user.phone) || '',
          hasUserWhatsAppPhone: !!(s.user && s.user.phone && String(s.user.phone).trim()),
          copyWhatsAppWebhook: () => this.copyWhatsAppWebhookUrl(),
          goProfilePhone: () => { this.setState({ integrationId: null }); this.go('settings', { settingsTab: 'account' }); },
          goCaptureFromWhatsApp: () => { this.setState({ integrationId: null }); this.go('capture'); },
          // Layer-1 ERP Export & Outbound Webhook drawer bindings
          erpCanExport: canExportErp,
          erpCanConfigureWebhook: canConfigErpWh,
          erpHasRecords: erpRecords.length > 0,
          erpRecordsCount: String(erpRecords.length),
          erpSummaryLabel: erpRecords.length
            ? (erpRecords.length + (erpRecords.length === 1 ? ' record ready' : ' records ready') + ' (' + erpMsCount + ' verified ' + (erpMsCount === 1 ? 'milestone' : 'milestones') + ' · ' + erpWonCount + ' Closed Won)')
            : 'No verified milestones or Closed Won deals match this filter yet',
          erpScope: s.erpScope || 'all',
          erpRange: s.erpRange || 'all',
          onErpScope: e => this.setState({ erpScope: e.target.value }),
          onErpRange: e => this.setState({ erpRange: e.target.value }),
          erpQboBank: s.erpQboBank || '',
          erpQboRevenue: s.erpQboRevenue || '',
          onErpQboBank: e => this.setState({ erpQboBank: e.target.value }),
          onErpQboRevenue: e => this.setState({ erpQboRevenue: e.target.value }),
          erpSageBank: s.erpSageBank || '',
          erpSageRevenue: s.erpSageRevenue || '',
          erpSageDept: s.erpSageDept || '',
          erpSageTax: s.erpSageTax || '',
          onErpSageBank: e => this.setState({ erpSageBank: e.target.value }),
          onErpSageRevenue: e => this.setState({ erpSageRevenue: e.target.value }),
          onErpSageDept: e => this.setState({ erpSageDept: e.target.value }),
          onErpSageTax: e => this.setState({ erpSageTax: e.target.value }),
          erpTallyBank: s.erpTallyBank || '',
          erpTallyRevenue: s.erpTallyRevenue || '',
          onErpTallyBank: e => this.setState({ erpTallyBank: e.target.value }),
          onErpTallyRevenue: e => this.setState({ erpTallyRevenue: e.target.value }),
          erpSapBank: s.erpSapBank || '',
          erpSapAr: s.erpSapAr || '',
          erpSapRevenue: s.erpSapRevenue || '',
          onErpSapBank: e => this.setState({ erpSapBank: e.target.value }),
          onErpSapAr: e => this.setState({ erpSapAr: e.target.value }),
          onErpSapRevenue: e => this.setState({ erpSapRevenue: e.target.value }),
          erpPreviewText,
          downloadSelectedErp: () => selView && selView.isErp && this.downloadErpFile(selView.id),
          copyErpJsonPayload: () => this.copyErpJsonPayload(),
          erpWhEnabled: whEnabled,
          toggleErpWhEnabled: () => setWhDraft({ erpWhEnabledDraft: !whEnabled }),
          erpWhUrl: whUrl,
          onErpWhUrl: e => setWhDraft({ erpWhUrlDraft: e.target.value }),
          erpWhSecret: whSecret,
          onErpWhSecret: e => setWhDraft({ erpWhSecretDraft: e.target.value }),
          erpWhSecretVisible: !!s.erpWhSecretVisible,
          erpWhSecretInputType: s.erpWhSecretVisible ? 'text' : 'password',
          erpWhSecretToggleLabel: s.erpWhSecretVisible ? 'Hide' : 'Show',
          toggleErpWhSecretVisible: () => this.setState({ erpWhSecretVisible: !s.erpWhSecretVisible }),
          generateErpWhSecret: () => this.generateErpWebhookSecret(),
          erpWhEvMilestone: whEvMs,
          toggleErpWhEvMilestone: e => setWhDraft({ erpWhEvMilestoneDraft: !!e.target.checked }),
          erpWhEvWon: whEvWon,
          toggleErpWhEvWon: e => setWhDraft({ erpWhEvWonDraft: !!e.target.checked }),
          saveErpWebhook: () => this.saveErpWebhookConfig(),
          testErpWebhook: () => this.testErpWebhook(),
          erpWhTestBusy: !!s.erpWhTestBusy,
          erpWhTestLabel: s.erpWhTestBusy ? 'Sending test…' : 'Send test webhook',
          erpWhError: s.erpWhError || '',
          hasErpWhResult: !!whTestRes,
          erpWhResultOk: !!(whTestRes && whTestRes.ok),
          erpWhResultLabel: whTestRes
            ? ((whTestRes.ok ? 'Delivered · HTTP ' + whTestRes.status : 'Failed · ' + (whTestRes.status ? 'HTTP ' + whTestRes.status : 'Network/Blocked')) + (whTestRes.deliveredAt ? ' · ' + new Date(whTestRes.deliveredAt).toLocaleString() : ''))
            : '',
          erpWhSamplePayload: whSamplePayload,
        };
      })()