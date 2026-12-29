//@ Sample deals, stages, contacts, companies, approvals, runs (synthetic)
const STAGES = [
  {name:'Discovery', color:'#C9C3B9'},
  {name:'Qualified', color:'#4B7BEC'},
  {name:'Evaluation', color:'#8B6DE0'},
  {name:'Proposal', color:'#E8A33D'},
  {name:'Committed', color:'#2E9E6B'}
];

const DEALS = [
  {
    "id": "d1",
    "company": "Kora Fintech Studio",
    "initial": "KFS",
    "product": "Web + Mobile App Rebuild (16-week build)",
    "value": 45000000,
    "stage": "Evaluation",
    "prob": 0,
    "owner": "Sample rep",
    "ownerInitial": "SR",
    "risk": "",
    "agentNote": "",
    "lastTouch": "Sample",
    "closeDate": "Unknown",
    "age": "Sample",
    "signal": "Sample deal \u00b7 synthetic data",
    "signalTone": "neutral",
    "hq": "Lagos",
    "size": "Sample software agency deal",
    "arr": "Unknown",
    "sample": true
  },
  {
    "id": "d2",
    "company": "Lekki Cold Chain",
    "initial": "LCC",
    "product": "250 kWp commercial solar + storage",
    "value": 32000000,
    "stage": "Proposal",
    "prob": 0,
    "owner": "Sample rep",
    "ownerInitial": "SR",
    "risk": "",
    "agentNote": "",
    "lastTouch": "Sample",
    "closeDate": "Unknown",
    "age": "Sample",
    "signal": "Sample deal \u00b7 synthetic data",
    "signalTone": "neutral",
    "hq": "Lagos",
    "size": "Sample commercial EPC deal",
    "arr": "Unknown",
    "sample": true
  },
  {
    "id": "d3",
    "company": "Meridian Advisory Group",
    "initial": "MAG",
    "product": "Enterprise ERP Rollout & Retainer",
    "value": 28000000,
    "stage": "Discovery",
    "prob": 0,
    "owner": "Sample rep",
    "ownerInitial": "SR",
    "risk": "",
    "agentNote": "",
    "lastTouch": "Sample",
    "closeDate": "Unknown",
    "age": "Sample",
    "signal": "Sample deal \u00b7 synthetic data",
    "signalTone": "neutral",
    "hq": "Abuja",
    "size": "Sample B2B consulting deal",
    "arr": "Unknown",
    "sample": true
  },
  {
    "id": "d4",
    "company": "Atlantic Freight Systems",
    "initial": "AFS",
    "product": "Fleet SaaS License (120 seats)",
    "value": 54000000,
    "stage": "Qualified",
    "prob": 0,
    "owner": "Sample rep",
    "ownerInitial": "SR",
    "risk": "",
    "agentNote": "",
    "lastTouch": "Sample",
    "closeDate": "Unknown",
    "age": "Sample",
    "signal": "Sample deal \u00b7 synthetic data",
    "signalTone": "neutral",
    "hq": "Port Harcourt",
    "size": "Sample B2B SaaS deal",
    "arr": "Unknown",
    "sample": true
  }
];

const AV = [
  {bg:BRAND.soft, fg:BRAND.hover}, {bg:'#EFF4FD', fg:'#2E5AAB'}, {bg:'#E9F7EF', fg:'#1D7A4C'},
  {bg:'#F3F0FD', fg:'#5B44A8'}, {bg:'#FDF3E3', fg:'#96631A'}, {bg:'#E6F6F4', fg:'#0C7367'}
];

