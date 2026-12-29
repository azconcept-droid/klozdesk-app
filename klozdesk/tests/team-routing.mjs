// Run from platform after build:app. Exercise the built component without a network session.
import {JSDOM} from 'jsdom';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync('public/app/index.html','utf8');
const dom = new JSDOM(html,{url:'https://test.local/today',runScripts:'outside-only',pretendToBeVisual:true});
const w = dom.window;
w.DCLogic = class {
  props = {};
  setState(next) { Object.assign(this.state,next); }
};
const logic = [...w.document.scripts].find(s=>s.textContent.includes('class Component extends DCLogic'));
w.eval(logic.textContent+'\nwindow.App = Component;');
for(const width of [390,1440]) for(const role of ['owner','finance','manager','rep']){
  const app = new w.App();
  const deal={id:'d-test',company:'Lagoon Chillers',owner:'Ada',currency:'NGN',stage:'Proposal',
    paymentMilestones:[{id:'m1',amount:5000,status:'reported'},{id:'m2',amount:6000,status:'verified'}]};
  app.setState({w:width,signedIn:true,workspaceId:'a',user:{id:'b',name:'Ada',email:'a@example.org'},
    team:{workspaceId:'a',role,members:[],inbox:[],invites:[]},workspaceDeals:[deal,{...deal,id:'fixture',sample:true}]});
  for(const path of ['/team','/settings/team']){
    app.setState(app.routeFromPath(path));
    const view=app.renderVals();
    assert(view.isTeamSettings && view.isSettings && !view.isSettingsPanel);
    assert.equal(view.teamOwner,role==='owner');
    assert(view.settingsNavWorkspace.some(x=>x.label==='Team & access'));
  }
  app.go('dashboard');
  const today=app.renderVals();
  assert.equal(today.showWorkload,['owner','manager'].includes(role));
  assert.equal(today.showCollections,role!=='rep');
  assert.match(today.verifiedSummary,/6,000/);
  assert.equal(today.todayLead,role==='owner'||role==='manager');
  assert.equal(today.todayFinance,role==='finance');
  assert.equal(today.todayRep,role==='rep');
  assert.deepEqual(Array.from(today.todayStats,x=>x.label),{
    owner:['Open deal value','Verified','To verify'],
    manager:['Open deals','Due today','Overdue'],
    rep:['My open deals','Due today','Overdue'],
    finance:['To verify','Verified','Scheduled']
  }[role]);
  if(role==='finance'){
    assert.match(today.todayStats[0].value,/5,000/);
    assert.match(today.todayStats[1].value,/6,000/);
    assert.equal(today.hasNextRows,false);
  }
  today.doTodayAction();
  if(role==='owner')assert(app.state.mdSummaryOpen);
  else assert.equal(app.state.screen,role==='rep'?'capture':'queue');
  app.go('queue');
  const review=app.renderVals();
  assert.equal(review.paymentQueueVisible,['owner','finance'].includes(role));
  assert.equal(review.pendingPayments.length,1);
  if(review.paymentQueueVisible){
    review.pendingPayments[0].open();
    assert.equal(app.state.screen,'deal');
    assert.equal(app.state.dealId,deal.id);
    assert.equal(review.globalEmpty,false);
    const mixed = app.renderVals();
    assert.equal(mixed.canVerifyPayment,true);
    assert.equal(mixed.hasAnyPaymentClaimed,true);
    assert.equal(mixed.hasAnyPaymentVerified,false);
  }
  w.localStorage.clear();
  app._practice=null;
  app.openGuide();
  app.guideNavigate(0);
  const before=app.workspaceSnapshot();
  app.passPractice(0);
  app.closeGuide();
  assert.equal(app.guideProgress().completed,1);
  const adaSettings=app.state.personalSettings;
  app.setState({personalSettings:{},user:{id:'another',name:'Ben'}});
  assert.equal(app.guideProgress().completed,0);
  app.setState({personalSettings:adaSettings,user:{id:'b',name:'Ada'},team:{...app.state.team,role:role==='owner'?'finance':'owner'}});
  assert.equal(app.guideProgress().completed,0);
  app.setState({team:{...app.state.team,role},workspaceId:'other'});
  assert.equal(app.guideProgress().completed,0);
  app.setState({workspaceId:'a'});
  app.guideNavigate(1);
  app.passPractice(1);
  app.passPractice(2);
  assert.equal(app.guideProgress().completed,3);
  assert.equal(app.workspaceSnapshot(),before);
  app.guideWork('review');
  assert(app.renderVals().isQueue);
  assert(app.guideProgress().live.includes('review'));
  app.go('money',{teamTab:'audit'});
  assert(app.renderVals().isTeamSettings && app.state.teamTab==='audit');
}
assert(!html.includes('Money &amp; Team') && !html.includes('Money & Team'));
w.close();
console.log('Passed 4 roles × 2 viewport states');
