// Run after build:app with playwright-core and @sparticuz/chromium. Synthetic workspace, no external delivery.

const {chromium:pw}=await import(process.env.PW_PATH || "playwright-core");
import fs from "node:fs";
import assert from "node:assert/strict";
const chromium=process.env.CHROME_PATH?null:(await import("@sparticuz/chromium")).default;
const browser = await pw.launch({
  executablePath: process.env.CHROME_PATH || await chromium.executablePath(),
  args: chromium?chromium.args.filter(x=>x!=="--single-process"):[],
});
async function journey(width) {
  const p = await browser.newPage({
    viewport: { width, height: width === 360 ? 800 : width === 430 ? 932 : 1024 },
    hasTouch: width < 1000,
  });
  p.setDefaultTimeout(4000);
  const user = { name: "Tunde", id: "u", email: "test@example.org" },
    workspaceId = "u",
    name = "Meridian";
  const deal = {
    company: "Lagoon Chillers",
    id: "test",
    owner: "Ada",
    value: 25000000,
    stage: "Proposal",
    hq: "Lagos",
    product: "30 kW",
    sample: false,
  };
  let data = {
    user,
    workspaceId,
    workspaceName: name,
    revision: 1,
    captures: [],
    proposals: [{id:"older",sourceId:"old",dealId:"test",field:"requirement",previous:"30 kW",edited:"OTHER NOTE",sourceText:"OTHER NOTE",quote:"OTHER NOTE",status:"pending"}],
    reviewHistory: [],
    reviewedFields: { "test:amount": "25000000", "test:requirement": "30 kW" },
    workspaceDeals: [deal],
    onboarding: { industry: "Solar & EPC", status: "completed" },
  };
  const team = {
    role: "owner",
    workspaceId,
    workspaces: [{ id: "u", name, role: "owner" }],
    members: [{ user_id: "former", name: "Chinedu", role: "rep", email: "former@example.org" }],
    invites: [],
    inbox: [],
  };
  const fake = {
    account: {
      ...user,
      preferences: { notifications: { approvals: true, followups: true, agentErrors: true } },
    },
    team,
    settings: {
      settings: {
        agents: { intake: true, extract: true, followup: true, outreach: true },
        retentionDays: 0,
      },
      name,
      settingsRevision: 1,
    },
    ingest: { events: [], keys: [] },
    billing: {
      owner: true,
      usage: { seats: 1, deals: 1, aiDebriefs: 0, intake: 0 },
      revision: 0,
      subscription: {
        mode: "demo",
        plan: "free",
        cycle: "monthly",
        status: "active",
        paymentMethod: "none",
        invoices: [],
      },
    },
  };
  const log = [],
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", async (r) => {
    let u = new URL(r.request().url()),
      path = u.pathname;
    if (u.host !== "test.local") return r.abort();
    if (path.startsWith("/api/")) {
      let key = path.split("/")[2];
      if (
        key === "team" &&
        r.request().method() === "POST" &&
        r.request().postDataJSON().action === "remove"
      )
        team.members = [];
      if (key === "workspace" && r.request().method() === "PUT") {
        Object.assign(data, r.request().postDataJSON().data);
        data.revision++;
      }
      return r.fulfill({ json: key === "workspace" ? data : fake[key] || {} });
    }
    if (path.endsWith("index.html") || path==="/deals" || path==="/today" || path.startsWith("/deals/"))
      return r.fulfill({
        contentType: "text/html",
        body: fs
          .readFileSync("public/app/index.html", "utf8")
          .replace(
            "this.watchConnection();",
            "window.ux=this; this.connectLive=()=>{};this.watchConnection();",
          ),
      });
    if (fs.existsSync("public" + path) && path !== "/") return r.fulfill({ path: "public" + path });
    return r.abort();
  });
  p.on("pageerror", e=>console.log(e.message.slice(0,160)));
  await p.goto("https://test.local/deals");

  const click=async name=>p.getByRole('button',{name,exact:true}).filter({visible:true}).first().click();
  try{
    await p.getByText('Lagoon Chillers',{exact:true}).first().click();
    await click('Capture debrief');
    await p.locator('#capture-text').fill('Requirement: New scope\nNext action: Send offer\nNext action owner: Tunde\nNext action due: 2027-02-01');
    await p.getByRole('checkbox').first().check();
    await click('Capture debrief');
    await p.getByText('All reviews',{exact:true}).first().waitFor();
    assert(!(await p.locator('body').innerText()).includes('OTHER NOTE'));
    await click('Accept value');
    await click('Approve task, owner and date');
    await click('Mark action complete');
    await click('Draft follow-up');
    await p.getByLabel('Recipient email',{exact:true}).fill('buyer@example.org');
    assert((await p.locator('.kd-email-preview').innerText()).includes('Completed: Send offer'));
    await p.context().grantPermissions(['clipboard-write','clipboard-read']);
    p.on('dialog',d=>d.accept());
    await click('Copy email');
    await click('Copy draft');
    await p.waitForTimeout(400);
    assert.equal(data.outbound.length,1);
    await click('Capture buyer response');
    await p.locator('#capture-text').waitFor();
    assert.equal(await p.evaluate(()=>window.ux.state.captureDeal),'test');
    assert.equal(data.proposals.find(x=>x.id==='older').status,'pending');
    assert.equal(await p.getByRole('checkbox').first().isChecked(),false);
    assert.deepEqual(errors,[]);
    console.log('PASS',width);
  }catch(e){console.error(errors,(await p.locator('body').innerText()).slice(0,2000));throw e}
  finally{await p.close()}
}
try{for(const width of [360,430,834,1440])await journey(width)}finally{await browser.close()}
