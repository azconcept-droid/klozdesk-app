import {JSDOM} from 'jsdom';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync('public/app/index.html','utf8');
const dom = new JSDOM(html,{url:'https://test.local/today',runScripts:'outside-only',pretendToBeVisual:true});
const w = dom.window;
w.crypto.randomUUID=()=>crypto.randomUUID();
w.DCLogic = class {
  props = {};
  setState(next,callback) { Object.assign(this.state,next); callback?.(); }
};
const logic = [...w.document.scripts].find(s=>s.textContent.includes('class Component extends DCLogic'));
w.eval(logic.textContent+'\nwindow.App = Component;');
for(const width of [320,1440]) for(const role of ['owner','finance','manager','rep']){
  const workspaceId='ws';
  const team={workspaceId,role,members:[],inbox:[],invites:[]};
  const user={id:role==='owner'?workspaceId:'member',name:'Ada'};
  let personalSettings={notifications:{approvals:true,followups:false,agentErrors:true}};
  const create=(used=false)=>{
    const app=new w.App();
    const data={workspaceId,user,workspaceDeals:[],fieldDefs:[],...(used?{onboarding:{industry:'Other',status:'completed'}}:{})};
    app.setState({...data,w:width,online:true,signedIn:true,team,settingsLoaded:true,personalSettings,journeyGate:'loading'});
    app.initGuide(data);
    assert.equal(app.renderVals().showApp,false);
    app.welcomeMember(team);
    app.request=async (url,method,body)=>{
      assert.equal(url,'/api/account');
      personalSettings=JSON.parse(JSON.stringify(body.preferences));
    };
    return app;
  };
  w.localStorage.clear();
  if(role==='owner')assert.equal(create(true).renderVals().showJourney,false);
  const app=create();
  assert.equal(app.state.journeyGate,'active');
  const before=app.workspaceSnapshot();
  const first={source:'first',dealId:'new',company:'Harbour',text:'next action: Send proposal',channel:'gmail',consent:true,currency:'USD'};
  const project=input=>app.journeyCapture(app.state,input,input.source);
  assert(project({...first,consent:false}).error);
  assert(project({...first,dealId:'missing'}).error);
  const changes=project(first);
  assert.equal(changes.captures[0].channel,'gmail');
  assert.equal(changes.workspaceDeals[0].currency,'USD');
  assert.equal(changes.captures[0].dealId,changes.workspaceDeals[0].id);
  assert.equal(changes.proposals[0].edited,'Send proposal');
  assert(changes.proposals.every(x=>x.status==='pending'));
  assert.equal(app.workspaceSnapshot(),before);
  const withDeal={...app.state,...changes};
  assert(app.journeyCapture(withDeal,first,'duplicate').error);
  assert(app.journeyCapture(withDeal,{...first,dealId:changes.workspaceDeals[0].id},'duplicate').error);
  const secondNote=app.journeyCapture(withDeal,{...first,dealId:changes.workspaceDeals[0].id,text:'amount: 6500'},'second');
  assert.equal(secondNote.captures.length,2);
  assert.equal(secondNote.workspaceDeals,undefined);
  await app.saveJourney({step:'decision',focus:role,goal:'review',next:'review'});
  assert.equal(app.workspaceSnapshot(),before);
  const second=create();
  assert.equal(second.renderVals().guideConfig.journey.step,'decision');
  assert.equal(second.myRole(),role);
  await second.saveJourney({step:'done',focus:role,goal:'review',next:'review'});
  assert.equal(second.renderVals().showApp,true);
  second.recordGuide({completed:1});
  assert.equal(personalSettings.notifications.followups,false);
  assert.equal(create().renderVals().showJourney,false);
  assert.equal(second.renderVals().guideConfig.journey.step,'done');
  assert.equal(second.state.personalSettings.practice['other:'+role],undefined);
  assert.equal(second.state.personalSettings.practice['ws:'+(role==='owner'?'rep':'owner')],undefined);
}
console.log('First run and account resume passed for four roles at two widths');
// Invitation links must switch an empty personal workspace before the owner form appears.
{
 const app=new w.App();
 const personal={workspaceId:'personal',user:{id:'personal'},fieldDefs:[],workspaceDeals:[]};
 app.setState({...personal,journeyGate:'loading',settingsLoaded:true,team:{workspaceId:'personal',role:'owner'}});
 app.initGuide(personal);
 app._saved=app.workspaceSnapshot();
 w.sessionStorage.setItem('kd-pending-invite','a'.repeat(64));
 app.welcomeMember(app.state.team);
 assert.equal(app.state.journeyGate,'loading');
 let selected='';
 app.request=async()=>({result:{workspaceId:'invited'}});
 app.switchWorkspace=async id=>{selected=id;app.setState({workspaceId:id})};
 await app.redeemPendingInvite();
 assert.equal(selected,'invited');
}
w.close();