const CONTACTS = [
  {id:'c1', name:'Priya Raman', initials:'PR', title:'VP Engineering', company:'Bluefield Credit Union', email:'p.raman@bluefieldcu.org', phone:'+1 916 555 0148', intent:84, fill:92, signals:['New hire','Pricing page 4×'], owner:'Sam Okafor', lastTouch:'4h ago', seq:'Fintech infra · Q3'},
  {id:'c2', name:'Dominic Hale', initials:'DH', title:'Head of Payments', company:'Northwind Payments', email:'dhale@northwindpay.com', phone:'+1 512 555 0192', intent:78, fill:88, signals:['Champion','Quiet 11d'], owner:'Alex Reyes', lastTouch:'2d ago', seq:'—'},
  {id:'c3', name:'Marcus Vale', initials:'MV', title:'Director, Treasury Ops', company:'Sable Treasury', email:'m.vale@sabletreasury.com', phone:'+1 312 555 0177', intent:66, fill:74, signals:['Legal stalled'], owner:'Dana Whitlock', lastTouch:'8d ago', seq:'Treasury ABM'},
  {id:'c4', name:'Elena Duarte', initials:'ED', title:'CTO', company:'Pier39 Neobank', email:'elena@pier39.io', phone:'+1 415 555 0136', intent:71, fill:96, signals:['Series B','Hiring 6 eng'], owner:'Sam Okafor', lastTouch:'2d ago', seq:'Fintech infra · Q3'},
  {id:'c5', name:'Tobias Krenn', initials:'TK', title:'Chief Risk Officer', company:'Corvus Bank', email:'t.krenn@corvusbank.com', phone:'+1 704 555 0121', intent:59, fill:81, signals:['Security review'], owner:'Alex Reyes', lastTouch:'6h ago', seq:'—'},
  {id:'c6', name:'Saoirse Bell', initials:'SB', title:'VP Compliance', company:'Alder & Finch', email:'sbell@alderfinch.com', phone:'+1 212 555 0163', intent:88, fill:69, signals:['Stack change','Webinar'], owner:'Sam Okafor', lastTouch:'1d ago', seq:'Compliance leaders'},
  {id:'c7', name:'Ravi Anand', initials:'RA', title:'Head of Lending Tech', company:'Ironvale Lending', email:'r.anand@ironvale.com', phone:'+1 615 555 0158', intent:52, fill:77, signals:['Single thread'], owner:'Dana Whitlock', lastTouch:'3d ago', seq:'—'},
  {id:'c8', name:'Nadia Farrow', initials:'NF', title:'SVP Operations', company:'Meridian Trust', email:'n.farrow@meridiantrust.com', phone:'+1 215 555 0184', intent:44, fill:58, signals:['New VP Ops'], owner:'Dana Whitlock', lastTouch:'5d ago', seq:'Ops ABM'}
];

const COMPANIES = [
  {name:'Bluefield Credit Union', initials:'BC', industry:'Credit union', size:'310', revenue:'$44M', stack:['Fiserv','Snowflake','Okta'], funding:'—', deals:'1 open · $47K', fill:92},
  {name:'Northwind Payments', initials:'NP', industry:'Payments infra', size:'420', revenue:'$61M', stack:['AWS','Kafka','Datadog'], funding:'Series C · $75M', deals:'1 open · $86K', fill:88},
  {name:'Corvus Bank', initials:'CB', industry:'Regional bank', size:'2,100', revenue:'$540M', stack:['Azure','Temenos'], funding:'Public', deals:'1 open · $118K', fill:81},
  {name:'Pier39 Neobank', initials:'PN', industry:'Neobank', size:'95', revenue:'$12M', stack:['GCP','Plaid','Unit'], funding:'Series B · $40M', deals:'1 open · $41K', fill:96},
  {name:'Alder & Finch', initials:'AF', industry:'RegTech services', size:'240', revenue:'$36M', stack:['AWS','dbt','Looker'], funding:'Series A · $18M', deals:'1 open · $58K', fill:69},
  {name:'Ironvale Lending', initials:'IL', industry:'Consumer lending', size:'1,250', revenue:'$210M', stack:['Oracle','Mulesoft'], funding:'PE-backed', deals:'1 open · $112K', fill:77}
];

