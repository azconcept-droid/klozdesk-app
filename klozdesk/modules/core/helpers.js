//@ Shared helpers: tone, money, charts, flash
  isRepRole(role = this.myRole()) {
    return ['rep','sales_rep','field_rep','tech_lead'].includes(role);
  }
  journeyRole(role = this.myRole()) {
    return this.isRepRole(role) ? 'rep' : role;
  }
  assignmentPeople(){
    const s=this.state,people=new Map();
    const add=(id,name)=>{if(id&&name)people.set(id,{id,label:name})};
    if(s.team?.workspaceId===s.workspaceId){
      const ownerMember=(s.team.members||[]).find(m=>m.role==='owner');
      add(ownerMember?.user_id||s.user?.id,s.user?.name||s.user?.email||ownerMember?.name||ownerMember?.email);
      for(const m of s.team.members||[])add(m.user_id,m.name||m.email);
    } else {
      add(s.user?.id,s.user?.name||s.user?.email);
    }
    return [...people.values()];
  }
  activityLabel(e) {
    const labels = {
      'payment.report':['Payment report','submitted for verification'],
      'payment.verify':['Payment','verified'],
      'payment.reject':['Payment report','rejected'],
      'task.add':['Task','assigned'],
      'task.close':['Task','completed']
    };
    const [field,decision]=Object.hasOwn(labels,e.kind)?labels[e.kind]:[e.field,e.decision];
    return {field,decision,title:field+' · '+decision};
  }
  tone(t) {
    const m = {
      accent:[T.accentSoft,T.accentFg,T.accent], green:[T.greenSoft,T.greenFg,T.green],
      red:[T.redSoft,T.redFg,T.red], amber:[T.amberSoft,T.amberFg,T.amber],
      blue:[T.blueSoft,T.blueFg,T.blue], purple:[T.purpleSoft,T.purpleFg,T.purple],
      teal:[T.tealSoft,T.tealFg,T.teal], neutral:['#F1EFEA','#6E6A63','#C9C3B9']
    };
    const v = m[t] || m.neutral;
    return { bg:v[0], fg:v[1], solid:v[2] };
  }
  money(n, currency = 'NGN') {
    const num = Number(n);
    const safe = Number.isFinite(num) ? (num === 0 ? 0 : num) : 0;
    if (typeof KdPillars !== 'undefined' && KdPillars.formatMoney) return KdPillars.formatMoney(safe, currency);
    const code = String(currency || 'NGN').trim().toUpperCase();
    const sym = { NGN:'₦', USD:'$', GBP:'£', EUR:'€' }[code] || '₦';
    return sym + safe.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  chartRows(mode) {
    if (mode === 'By owner') return ['Alex Reyes','Sam Okafor','Dana Whitlock']
      .map(o => DEALS.filter(d => d.owner === o).reduce((a, b) => a + b.value, 0));
    if (mode === 'By month') return [214500, 271000, 153000, 112000];
    return STAGES.map(st => DEALS.filter(d => d.stage === st.name).reduce((a, b) => a + b.value, 0));
  }
  chartMax(mode) {
    const peak = Math.max.apply(null, this.chartRows(mode)) / 1000;
    const step = peak > 240 ? 60 : peak > 120 ? 30 : 15;
    return Math.max(step, Math.ceil(peak / step) * step);
  }
  flash(msg) { this.setState({ toast: msg }); clearTimeout(this._t); this._t = setTimeout(() => this.setState({ toast: '' }), 2400); }
