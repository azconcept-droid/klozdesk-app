//@ PRD roles: rep, manager, finance, owner (synthetic)
// PRD roles: rep, manager, finance, owner. All names and figures are synthetic sample data.
const PERSONAS = {
  rep:{key:'rep', name:'Tunde Adebayo', initials:'TA', short:'Rep', role:'Sales rep · sample data',
    greeting:'Good morning, Tunde', summary:'Next actions are prepared from your team\'s authorized evidence.',
    kpis:[
      {label:'Ready for you', value:'3', delta:'sample', tone:'accent', bar:'60%', color:BRAND.primary, foot:'Prepared next actions', icon:'hgi-inbox'},
      {label:'Changes to review', value:'0', delta:'live', tone:'amber', bar:'40%', color:'#E8A33D', foot:'Proposed field changes', icon:'hgi-tick-02'},
      {label:'Overdue', value:'1', delta:'sample', tone:'red', bar:'20%', color:'#C93B31', foot:'Past confirmed due date', icon:'hgi-clock-01'},
      {label:'Active deals', value:'5', delta:'sample', tone:'neutral', bar:'50%', color:'#4B7BEC', foot:'Assigned to you', icon:'hgi-layout-table-01'}
    ],
    focus:{title:'Your next actions', subtitle:'Sample data · ordered by blocked, overdue, due soon, then new', cta:'Open Review', target:'queue',
      rows:[
        {initials:'KF', a:'Kora Fintech Studio · mobile scope', b:'Discovery call added iOS app — confirm scope before revising proposal', c:'Today', tag:'Decide', tone:'accent', to:'queue'},
        {initials:'LC', a:'Lekki Cold Chain · commercial solar', b:'Customer follow-up email drafted — approve exact text', c:'Due', tag:'Approve', tone:'blue', to:'queue'},
        {initials:'MA', a:'Meridian Advisory · ERP rollout', b:'Proposal v2 superseded by delivery note — no due date confirmed', c:'—', tag:'Conflict', tone:'amber', to:'queue'},
        {initials:'AF', a:'Atlantic Freight · 120 seats', b:'Handoff to solutions team overdue by 2 days', c:'2d', tag:'Overdue', tone:'red', to:'pipeline'}
      ]}},
  mgr:{key:'mgr', name:'Ngozi Eze', initials:'NE', short:'Manager', role:'Sales manager · sample data',
    greeting:'Good morning, Ngozi', summary:'Team view: work waiting on your reps and decisions that need you.',
    kpis:[
      {label:'Team items waiting', value:'9', delta:'sample', tone:'amber', bar:'55%', color:'#E8A33D', foot:'Across 4 reps', icon:'hgi-inbox'},
      {label:'High-impact approvals', value:'0', delta:'live', tone:'accent', bar:'30%', color:BRAND.primary, foot:'Need a manager', icon:'hgi-shield-01'},
      {label:'Overdue handoffs', value:'2', delta:'sample', tone:'red', bar:'25%', color:'#C93B31', foot:'Sales → delivery', icon:'hgi-clock-01'},
      {label:'Stale quotes', value:'3', delta:'sample', tone:'neutral', bar:'35%', color:'#4B7BEC', foot:'Older than latest evidence', icon:'hgi-alert-02'}
    ],
    focus:{title:'Team work needing attention', subtitle:'Sample data · authorized team view', cta:'Open Deals', target:'pipeline',
      rows:[
        {initials:'TA', a:'Tunde Adebayo', b:'Kora Fintech Studio scope change waiting 1 day', c:'3', tag:'Waiting', tone:'amber', to:'queue'},
        {initials:'FO', a:'Funmi Okoro', b:'Discount above policy on Atlantic Freight', c:'1', tag:'Approve', tone:'accent', to:'queue'},
        {initials:'KB', a:'Kelechi Bello', b:'Lekki Cold Chain handoff overdue', c:'2', tag:'Overdue', tone:'red', to:'pipeline'},
        {initials:'AM', a:'Aisha Musa', b:'All caught up', c:'0', tag:'Clear', tone:'green', to:'pipeline'}
      ]}},
  fin:{key:'fin', name:'Chidi Nwosu', initials:'CN', short:'Finance', role:'Finance · sample data',
    greeting:'Good morning, Chidi', summary:'Payment evidence to verify. Payment status stays separate from deal stage.',
    kpis:[
      {label:'Receipts to verify', value:'2', delta:'sample', tone:'amber', bar:'40%', color:'#E8A33D', foot:'Uploaded by reps', icon:'hgi-credit-card'},
      {label:'Unverified', value:'1', delta:'sample', tone:'red', bar:'20%', color:'#C93B31', foot:'No authoritative verification', icon:'hgi-alert-02'},
      {label:'Possible duplicates', value:'1', delta:'sample', tone:'neutral', bar:'20%', color:'#4B7BEC', foot:'Same amount and date', icon:'hgi-copy-01'},
      {label:'Quotes awaiting terms', value:'2', delta:'sample', tone:'accent', bar:'40%', color:BRAND.primary, foot:'Need finance review', icon:'hgi-file-01'}
    ],
    focus:{title:'Payment evidence', subtitle:'Sample data · verify before anyone treats a deal as paid', cta:'Open Review', target:'queue',
      rows:[
        {initials:'LC', a:'Lekki Cold Chain · deposit', b:'Bank transfer receipt uploaded — not yet verified', c:'₦—', tag:'Verify', tone:'amber', to:'queue'},
        {initials:'IP', a:'Ikeja Plastics · milestone 1', b:'Matches an earlier receipt — check for duplicate', c:'₦—', tag:'Duplicate?', tone:'red', to:'queue'},
        {initials:'AH', a:'Abuja Hospital Annex · quote v2', b:'Payment terms need finance sign-off', c:'—', tag:'Terms', tone:'blue', to:'queue'}
      ]}},
  own:{key:'own', name:'Bola Ogunleye', initials:'BO', short:'Owner', role:'Workspace owner · sample data',
    greeting:'Good morning, Bola', summary:'Membership, roles and source rules for this workspace.',
    kpis:[
      {label:'Members', value:'7', delta:'sample', tone:'neutral', bar:'70%', color:'#4B7BEC', foot:'Rep, manager, finance, owner', icon:'hgi-user-multiple-02'},
      {label:'Invites pending', value:'1', delta:'sample', tone:'amber', bar:'15%', color:'#E8A33D', foot:'Expires in 5 days', icon:'hgi-mail-01'},
      {label:'Sources enabled', value:'2', delta:'of 4', tone:'accent', bar:'50%', color:BRAND.primary, foot:'Debrief and upload', icon:'hgi-database'},
      {label:'Data requests', value:'0', delta:'live', tone:'green', bar:'5%', color:'#2E9E6B', foot:'Export or deletion', icon:'hgi-shield-01'}
    ],
    focus:{title:'Workspace setup', subtitle:'Sample data · who can act, and what is connected', cta:'Open Settings', target:'sources',
      rows:[
        {initials:'IN', a:'Invite · new finance member', b:'Pending acceptance — can be replaced if it expires', c:'5d', tag:'Pending', tone:'amber', to:'money'},
        {initials:'SR', a:'Source rules', b:'Consent and retention confirmed for debriefs and uploads', c:'OK', tag:'Done', tone:'green', to:'sources'},
        {initials:'EM', a:'Selected email', b:'Staged — not connected in this release', c:'—', tag:'Staged', tone:'neutral', to:'sources'}
      ]}}
};