const AGENTS = [
  {id:'sdr', name:'SDR Agent', icon:'hgi-mail-send-01', tone:'accent', desc:'Qualifies inbound + imported leads against ICP, drafts first-touch outreach, answers product questions from the knowledge base.', runs:'184', success:'91%', last:'2 min ago', policy:'manual', status:'Active', queue:4},
  {id:'enrich', name:'Enrichment Agent', icon:'hgi-database', tone:'purple', desc:'Waterfalls providers per field until a value is found, auto-fills firmographics on create, re-enriches on signal.', runs:'1,260', success:'86%', last:'40 sec ago', policy:'auto', status:'Active', queue:1},
  {id:'meeting', name:'Meeting Agent', icon:'hgi-calendar-03', tone:'blue', desc:'Builds pre-meeting briefs 30 min ahead, summarises recorded calls, proposes CRM field updates for approval.', runs:'96', success:'94%', last:'18 min ago', policy:'notify', status:'Active', queue:1},
  {id:'forecast', name:'Forecast Agent', icon:'hgi-analytics-01', tone:'teal', desc:'Scores win probability, raises deal-risk flags, rolls rep numbers into the team forecast.', runs:'52', success:'—', last:'1 hr ago', policy:'auto', status:'Active', queue:1}
];

const POLICIES = [
  {id:'auto', label:'Auto-approve', desc:'Agent writes immediately. Logged, reversible, no human step.', icon:'hgi-flash'},
  {id:'notify', label:'Notify + auto after timeout', desc:'Rep is notified; if untouched for the timeout window the action proceeds.', icon:'hgi-clock-01'},
  {id:'manual', label:'Manual approve only', desc:'Nothing leaves the agent until a human approves it. Highest trust, slowest.', icon:'hgi-lock'}
];

