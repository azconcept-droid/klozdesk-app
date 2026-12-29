// After build:app with playwright-core and @sparticuz/chromium installed, run node klozdesk/tests/property.mjs 360 430 834 1440 shared
import chromium from "@sparticuz/chromium";
import { chromium as pw } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
// Build the two workspace guards with esbuild before running this test (see property-guards.ts).
import guards from "./property-guards.cjs";
const browser = await pw.launch({
  executablePath: await chromium.executablePath(),
  args: chromium.args.filter((x) => x !== "--single-process"),
});
async function lane(w) {
  let data;
  const log = (...args) => console.log(w, ...args);
  async function journey(width, person, role, job) {
    log("ROLE", person, role, width);
    const p = await browser.newPage({
      viewport: { width, height: width === 360 ? 800 : width === 430 ? 932 : 1024 },
      hasTouch: width < 1000,
    });
    p.setDefaultTimeout(9000);
    const user = { name: person, id: person, email: person + "@example.org" },
      workspaceId = "u",
      name = "Palm Quay Homes";
    const deal = {
      company: "Ada Okeke",
      id: "test",
      owner: "Zainab",
      value: 85000000,
      stage: "Proposal",
      hq: "Lagos",
      product: "C14 Ajah",
      sample: false,
    };
    data ??= {
      user,
      workspaceId,
      workspaceName: name,
      revision: 1,
      fieldDefs: [
        { key: "property type", label: "Property type", type: "text" },
        { key: "unit count", label: "Unit count", type: "number" },
        { key: "site visit date", label: "Site visit date", type: "date" },
      ],
      captures: [],
      proposals: [],
      reviewHistory: [],
      reviewedFields: { "test:amount": "85000000", "test:requirement": "C14 Ajah" },
      workspaceDeals: [deal],
      onboarding: { industry: "Real estate", status: "completed" },
    };
    const team = {
      role,
      workspaceId,
      workspaces: [{ id: "u", name, role }],
      members: ["Tunde", "Musa", "Zainab", "Amaka", "Ife", "Seyi"].map((x) => ({
        user_id: x,
        name: x,
        email: x + "@example.org",
        role: x === "Tunde" ? "manager" : x === "Amaka" ? "finance" : "rep",
      })),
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
    const audit = [],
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
          const packet = r.request().postDataJSON();
          if (packet.revision !== data.revision)
            return r.fulfill({
              status: 409,
              json: { error: "Version stale", code: "VERSION_STALE" },
            });
          const parsed = guards.workspaceDataSchema.safeParse(packet.data);
          const error = parsed.success
            ? guards.checkSave(role, data, parsed.data, user.id)
            : JSON.stringify(parsed.error.issues).slice(0, 400);
          if (error) {
            log("DENIED", error);
            process.exitCode = 1;
            return r.fulfill({ status: 403, json: { error } });
          }
          Object.assign(data, parsed.data);
          data.revision++;
        }
        return r.fulfill({ json: key === "workspace" ? { ...data, user } : fake[key] || {} });
      }
      if (
        path.endsWith("index.html") ||
        path === "/deals" ||
        path === "/today" ||
        path.startsWith("/deals/")
      )
        return r.fulfill({
          contentType: "text/html",
          body: fs
            .readFileSync("public/app/index.html", "utf8")
            .replace("this.watchConnection();", "this.connectLive=()=>{};this.watchConnection();"),
        });
      if (fs.existsSync("public" + path) && path !== "/")
        return r.fulfill({ path: "public" + path });
      return r.abort();
    });

    p.on("dialog", (d) => d.accept("credit14"));
    await p.clock.setFixedTime(new Date("2026-12-21T14:30:00+01:00"));
    await p.goto("https://test.local/deals");
    const text = () => p.evaluate(() => document.body.innerText);
    const wait = () => p.waitForTimeout(200);
    const click = async (name) => {
      if (
        ["Capture", "Today", "Review"].includes(name) &&
        !(await p.getByText(name, { exact: true }).filter({ visible: true }).count())
      ) {
        throw new Error("Missing navigation label " + name);
      }
      await p.getByText(name, { exact: true }).filter({ visible: true }).first().click();
      await wait();
    };
    const btn = async (name) => {
      await p.getByRole("button", { name, exact: true }).filter({ visible: true }).last().click();
      await wait();
    };
    const fill = (label, v) => p.getByLabel(label, { exact: true }).first().fill(v);
    const room = async () => {
      await click("Live only");
      await click("Ada Okeke");
    };
    const save = async (value, owner, dep = false) => {
      if (!(await p.getByLabel("Task", { exact: true }).isVisible())) await click("Add task");
      await fill("Task", value);
      await p.locator("select[name=ownerId]").selectOption(owner);
      await fill("Due time (WAT, optional)", "14:00");
      await fill("Due date", "2026-12-21");
      if (dep) await p.locator("select[name=dependsOn]").selectOption({ index: 1 });
      await btn("Save task");
    };
    const claim = async () => {
      if (!(await p.getByLabel("Milestone label").isVisible()))
        await click("Add payment milestone");
      await fill("Milestone label", "C14 deposit");
      await fill("Milestone amount", "17M");
      await fill("Milestone reference", "TRX-C14");
      await click("Save milestone");
    };
    await wait();
    try {
      await job({ p, btn, click, fill, room, save, claim, wait, text });
    } catch (e) {
      process.exitCode = 1;
      log("STOP", e.message.slice(0, 260), (await text().catch(() => "")).slice(-220));
    }
    if (errors.length) {
      process.exitCode = 1;
      log("ERROR", errors[0]);
    }
    log("END", data.revision);
    await p.close();
  }

  if (w === "shared") {
    let n = 0,
      release,
      finished = 0,
      ready;
    const saved = new Promise((ok) => (ready = ok));
    let reload = Promise.resolve();
    const gate = new Promise((ok) => (release = ok));
    await Promise.all(
      [
        ["Zainab", 360],
        ["Musa", 430],
        ["Ife", 834],
        ["Tunde", 1440],
      ].map(([person, width]) =>
        journey(
          width,
          person,
          person === "Tunde" ? "manager" : "rep",
          async ({ p, room, save, click, btn, fill, wait, text }) => {
            await room();
            await click("Add task");
            await fill("Task", "Call " + person);
            await p.locator("select[name=ownerId]").selectOption(person);
            await fill("Due date", "2027-01-22");
            if (width === 360) {
              await p.context().setOffline(true);
              await p.evaluate(() => window.dispatchEvent(new Event("offline")));
            }
            if (++n === 4) release();
            await Promise.race([gate, new Promise((ok) => setTimeout(ok, 6000))]);
            if (width === 360) {
              await p.waitForTimeout(700);
              await p.context().setOffline(false);
              await p.evaluate(() => window.dispatchEvent(new Event("online")));
            }
            await btn("Save task");
            await p.waitForTimeout(1400);
            log(person, "unsaved", /Changes are not saved/.test(await text()));
            if (++finished === 4) ready();
            await Promise.race([saved, new Promise((ok) => setTimeout(ok, 9000))]);
            reload = reload.then(async () => {
              await p.reload();
              for (const x of ["Zainab", "Musa", "Ife", "Tunde"])
                await p
                  .getByText("Call " + x, { exact: true })
                  .first()
                  .waitFor({ state: "visible", timeout: 9000 });
              log(person, "PASS all four after reload");
            });
            await reload;
          },
        ),
      ),
    );
    const names = data.reviewHistory.map((e) => e.value);
    log("stored", names);
    assert.equal(new Set(names).size, 4);
    assert.equal(names.length, 4);
    return;
  }
  const check = (ok, name) => {
    if (!ok) throw Error("FAILED " + name);
    log("PASS", name);
  };
  {
    await journey(w, "Tunde", "manager", async ({ p, room, click, save, fill, btn, text }) => {
      await room();
      await click("Add task");
      await fill("Task", "Call Ada C14");
      await p.reload();
      await p.getByLabel("Task", { exact: true }).waitFor();
      check(
        (await p.getByLabel("Task", { exact: true }).inputValue()) === "Call Ada C14",
        "restore draft",
      );
      await save("Call Ada C14", "Zainab");
      await save("Clear title C14", "Ife");
      await click("Reassign");
      await p.getByLabel("Incoming deal owner").click();
      await p.locator(".kd-select-option").filter({ hasText: "Musa" }).click();
      await btn("Confirm reassign");
      const preview = await text();
      check(preview.includes("Zainab → Musa") && preview.includes("Ife → Ife"), "preview");
      await btn("Transfer listed work");
      const assignments = Object.values(data.workspaceDeals[0].taskOwners || {});
      check(
        assignments.length === 1 && assignments[0].ownerId === "Musa",
        "cover only outgoing rep",
      );
    });
    await journey(w, "Tunde", "manager", async ({ click, text, p }) => {
      await click("Live only");
      check((await text()).includes("Overdue task"), "timed card");
      await click("Today");
      check(
        (await p.locator(".kd-reminder").first().innerText()).includes("2 overdue"),
        "timed reminder",
      );
    });
    data = undefined;
    if (process.env.COVER_ONLY) return;
  }
  const deposit = () => data.workspaceDeals[0].paymentMilestones;
  await journey(w, "Zainab", "rep", async ({ p, room, save, claim, text, click, wait, btn }) => {
    await room();
    check(/property type/i.test(await text()), "property");
    await save("Clear title C14", "Ife");
    await save("Release letter C14", "Seyi", true);
    check(
      (await text()).includes("Waiting for Clear title C14") &&
        data.reviewHistory[0]?.dueTime === "14:00",
      "block",
    );
    await claim();
    check(
      deposit()?.[0]?.amount === 17000000 &&
        (await p.getByText("Verify", { exact: true }).count()) === 0,
      "claim",
    );
    await claim();
    check(deposit()?.length === 1 && (await text()).includes("Duplicate payment"), "duplicate");
    await click("Capture");
    check(
      (await text()).split("Conversation or debrief")[0].includes("Ada Okeke"),
      "capture context",
    );
    await p
      .locator("#capture-text")
      .fill(
        "Ada inspected C14 in Ajah. The price is ₦85 million. She sent a ₦17 million transfer screenshot. Ife will check title documents by Tuesday.",
      );
    await p.getByRole("checkbox").first().check();
    await btn("Capture debrief");
    check(
      data.proposals.some((x) => x.edited === "Ife") &&
        data.proposals.length === 3 &&
        data.proposals.some(
          (x) => x.field === "next action" && x.edited.includes("check title documents"),
        ) &&
        data.proposals.some((x) => x.field === "next action due" && x.edited === "2026-12-22"),
      "extraction",
    );
  });
  let pending = structuredClone(data);
  await journey(w, "Tunde", "manager", async ({ click, p, text, btn }) => {
    await click("Today");
    await p.locator(".kc summary").first().click();
    check(
      (await text()).includes("blocked by Clear title") &&
        (await text()).includes("Finance to verify receipt"),
      "escalations",
    );
    await click("Review");
    await btn("Approve task, owner and date");
    await btn("Keep both tasks");
    check(
      data.reviewedFields["test:next action owner"] === "Ife" &&
        !!data.reviewedFields["test:next action due"],
      "group",
    );
  });
  data = structuredClone(pending);
  await journey(w, "Tunde", "manager", async ({ click, p, btn }) => {
    await click("Review");
    await p
      .getByText(/^Link to Clear title C14/)
      .first()
      .click();
    await btn("Link existing task");
    check(
      data.reviewHistory.filter((x) => x.linkedTaskId).length === 3 &&
        !data.reviewedFields["test:next action owner"],
      "link existing",
    );
  });
  await journey(w, "Amaka", "finance", async ({ room, click, text }) => {
    await room();
    await click("Verify");
    check(
      (await text()).includes("₦68,000,000") &&
        deposit()[0].bankRef === "credit14" &&
        deposit()[0].verifiedBy === "Amaka",
      "balance",
    );
  });
  await journey(w, "Ife", "rep", async ({ room, click, text }) => {
    await room();
    await click("Acknowledge task");
    check((await text()).includes("Acknowledged by Ife"), "ack");
    await click("Mark complete");
    check(
      !(await text()).includes("Waiting for Clear title C14") &&
        (await text()).includes("Release letter C14"),
      "unblock",
    );
  });
  const good = structuredClone(data);
  data = pending;
  const close = async ({ room, btn, click, p, wait }) => {
    await room();
    await click("Close deal");
    await click("Mark Closed Won");
    await btn("Mark Closed Won");
    for (let i = 0; i < 4; i++) {
      await p.locator(".kd-ops-check-row input").nth(i).check();
      await wait();
    }
  };
  await journey(w, "Tunde", "manager", async (ctx) => {
    await close(ctx);
    let t = await ctx.text();
    check(
      !t.includes("Handed over to Ops") &&
        t.includes("Required deposit not verified") &&
        t.includes("Waiting for Clear title C14"),
      "deny handover",
    );
  });
  data = good;
  await journey(w, "Seyi", "rep", async ({ room, click }) => {
    await room();
    await click("Mark complete");
  });
  await journey(w, "Tunde", "manager", async (ctx) => {
    const { click, fill, p, text } = ctx;
    await close(ctx);
    await click("Reserve a unit");
    await fill("Development", "Palm Quay");
    await fill("Block or phase", "B");
    await fill("Unit ID", "C14");
    await fill("Hold until (WAT)", "2030-12-25T14:00");
    await fill("Required deposit (NGN)", "17000000");
    await fill("Title clearance reference (leave blank until approved)", "DOC14");
    await click("Save reservation");
    check(data.workspaceDeals[0].reservation?.unit === "C14", "reservation");
    await p.locator("select[name=lead]").selectOption("Seyi");
    await fill("Handoff date", "2027-01-01");
    await click("Save recipient");
    check((await text()).includes("Awaiting acceptance by Seyi"), "pending acceptance");
  });
  await journey(w, "Seyi", "rep", async ({ p, click, text }) => {
    await click("Closed · 1");
    await click("Ada Okeke");
    await click("Accept handoff");
    check((await text()).includes("Handed over to Ops"), "accept");
  });
}
for (const w of process.argv.length > 2
  ? process.argv.slice(2)
  : ["360", "430", "834", "1440", "shared"])
  await lane(w === "shared" ? w : Number(w));
await browser.close();
