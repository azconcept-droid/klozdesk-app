// Run from platform after build:app in an isolated test container with playwright-core, @sparticuz/chromium and axe-core.
import chromium from "@sparticuz/chromium";
import { chromium as pw } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await pw.launch({
  executablePath: await chromium.executablePath(),
  args: chromium.args.filter((x) => x !== "--single-process"),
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
    proposals: [],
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
  await p.waitForTimeout(1200);


  const go = async (screen, extra = {}) => {
    await p.evaluate(([screen, extra]) => window.ux.go(screen, extra), [screen, extra]);
    await p.waitForTimeout(180);
  };
  const body = () => p.locator("body").innerText();
  const click = (text) =>
    p.getByText(text, { exact: true }).filter({ visible: true }).first().click();
  const state = (patch) =>
    p.evaluate(
      (patch) => new Promise((resolve) => window.ux.setState(patch, () => resolve(true))),
      patch,
    );
  const room = () => go("deal", { dealId: "test", dealTab: "overview" });
  const word = async (t) => {
    await p
      .waitForFunction((t) => document.body.innerText.toLowerCase().includes(t.toLowerCase()), t, {
        timeout: 1800,
      })
      .catch(() => {
        throw Error("missing " + t);
      });
  };
  const btn = (t) => p.getByRole("button", { name: t, exact: true }).first().click();
  const fill = (label, value) => p.getByLabel(label, { exact: true }).first().fill(value);
  async function test(id, fn) {
    try {
      await fn();
      let over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(over <= 2, "overflow " + over);
      log.push(id + " ok");
    } catch (e) {
      log.push(id + " " + e.message.replace(/\s+/g, " ").slice(0, 440));
      process.exitCode = 1;
    }
  }
  const at = s=>p.locator(s).first();
  const tap = async s=>{if(width<1000)await at(s).tap();else await at(s).click();await p.waitForTimeout(200)};
  const fits=async selector=>{
    const issues=await at(selector).evaluate(root=>[root,...root.querySelectorAll("input,button,h1,h2,p,section,label")].filter(el=>{
      let b=el.getBoundingClientRect();return b.width>0&&(b.left < -1||b.right>innerWidth+1)&&!el.closest("[hidden]");
    }).map(el=>[el.className,Math.round(el.getBoundingClientRect().right)]).slice(0,5));
    assert(!issues.length,JSON.stringify(issues))
  };
  await test("header",async()=>{await fits('.kd-topbar');assert.equal(await p.locator(".kd-header-sync").count(),0)});
  await test("bell",async()=>{await tap(".kd-notif-button");await fits(".kd-notif-panel");await tap(".kd-notif-close")});
  await test("add",async()=>{
    const t=await at(".kd-global-add").boundingBox();
    if(width<1000)await p.touchscreen.tap(t.x+t.width-16,t.y+t.height/2);else await tap(".kd-global-add");await p.waitForTimeout(700);
    await tap(".kd-add-menu button");await fits(".kd-create-modal");
    assert(!await at(".kd-kloza-fab").isVisible());
    const [a,b]=await Promise.all([".kd-secondary",".kd-primary"].map(s=>at(".kd-create-footer "+s).boundingBox()));
    assert(Math.abs(a.y-b.y)<3&&Math.abs(b.x-a.x-a.width-24)<2,JSON.stringify([a,b]));
  });
  if(await at(".kd-create-footer").isVisible()){
    await test("keyboard",async()=>{
      await p.setViewportSize({width,height:355});
      const el=p.locator(".kd-create-fields input").last();await el.focus();await p.waitForTimeout(500);
      let box=await el.boundingBox();assert(box.y>=0&&box.y+box.height<=355,JSON.stringify(box));
    });
    await p.setViewportSize({width,height:800});await tap(".kd-create-footer .kd-secondary");
  }
  await test("debrief",async()=>{
    await tap(".kd-global-add");await tap(".kd-add-menu button:last-child");
    await at(".kd-capture-bar").waitFor();assert.equal(await at(".kd-capture-bar").evaluate(el=>getComputedStyle(el).position),"static");
  });
  await test("offline draft",async()=>{
    await p.evaluate(()=>window.dispatchEvent(new Event("offline")));
    await at("#capture-text").fill("Unsynced test draft");
    await p.getByText("Draft saved offline on this device",{exact:true}).waitFor();
    assert(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith("kd-draft-")&&localStorage.getItem(k).includes("Unsynced test draft"))));
    await at("#capture-text").fill("");
    await p.evaluate(()=>{document.activeElement.blur();window.dispatchEvent(new Event("online"))});
    await p.waitForTimeout(350);
  });
  await test("outside",async()=>{
    await tap(width<=768?".kd-scout-trigger":".kd-kloza-fab");await at(".kd-kloza-panel").waitFor();
    await tap(width<=768?".kd-bottom-nav button":".kd-global-add");
    await at(".kd-kloza-panel").waitFor({state:"hidden"});
    if(width>768)await tap(".kd-global-add")
  });
  if(width<=768)await test("workspace",async()=>{
    await tap(".kd-bottom-nav button:last-child");await tap(".kd-mobile-drawer .kd-workspace-trigger");
    const [d,m]=await Promise.all([".kd-mobile-drawer",".kd-workspace-popover"].map(s=>at(s).boundingBox()));
    assert(m.x>=d.x+10&&m.x+m.width<=d.x+d.width-10,JSON.stringify([d,m]));
    await tap(".kd-mobile-drawer [aria-label='Close navigation']");
  });
  await state({navOpen:false,menu:"",create:""});
  for(const [screen,sel] of Object.entries({integrations:".kd-integrations",knowledge:".kd-knowledge-screen",settings:".kd-settings-sidebar",dashboard:".kc"})){
    await test(screen,async()=>{
      await go(screen);await at(sel).waitFor();
      if(screen==="settings"&&width<=768){await tap(".kd-section-toggle");await at(".kd-settings-nav-item").waitFor()}
      if(screen==="dashboard"){await tap(".kc summary");await tap(".kc-topics button:nth-child(3)")}
      await fits(sel);
      const delta=await at(".kd-main").evaluate(el=>el.scrollWidth-el.clientWidth);assert(delta<=1,"content overflow "+delta);
    })
  }
  console.log(width, log.join("; "),errors.slice(0,2));if(errors.length)process.exitCode=1;
  await p.close()
}
try{for(const width of (process.argv.length>2?process.argv.slice(2).map(Number):[360,430,834,1440]))await journey(width)}finally{await browser.close()}