const APPROVALS = [
  {id:'a1', agent:'SDR Agent', tone:'accent', kind:'email', title:'First-touch email to Priya Raman', record:'Bluefield Credit Union · $47K', when:'9 min ago', wait:'9 min', policy:'manual', confidence:'0.86',
   why:['ICP fit 88 — credit union, 310 employees, US, evaluating KYC vendors','Intent: pricing page 4× in 6 days, opened Q2 webinar replay','New hire signal: VP Engineering started 5 weeks ago'],
   email:{to:'p.raman@bluefieldcu.org', subject:'KYC orchestration without the 9-month core project', body:'Priya — congrats on the move to Bluefield. Teams stepping into a KYC rebuild usually inherit the same problem: the orchestration layer is welded to the core, so every provider swap becomes a release.\n\nWe let three credit unions your size route KYC providers per-rule without touching the core — one of them cut manual review queues 41% in a quarter.\n\nWorth 20 minutes to see whether the same shape fits Bluefield?', tokens:['first name','recent role change','peer proof point']}},
  {id:'a2', agent:'Meeting Agent', tone:'blue', kind:'fields', title:'3 field updates from yesterday\'s call', record:'Northwind Payments · $86K', when:'34 min ago', wait:'34 min', policy:'notify',  confidence:'0.79',
   why:['Source: Zoom recording "Northwind · technical deep dive" (48 min)','Dominic committed to a security review by Oct 3','Budget owner named for the first time (CFO, Lena Ortiz)'],
   diffs:[{field:'Stage', from:'Evaluation', to:'Proposal'},{field:'Close date', from:'Nov 14, 2026', to:'Oct 24, 2026'},{field:'Next step', from:'Send integration doc', to:'Security review w/ CFO — Oct 3'}]},
  {id:'a3', agent:'SDR Agent', tone:'accent', kind:'disqualify', title:'Disqualify lead: Jonas Feld', record:'Nordic Ledger AB · inbound demo form', when:'1 hr ago', wait:'1 hr', policy:'manual', confidence:'0.93',
   why:['Headcount 12 — below the 100-employee ICP floor','No payments or lending infrastructure in detected stack','Region: Sweden — outside launch coverage for v1'],
   evidence:[{k:'Headcount', v:'12 (LinkedIn, Clearbit)'},{k:'Detected stack', v:'Stripe Checkout, Notion'},{k:'ICP fit score', v:'21 / 100'}]},
  {id:'a4', agent:'Enrichment Agent', tone:'purple', kind:'batch', title:'Re-enrich 42 records on funding signal', record:'Companies · funding round detected', when:'1 hr ago', wait:'1 hr', policy:'auto', confidence:'0.88',
   why:['42 accounts raised a round in the last 30 days','Waterfall will refresh headcount, revenue band and stack','Estimated provider cost: $12.60 for the batch'],
   evidence:[{k:'Records', v:'42 companies'},{k:'Fields per record', v:'6 (waterfall)'},{k:'Route after', v:'SDR Agent re-qualification'}]},
  {id:'a5', agent:'SDR Agent', tone:'accent', kind:'email', title:'LinkedIn note to Marcus Vale', record:'Sable Treasury · $73.5K', when:'2 hr ago', wait:'2 hr', policy:'manual', confidence:'0.72',
   why:['Deal stalled 8 days in legal review','Marcus opened the last two emails but did not reply','Second thread recommended: legal counsel is the blocker'],
   email:{to:'linkedin.com/in/marcusvale', subject:'LinkedIn connection note (280 char limit)', body:'Marcus — I know MSA review is where treasury projects go quiet. We have a pre-reviewed DPA and a redline summary your counsel can skim in 10 minutes. Want me to send it over so legal is not the thing that decides the timeline?', tokens:['blocker reference','offer of artefact']}},
  {id:'a6', agent:'Forecast Agent', tone:'teal', kind:'fields', title:'Flag Ironvale as at-risk + notify manager', record:'Ironvale Lending · $112K', when:'3 hr ago', wait:'3 hr', policy:'notify', confidence:'0.81',
   why:['Single stakeholder for 19 days at Proposal','No multithreading despite 2 attempts','Win probability fell 74 → 66 this week'],
   diffs:[{field:'Risk flag', from:'None', to:'Single-threaded · high'},{field:'Forecast category', from:'Best case', to:'Pipeline'}]},
  {id:'a7', agent:'SDR Agent', tone:'accent', kind:'answer', title:'Answer inbound SOC 2 question', record:'Halden Fintech · $96.5K', when:'4 hr ago', wait:'4 hr', policy:'manual', confidence:'0.9',
   why:['Question arrived on the shared inbox at 08:12','Answer assembled from Trust Center + 2 won-deal security reviews','No pricing or roadmap claims in the draft'],
   email:{to:'security@haldenfintech.com', subject:'Re: SOC 2 scope + subprocessor list', body:'Yes — SOC 2 Type II, audited annually, report available under NDA. Scope covers the CRM platform, the agent runtime and the enrichment pipeline.\n\nSubprocessor list and our data-retention policy for third-party enriched data are both linked in the Trust Center. Happy to walk your team through the agent audit trail, which is usually the part security teams want to see.', tokens:['knowledge base: Trust Center','2 past security reviews']}}
];

