//@ Disposable demonstration records; never use these in a workspace save
const GuidedDemo = (() => {
  function create(now=new Date().toISOString()) {
    const day=new Date(now);const date=offset=>new Date(day.getTime()+offset*864e5).toISOString().slice(0,10);
    const workspaceDeals=[
      {id:'guided-epc',company:'Lagos Cold Chain',stage:'Proposal',value:45000000,product:'Commercial energy installation',owner:'Tomi',prob:65,sample:true},
      {id:'guided-software',company:'Meridian Retail',stage:'Evaluation',value:18000000,product:'Three-site software rollout',owner:'Ada',prob:50,sample:true},
      {id:'guided-supply',company:'Rivers Industrial Supply',stage:'Qualified',value:12000000,product:'Quarterly equipment supply',owner:'Chidi',prob:40,sample:true}
    ];
    const reviewedFields={};const reviewHistory=[];
    workspaceDeals.forEach((d,index)=>Object.entries({amount:String(d.value),requirement:d.product,stage:d.stage,'next action':index===0?'Confirm revised scope':index===1?'Schedule technical workshop':'Confirm delivery schedule','next action owner':d.owner,'next action due':date(index===1?-3:2)}).forEach(([field,value])=>{
      reviewedFields[Workflow.key(d.id,field)]=value;
      reviewHistory.unshift({id:'guided-baseline-'+d.id+'-'+field,dealId:d.id,field,previous:'',value,decision:'accepted',actor:'Demo team',when:now});
    }));
    const text='Client email · Lagos Cold Chain\nrequirement: Commercial energy installation with an additional cold room\namount: 60000000\nnext action: Send the revised scope and quote for confirmation\nnext action owner: Tomi\nnext action due: '+date(2);
    return {workspaceDeals,reviewedFields,reviewHistory,captures:[],proposals:[],fieldDefs:[],outbound:[],policy:{signoffAmount:50000000},text};
  }
  return {create};
})();