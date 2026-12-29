//@ View: reports (out of first release; route redirects)
      // ---- reports ----
      isReports: s.screen === 'reports',
      exportReport: () => this.flash('Exporting to CSV · 412 rows'),
      newReport: () => this.flash('Report builder · pick a metric and a breakdown'),
      reportKpis: [
        { label:'Closed won · QTD', value:'$742K', delta:'+11%', tone:'green', foot:'9 deals, avg $82K', icon:'hgi-agreement-01', shape:[42,58,50,66,60,78,72,100] },
        { label:'Win rate', value:'27%', delta:'+3pt', tone:'accent', foot:'Qualified → won', icon:'hgi-trade-up', shape:[60,52,68,58,74,66,84,100] },
        { label:'Avg sales cycle', value:'54d', delta:'-8d', tone:'blue', foot:'Faster since agent briefs', icon:'hgi-clock-01', shape:[100,92,86,88,74,70,62,54] },
        { label:'Forecast accuracy', value:'92%', delta:'+5pt', tone:'teal', foot:'Last quarter vs. actual', icon:'hgi-analytics-01', shape:[64,70,66,78,74,86,90,100] }
      ].map(k => { const t = this.tone(k.tone);
        return Object.assign({}, k, { tbg:t.bg, tfg:t.fg,
          spark: k.shape.map((h, i) => ({ h: h + '%', c: i === 7 ? t.solid : t.bg })) }); }),
      chartModes: seg(['By stage','By owner','By month'], s.chartMode, v => this.setState({ chartMode: v }))
        .map(m => Object.assign({}, m, { segBg: m.bg === '#fff' ? '#fff' : 'transparent', segFg: m.fg })),
      chartAxis: (() => {
        const max = this.chartMax(s.chartMode);
        return [max, Math.round(max * 2 / 3), Math.round(max / 3), 0].map(v => v ? '$' + v + 'K' : '0');
      })(),
      chartInsight: s.chartMode === 'By stage'
        ? 'Evaluation holds the most value but the slowest movement — 3 deals have sat over 25 days.'
        : s.chartMode === 'By owner'
        ? 'Dana carries the most pipeline and the most risk: 3 approvals overdue past 4 hours.'
        : 'October is the heaviest close month. Two deals there are still single-threaded.',
      funnelStages: (() => {
        const rows = [
          { stage:'Discovery', count:'128 deals', pct:100, drop:'—' },
          { stage:'Qualified', count:'74 deals', pct:58, drop:'-42%' },
          { stage:'Evaluation', count:'46 deals', pct:36, drop:'-38%' },
          { stage:'Proposal', count:'28 deals', pct:22, drop:'-39%' },
          { stage:'Committed', count:'19 deals', pct:15, drop:'-32%' }
        ];
        const cols = [BRAND.border,BRAND.lavender,BRAND.primary,BRAND.hover,'#1D7A4C'];
        return rows.map((r, i) => ({ stage:r.stage, count:r.count, w: Math.max(16, r.pct) + '%',
          color: cols[i], labelFg: i < 2 ? '#7A3411' : '#fff',
          drop: r.drop, dropFg: i === 0 ? '#B4AEA4' : T.redFg }));
      })(),
      chartBars: (() => {
        const sets = {
          'By stage': STAGES.map(st => { const v = DEALS.filter(d => d.stage === st.name).reduce((a,b) => a + b.value, 0);
            return { label: st.name, v: v, color: st.color }; }),
          'By owner': ['Alex Reyes','Sam Okafor','Dana Whitlock'].map((o, i) => ({ label: o.split(' ')[0],
            v: DEALS.filter(d => d.owner === o).reduce((a,b) => a + b.value, 0), color: [T.accent, T.blue, T.purple][i] })),
          'By month': [{label:'Sep',v:214500},{label:'Oct',v:271000},{label:'Nov',v:153000},{label:'Dec',v:112000}]
            .map(m => Object.assign({}, m, { color: T.accent }))
        };
        const rows = sets[s.chartMode] || sets['By stage'];
        const max = this.chartMax(s.chartMode) * 1000;
        const fade = { [BRAND.primary]:BRAND.lavender, '#4B7BEC':'#A7C0F5', '#8B6DE0':'#C4B4F0',
          '#C9C3B9':'#E4E0D9', '#2E9E6B':'#8FD3B4', '#E8A33D':'#F4D19E' };
        return rows.map(r => ({ label: r.label, label2: this.money(r.v),
          h: (r.v / max * 100).toFixed(1) + '%', color: r.color, fade: fade[r.color] || '#E4E0D9' }));
      })(),
      agentContrib: [
        { label:'Leads qualified by agent', value:'1,204', w:'88%', color:T.accent, foot:'92% of all inbound leads' },
        { label:'Meetings from agent drafts', value:'31', w:'64%', color:T.blue, foot:'64% of all booked meetings' },
        { label:'Fields filled without a human', value:'8,140', w:'87%', color:T.purple, foot:'87% enrichment fill rate' },
        { label:'Rep hours returned per week', value:'6.4h', w:'71%', color:T.green, foot:'Self-reported, 12 reps' }
      ],
      savedReports: [
        { icon:'hgi-analytics-01', name:'Weighted forecast by rep', sub:'Marcus Ihejirika', when:'daily', tone:'accent' },
        { icon:'hgi-chart-average', name:'Stage conversion + velocity', sub:'RevOps', when:'weekly', tone:'blue' },
        { icon:'hgi-bot', name:'Agent acceptance rate', sub:'Priya Nandakumar', when:'weekly', tone:'purple' },
        { icon:'hgi-alert-02', name:'At-risk deals over $75K', sub:'Sales leadership', when:'Mondays', tone:'amber' },
        { icon:'hgi-database', name:'Enrichment cost per match', sub:'RevOps', when:'monthly', tone:'teal' }
      ].map(r => { const t = this.tone(r.tone);
        return Object.assign({}, r, { bg:t.bg, fg:t.fg, open: () => this.flash('Opening “' + r.name + '”') }); }),