const RUNS = [
  {time:'14:42:08', agent:'SDR Agent', tone:'accent', record:'Bluefield Credit Union', action:'Drafted first-touch email', source:'Enriched fields + KB', status:'Pending approval', st:'amber', run:'run_8f21c4'},
  {time:'14:38:51', agent:'Enrichment Agent', tone:'purple', record:'Pier39 Neobank', action:'Filled revenue band from provider 2', source:'Waterfall · Clearbit → Apollo', status:'Auto-approved', st:'green', run:'run_8f2199'},
  {time:'14:31:02', agent:'Meeting Agent', tone:'blue', record:'Northwind Payments', action:'Proposed 3 field updates', source:'Zoom transcript', status:'Pending approval', st:'amber', run:'run_8f2140'},
  {time:'14:12:44', agent:'Forecast Agent', tone:'teal', record:'Ironvale Lending', action:'Win probability 74 → 66', source:'Activity + stage age', status:'Auto-approved', st:'green', run:'run_8f20b7'},
  {time:'13:58:19', agent:'SDR Agent', tone:'accent', record:'Nordic Ledger AB', action:'Recommended disqualification', source:'ICP rules v4', status:'Pending approval', st:'amber', run:'run_8f2044'},
  {time:'13:40:07', agent:'Enrichment Agent', tone:'purple', record:'Alder & Finch', action:'Tech-stack change detected', source:'BuiltWith', status:'Auto-approved', st:'green', run:'run_8f1fd2'},
  {time:'13:22:55', agent:'SDR Agent', tone:'accent', record:'Terrace Capital', action:'Re-engage email sent', source:'Sequence step 4', status:'Approved by Sam O.', st:'green', run:'run_8f1f61'},
  {time:'12:47:31', agent:'Meeting Agent', tone:'blue', record:'Halden Fintech', action:'Pre-meeting brief delivered', source:'Calendar + CRM history', status:'Auto-approved', st:'green', run:'run_8f1e88'},
  {time:'12:15:12', agent:'SDR Agent', tone:'accent', record:'Vail Mutual', action:'Outreach blocked — masked field', source:'Guardrail: contract value', status:'Blocked', st:'red', run:'run_8f1dc0'},
  {time:'11:52:40', agent:'Enrichment Agent', tone:'purple', record:'42 companies', action:'Batch re-enrichment queued', source:'Funding signal', status:'Pending approval', st:'amber', run:'run_8f1d14'}
];

const SEQUENCES = [
  {name:'Fintech infra · Q3', steps:6, active:184, reply:'11.4%', meetings:14, status:'Live', color:'#2E9E6B'},
  {name:'Compliance leaders', steps:5, active:96, reply:'8.9%', meetings:6, status:'Live', color:'#2E9E6B'},
  {name:'Treasury ABM', steps:7, active:41, reply:'14.2%', meetings:9, status:'Live', color:'#2E9E6B'},
  {name:'Re-engage · stalled deals', steps:4, active:23, reply:'6.1%', meetings:2, status:'Paused', color:'#C9C3B9'},
  {name:'Ops ABM', steps:5, active:0, reply:'—', meetings:0, status:'Draft', color:'#E8A33D'}
];

const STEPS = [
  {n:1, channel:'Email', icon:'hgi-mail-01', tone:'accent', label:'Problem-first intro', delay:'Day 0', open:'62%', reply:'7.1%', draft:true,
   subject:'KYC orchestration without the 9-month core project',
   body:'{{first_name}} — congrats on the move to {{company}}. Teams stepping into a KYC rebuild usually inherit the same problem: the orchestration layer is welded to the core.\n\nWe let three credit unions your size route providers per-rule without touching the core.\n\nWorth 20 minutes?',
   tokens:['first_name','company','peer_proof']},
  {n:2, channel:'LinkedIn', icon:'hgi-user-multiple-02', tone:'blue', label:'Connect + light note', delay:'Wait 2 days', open:'44% accept', reply:'—', draft:false},
  {n:3, channel:'Email', icon:'hgi-mail-01', tone:'accent', label:'Peer proof + metric', delay:'Wait 3 days', open:'51%', reply:'4.8%', draft:true,
   subject:'How {{peer_company}} cut manual review 41%',
   body:'Following up with something concrete: {{peer_company}} routed three KYC providers per-rule and cut manual review queues 41% in one quarter.\n\nI can send the two-page write-up — no call needed.',
   tokens:['peer_company','metric']},
  {n:4, channel:'Task', icon:'hgi-call', tone:'purple', label:'Call attempt (rep)', delay:'Wait 1 day', open:'—', reply:'—', draft:false},
  {n:5, channel:'Email', icon:'hgi-mail-01', tone:'accent', label:'Break-up + resource', delay:'Wait 4 days', open:'38%', reply:'2.9%', draft:false},
  {n:6, channel:'Email', icon:'hgi-mail-01', tone:'accent', label:'Quarterly re-touch', delay:'Wait 30 days', open:'—', reply:'—', draft:false}
];

