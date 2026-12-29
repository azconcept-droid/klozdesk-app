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
    viewport: { width, height: width === 390 ? 844 : 1024 },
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
    members: [{ user_id: "former", role: "rep", email: "former@example.org" }],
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
    if (path.endsWith("index.html"))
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
  await p.goto("https://test.local/app/index.html");
  await p.getByText("Get your workspace ready", { exact: true }).waitFor();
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
  await test(1, async () => {
    await word("₦25,000,000");
    await click("Add your first real deal");
    await fill("Company name", "Ikeja Aluminium");
    await fill("Site location", "Ikeja");
    await click("Create deal");
    await word("Ikeja Aluminium");
  });
  await state({ create: "", menu: "" });
  await test(2, async () => {
    await go("money");
    await word("Finance reviews");
    await fill("Member emails", "bad");
    await word("Correct or remove");
    await fill("Member emails", "ada@example.org, fatima@example.org");
    await btn("Create invitations");
    await word("2 invitations created");
    p.once("dialog", (d) => d.accept());
    await btn("Remove former@example.org");
    await p.getByText("former@example.org").waitFor({ state: "hidden" });
  });
  await test(3, async () => {
    await go("capture", { captureDeal: "test" });
    await btn("Record voice note");
    await p.waitForTimeout(250);
    assert.match(await body(), /microphone|recording|audio file/i);
    await p
      .locator("#capture-text")
      .fill(
        "Requirement: 41 kW\nNext action: Send quote\nNext action owner: Ada\nNext action due: 2027-01-15\nRoof assessment: Pending",
      );
    await p.getByRole("checkbox").first().check();
    await btn("Capture debrief");
    await word("41 kW");
  });
  await test(4, async () => {
    await go("queue");
    await word("Approve task group");
    await p.getByLabel("Proposed value", { exact: true }).first().fill("40 kW");
    await btn("Approve task group");
    await p.waitForTimeout(250);
    await btn("Accept value");
    await p.waitForTimeout(300);
    assert.equal(data.reviewedFields["test:next action owner"], "Ada");
    assert.equal(data.reviewedFields["test:requirement"], "40 kW");
  });
  await test(5, async () => {
    await room();
    await click("Add task");
    await fill("Task", "Confirm roof load");
    await fill("Owner", "Chinedu");
    await fill("Due date", "2026-01-14");
    await p.locator("input[name=quoteGate]").check();
    await btn("Save task");
    await go("dashboard");
    await word("Confirm roof load");
    await word("Send quote");
  });
  await test(6, async () => {
    await room();
    await click("Outreach");
    await word("Check before sharing");
    await word("Confirm roof load");
    await word("Pending");
  });
  async function report(ref) {
    await room();
    if (!(await p.getByLabel("Amount (NGN)").first().isVisible())) await click("Report payment");
    await fill("Amount (NGN)", "₦10,000,000");
    await fill("Unique payment reference or evidence ID", ref);
    await btn("Submit for verification");
    await p.waitForTimeout(250);
  }
  await test(7, async () => {
    await report("claim1");
    for (const tab of ["dashboard", "queue", "deal"]) {
      await go(tab, { dealId: "test", dealTab: "overview" });
      await word("submitted for verification");
    }
    await btn("Reject report");
    await fill("Reason for rejection", "Missing receipt");
    await btn("Cancel");
    await btn("Reject report");
    await fill("Reason for rejection", "Unmatched transfer");
    await btn("Confirm rejection");
    await word("Rejected by");
    await word("Outstanding ₦25,000,000");
  });
  await test(8, async () => {
    await report("claim2");
    await btn("Verify receipt");
    await fill("Bank receipt reference", "bank2");
    await btn("Confirm verification");
    await word("Outstanding ₦15,000,000");
    await report("claim2");
    await word("already been reported");
  });
  await test(9, async () => {
    await go("capture", { captureDeal: "test", captureText: "Pending draft" });
    await state({
      saveConflict: true,
      saveError: "This workspace changed in another account or tab.",
    });
    await word("Download");
    assert.equal(await p.locator("#capture-text").inputValue(), "Pending draft");
  });
  await state({ saveConflict: false, saveError: "", captureText: "" });
  await test(10, async () => {
    await go("deal", { dealId: "test", dealTab: "outbound", emailOpen: true });
    await fill("Recipient email", "buyer@example.org");
    await word("Nothing is sent");
    await state({
      reviewedFields: { ...data.reviewedFields, "test:requirement": "50 kW" },
      reviewHistory: [
        {
          id: "change50",
          decision: "accepted",
          dealId: "test",
          field: "requirement",
          value: "50 kW",
          previous: "40 kW",
          sourceText: "Scope changed to 50 kW",
          actor: "Ada",
          when: new Date().toISOString(),
        },
        ...data.reviewHistory,
      ],
    });
    await word("Requirement: 50 kW");
    await word("Approved details changed");
    const copy = p.getByRole("button", { name: "Copy email", exact: true });
    assert(!(await copy.isEnabled()), "stale copy");
    await btn("I reviewed the updated draft");
    assert(await copy.isEnabled(), "draft locked");
    await copy.click();
    await word("Technical sign-off pending");
    await p.waitForTimeout(450);
    await go("deal", {
      dealId: data.workspaceDeals.find((d) => d.id !== "test").id,
      dealTab: "outbound",
      emailOpen: true,
    });
    assert.equal(await p.getByLabel("Recipient email").inputValue(), "");
  });
  await test(11, async () => {
    await room();
    await word("Clearance unconfirmed");
    await word("Chinedu");
  });
  await test(12, async () => {
    await go("dashboard");
    await p
      .getByRole("button", { name: /Ask Kloza/ })
      .first()
      .click();
    let i = p.getByPlaceholder(/ask a question|Ask about deals/i).first();
    await i.fill("Which deals are overdue?");
    await i.press("Enter");
    await word("1 overdue follow-up");
    await word("Confirm roof load");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(250);
  });
  await p.keyboard.press("Escape");
  await test(13, async () => {
    await go("settings", { settingsTab: "billing" });
    await word("₦150,000");
    await word("₦750,000");
    await word("₦300,000");
    await state({ captureText: "unsaved" });
    let shown = false;
    p.once("dialog", async (d) => {
      shown = d.message().includes("draft");
      await d.dismiss();
    });
    await p.evaluate(() => window.ux.switchWorkspace("new"));
    assert(
      shown && (await p.evaluate(() => window.ux.state.captureText === "unsaved")),
      "switch lost draft",
    );
  });
  await test(14, async () => {
    await go("pipeline");
    await p.getByPlaceholder(/Search company/).fill("Lagoon");
    await word("Lagoon Chillers");
    await go("settings", { settingsTab: "help" });
    await word("support");
    await state({ signedIn: false, authScreen: "forgot" });
    await p.getByPlaceholder("name@company.com").fill("tunde@example.org");
    await click("Send reset link");
    await word("Check your inbox");
    await state({ signedIn: true, authScreen: "signin" });
  });
  await test(15, async () => {
    const previous = data.reviewedFields["test:requirement"];
    await room();
    await p.locator(".kd-room-tabs").getByText("Evidence").click();
    await word("40 kW");
    await word("Dispute");
    await p
      .locator("article")
      .filter({ hasText: /Requirement/i })
      .filter({ hasText: "Dispute" })
      .first()
      .getByRole("button", { name: "Dispute" })
      .click();
    await fill("Reason for dispute", "Customer requested review");
    await btn("Send for review");
    await word("Undo request");
    await word("Customer requested review");
    assert.equal(data.reviewedFields["test:requirement"], previous);
  });
  await test(16, async () => {
    await p.setViewportSize({ width: Math.floor(width / 2), height: 550 });
    await room();
    const summary = p.locator("summary").filter({ hasText: "Add task" }).first();
    await summary.focus();
    await p.keyboard.press("Enter");
    await p.keyboard.press("Tab");
    assert(
      await p.getByLabel("Task", { exact: true }).evaluate((e) => document.activeElement === e),
      "keyboard task focus",
    );
    await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    let issues = await p.evaluate(async () =>
      (
        await axe.run({
          runOnly: [
            "button-name",
            "label",
            "link-name",
            "aria-valid-attr-value",
            "aria-required-attr",
          ],
        })
      ).violations.map((i) => i.id),
    );
    assert.deepEqual(issues, []);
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
  await Promise.all([390, 834, 1440].map(journey));
} finally {
  await browser.close();
}
