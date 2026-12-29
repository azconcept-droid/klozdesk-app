import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { buildSync } from 'esbuild';

const source = readFileSync('klozdesk/modules/core/workflow.js', 'utf8');
const rules = buildSync({ entryPoints: ['src/lib/klozdesk-rules.ts'], bundle: true, format: 'iife', globalName: 'KlozRules', write: false, target: 'es2019' }).outputFiles[0].text;

const run = (expression: string) =>
  vm.runInNewContext(`
const DEALS = [];
${rules}
${source}
const base = { user:{name:'Ada',id:'u1'}, captures:[], proposals:[], reviewHistory:[], reviewedFields:{}, workspaceDeals:[{id:'real',company:'Test site',owner:'Ada',stage:'Discovery',value:0,sample:false}], outbound:[] };
${expression}
`, { Date, JSON, Math, Number, String, Object, Array, Set, Map, RegExp, Boolean, Promise, console });

describe('Dec 21+ workflow rules (pure Workflow module)', () => {
  it('requires task, owner and due date to be reviewed together', () => {
    const res = run(`
      const c = Workflow.capture(base,{text:'Next action: Send revised quote\\nNext action owner: Ada\\nNext action due: 2026-12-30',dealId:'real',consent:true},'s1','2026-12-22T10:00:00.000Z');
      const s = {...base,...c};
      const first = s.proposals.find(p=>p.field==='next action');
      const r = Workflow.review(s,first.id,'accepted','Ada','2026-12-22T10:01:00.000Z','sales_rep');
      ({count:r.reviewedFields?Object.keys(r.reviewedFields).length:0, error:r.error||'', action:r.reviewedFields?r.reviewedFields['real:next action']:null});
    `);
    expect(res.error).toBe('');
    expect(res.count).toBe(3);
    expect(res.action).toBe('Send revised quote');
  });

  it('rejects incomplete legacy single next-action approval when owner/due are missing', () => {
    const res = run(`
      const s = {...base, proposals:[{id:'p1',sourceId:'s1',dealId:'real',field:'next action',previous:'',edited:'Call buyer',quote:'Call buyer',status:'pending',createdAt:'2026-12-22T10:00:00.000Z'}]};
      Workflow.review(s,'p1','accepted','Ada','2026-12-22T10:01:00.000Z','sales_rep').error;
    `);
    expect(String(res)).toMatch(/Capture the task, owner and due date together/);
  });

  it('records task and payment operations in the ledger with finance gate on reconciliation', () => {
    const res = run(`
      const t = Workflow.operation(base,'real','task.add',{value:'Inspect site',owner:'Ada',due:'2026-12-29'},'t1','2026-12-22T10:00:00.000Z','sales_rep');
      const t1 = Workflow.operation(base,'real','task.add',{value:'Inspect site',owner:'Ada',due:'2026-12-29'},'t1','2026-12-22T10:00:00.000Z','sales_rep');
      const pr = Workflow.operation({...base,reviewHistory:t1.reviewHistory||[]},'real','payment.report',{value:'Deposit reported',kobo:50000000,reference:'BNK-100'},'p1','2026-12-22T10:05:00.000Z','sales_rep');
      const s2 = {...base,reviewHistory:[...(pr.reviewHistory||[]),...(t1.reviewHistory||[])]};
      const badV = Workflow.operation(s2,'real','payment.verify',{value:'Verify deposit',kobo:50000000,reference:'BNK-100',target:'p1'},'v1','2026-12-22T10:10:00.000Z','sales_rep');
      const goodV = Workflow.operation(s2,'real','payment.verify',{value:'Verify deposit',kobo:50000000,reference:'BNK-100',target:'p1'},'v1','2026-12-22T10:10:00.000Z','finance');
      ({terr:t1.error||'', perr:pr.error||'', bad:badV.error||'', good:goodV.error||'', verified:goodV.reviewHistory?Workflow.ledger({...s2,reviewHistory:goodV.reviewHistory},'real').verified:0});
    `);
    expect(res.bad).toBe('Only finance or the workspace owner can reconcile payments.');
    expect(res.good).toBe('');
    expect(res.verified).toBe(50000000);
  });
});
