//@ View: contacts, companies, record detail
      // ---- contacts / companies ----
      isContacts: s.screen === 'contacts',
      dirTabs: seg(['Contacts','Companies'], s.dirTab === 'contacts' ? 'Contacts' : 'Companies', v => this.setState({ dirTab: v.toLowerCase() })),
      showContacts: s.dirTab === 'contacts', showCompanies: s.dirTab === 'companies',
      enrichAll: () => this.flash('Enrichment Agent queued · 8 records'),
      importCsv: () => this.flash('CSV mapped · agent will qualify on import'),
      contacts: CONTACTS.map((c, i) => { const av = avOf(i);
        return Object.assign({}, c, { avBg:av.bg, avFg:av.fg, photo:FACES[c.id], intentW:c.intent+'%', intentColor:probColor(c.intent),
          fillFg: c.fill >= 85 ? T.greenFg : c.fill >= 70 ? T.ink2 : T.amberFg,
          open: () => this.go('record', { contactId: c.id }) }); }),
      companies: COMPANIES.map((c, i) => { const av = avOf(i + 1);
        return Object.assign({}, c, { avBg:av.bg, avFg:av.fg, fillW:c.fill+'%' }); }),

      // ---- record detail ----
      isRecord: s.screen === 'record',
      contact: (() => { const i = Math.max(0, CONTACTS.findIndex(c => c.id === s.contactId)); const c = CONTACTS[i]; const av = avOf(i);
        return Object.assign({}, c, { avBg:av.bg, avFg:av.fg, photo:FACES[c.id], intentColor:probColor(c.intent) }); })(),
      reenrich: () => this.flash('Re-enrichment running · 7 fields'),
      goSources: () => this.go('settings', { settingsTab:'sources' }),
      enrichFields: (() => {
        const c = CONTACTS.find(x => x.id === s.contactId) || CONTACTS[0];
        const prov = (n, hop) => ({ provider:n, hop:hop, pbg: hop === 'hop 1' ? T.purpleSoft : T.amberSoft, pfg: hop === 'hop 1' ? T.purpleFg : T.amberFg });
        return [
          Object.assign({ field:'Job title', value:c.title, age:'2d' }, prov('Clearbit','hop 1')),
          Object.assign({ field:'Work email', value:c.email, age:'2d' }, prov('Apollo','hop 2')),
          Object.assign({ field:'Direct phone', value:c.phone, age:'6d' }, prov('Cognism','hop 3')),
          Object.assign({ field:'Company size', value:'310 employees', age:'1d' }, prov('Clearbit','hop 1')),
          Object.assign({ field:'Revenue band', value:'$25–50M', age:'1d' }, prov('Clearbit','hop 1')),
          Object.assign({ field:'Tech stack', value:'Fiserv, Snowflake, Okta', age:'4h' }, prov('BuiltWith','hop 1')),
          Object.assign({ field:'Funding', value:'Not applicable', age:'—' }, prov('Crunchbase','hop 2'))
        ];
      })(),
      recordSignals: [
        { icon:'hgi-trade-up', title:'Pricing page visited 4× in 6 days', detail:'Two visits from the same IP block as their engineering office.', fg:T.green },
        { icon:'hgi-user-add-01', title:'New VP Engineering started 5 weeks ago', detail:'Historically the strongest single predictor of a KYC rebuild.', fg:T.purple },
        { icon:'hgi-megaphone-01', title:'Attended Q2 webinar replay', detail:'Watched 82% of the orchestration segment.', fg:T.blue }
      ].map(x => x),
      recordTimeline: [
        { title:'Agent drafted first-touch email', when:'9m', text:'Waiting on your approval in the queue.', dot:T.amber },
        { title:'Intent score 71 → 84', when:'1d', text:'Pricing page and webinar replay in the same week.', dot:T.green },
        { title:'Enriched on create', when:'2d', text:'6 of 7 core fields filled across 3 providers.', dot:T.purple },
        { title:'Imported from inbound form', when:'2d', text:'Source: KYC orchestration guide download.', dot:'#C9C3B9' }
      ],
      recordRelated: (() => {
        const c = CONTACTS.find(x => x.id === s.contactId) || CONTACTS[0];
        const d = DEALS.find(x => x.company === c.company);
        const out = [{ icon:'hgi-mail-send-01', title: c.seq === '—' ? 'Not in a sequence' : c.seq, sub:'Sequence', go: () => this.go('sequences') }];
        if (d) out.unshift({ icon:'hgi-agreement-01', title: d.company + ' · ' + this.money(d.value), sub: d.stage + ' · ' + d.prob + '% win', go: () => this.go('deal', { dealId: d.id }) });
        return out;
      })(),

