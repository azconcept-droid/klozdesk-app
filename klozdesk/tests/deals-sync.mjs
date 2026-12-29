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
      log.push(id + " " + e.message.replace(/\s+/g, " ").slice(0, 115));
      process.exitCode = 1;
    }
  }
  await test("Deals",async()=>{
    assert.equal(new URL(p.url()).pathname,"/deals");
    await word("Live pipeline value");
    await word("Lagoon Chillers");
    await word("Kanban");
    await click("Live only");
    await click("Lagoon Chillers");
    await word("Parallel tasks");
    await click("Add task");
    await fill("Task","Confirm roof load");
    await p.locator("select[name=ownerId]").selectOption("former");
    await fill("Due date","2027-01-14");
    await btn("Save task");
    await word("Confirm roof load");
    await p.waitForTimeout(500);
    assert(data.reviewHistory.some(e=>e.kind==="task.add"));
    await p.reload();
    await word("Confirm roof load");
  });
  await test(17, async () => {
    await go("dashboard");
    const panel = p.locator(".kc");
    await panel.locator("summary").first().click();
    await panel.getByText("Practice department approvals and handoff").click();
    const dispatch = panel.getByText("Simulate dispatch",{exact:true});
    assert(await dispatch.isDisabled());
    for (const i of [0,1,2,3,4,5]) {
      await panel.getByLabel("View as").selectOption(String(i));
      const approvals=panel.getByRole("button",{name:/^Approve /});
      while(await approvals.count()) await approvals.first().click();
    }
    await dispatch.click();
    await panel.getByText("Simulated dispatch recorded").waitFor();
    assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  });
  console.log(width, log.join("; "));
  if (errors.length) {
    console.log(errors.slice(0, 2));
    process.exitCode = 1;
  }
  await p.close();
}
try {
  for (const width of [360, 430, 834, 1440]) await journey(width);
} finally {
  await browser.close();
}
