// The example is deliberately self-contained. Only explicit live links leave it.
(function () {
  const h = (...args) => window.React.createElement(...args);
  const roles = {
    owner: {
      label: "Owner",
      goal: "Find the deal that needs you",
      intro:
        "See how a missed commitment can put a sale at risk, then choose who should follow up.",
      live: ["deal", "Add a real deal"],
      steps: [
        [
          "Spot the overdue deal",
          "Today · Two open deals",
          "Apex Industries · ₦45M · Quote overdue by 2 days",
          "Lagoon Foods · ₦18M · Visit next week",
          "Which deal needs attention first?",
          ["Open Apex Industries", "Open Lagoon Foods"],
          0,
          "The quote was promised two days ago.",
        ],
        [
          "Check the exposure",
          "Apex Industries · Buyer message",
          "“Send the revised quote by Friday. We can pay 30% after approval.”",
          "Deal value ₦45,000,000 · Verified payments ₦0",
          "How much has actually been received and verified?",
          ["₦13,500,000", "₦0 verified"],
          1,
          "A proposed deposit is still a promise. Look at verified payments.",
        ],
        [
          "Set the next action",
          "Apex Industries · Follow-up",
          "Ada owns this deal. The revised quote is overdue.",
          "The buyer is waiting for the new price.",
          "What would move the deal forward?",
          ["Ask Ada to send the quote today", "Mark the deposit paid"],
          0,
          "The buyer needs the revised quote before approval.",
        ],
      ],
      result: "Ada has a follow-up for today",
      detail:
        "The ₦45M opportunity stays open. The proposed ₦13.5M deposit stays separate from verified revenue.",
    },
    manager: {
      label: "Sales manager",
      goal: "Unblock a team deal",
      intro:
        "Review a proposed change against the buyer’s words and give the next action a clear owner.",
      live: ["review", "Open Review"],
      steps: [
        [
          "Find the blocked quote",
          "Team priorities",
          "Lagoon Foods · Site visit next week",
          "Apex Industries · Pricing blocked pending sign-off",
          "Which task needs your decision?",
          ["Review the Apex quote", "Open the site visit"],
          0,
          "Look for the quote waiting for approval.",
        ],
        [
          "Review the evidence",
          "Review · Proposed amount ₦54M",
          "Buyer email · “The revised scope is ₦45 million, including installation.”",
          "The proposal exceeds the buyer’s figure by ₦9M.",
          "Choose a decision for this sample.",
          ["Approve ₦54M", "Return for correction"],
          1,
          "The source supports ₦45M. Return the mismatch.",
        ],
        [
          "Assign the correction",
          "Team handover",
          "Ada · Deal owner and quote author",
          "Ife · Payment verification",
          "Who should revise the quote today?",
          ["Assign to Ife", "Assign to Ada"],
          1,
          "The deal owner prepared the quote.",
        ],
      ],
      result: "Correction assigned to Ada",
      detail:
        "The unsupported amount stayed out of the pipeline. Ada has a clear next action to correct the quote today.",
    },
    rep: {
      label: "Sales rep",
      goal: "Turn a conversation into a follow-up",
      intro:
        "Practise capturing a buyer’s request, checking the suggested facts and scheduling your next move.",
      live: ["capture", "Capture a conversation"],
      steps: [
        [
          "Capture a debrief",
          "Capture · Apex Industries",
          "“The ₦45M solar proposal looks good. Please send the revised quote on Friday. I’ll share it with procurement.”",
          "This fictional conversation is cleared for practice.",
          "Use the sample note to see suggested fields.",
          ["Process sample note"],
          0,
          "",
        ],
        [
          "Check the suggested amount",
          "Review · Suggested fields",
          "“The ₦45M solar proposal looks good.”",
          "Requirement · Solar installation",
          "Which amount is supported by the note?",
          ["₦4,500,000", "₦45,000,000"],
          1,
          "₦45M means forty-five million naira.",
        ],
        [
          "Schedule a follow-up",
          "Next action · Apex Industries",
          "“Please send the revised quote on Friday.”",
          "Owner · You",
          "Choose the commitment you can make.",
          ["Send revised quote on Friday", "Mark deal as won"],
          0,
          "The buyer asked for a revision before procurement review.",
        ],
      ],
      result: "Your follow-up is ready",
      detail:
        "Friday · Send Apex Industries the revised quote. In a live deal, review keeps your suggested facts linked to the conversation.",
    },
    finance: {
      label: "Finance",
      goal: "Verify a customer deposit",
      intro: "Check a payment claim against a bank record and see what counts as verified revenue.",
      live: ["review", "Open payment review"],
      steps: [
        [
          "Find a pending payment",
          "Payment verification",
          "Apex Industries · ₦45M contract · 30% deposit reported",
          "Lagoon Foods · ₦8M milestone scheduled next week",
          "Which payment is ready for a check?",
          ["Open scheduled milestone", "Open Apex deposit"],
          1,
          "Scheduled payments have no reported receipt yet.",
        ],
        [
          "Match the receipt",
          "Evidence · Transfer APX-307",
          "Claim · APX-307 · ₦13,500,000",
          "Bank credit · APX-307 · ₦13,500,000 · Apex Industries",
          "Check the reference and amount against the sample bank credit.",
          ["Reference and amount match", "Flag a mismatch"],
          0,
          "Both records show APX-307 and the same deposit amount.",
        ],
        [
          "Verify the deposit",
          "Payment review · Apex Industries",
          "Contract · ₦45,000,000",
          "Matched credit · ₦13,500,000",
          "Which amount should be marked verified?",
          ["Verify ₦45,000,000", "Verify sample ₦13,500,000"],
          1,
          "Only the bank credit can be verified.",
        ],
      ],
      result: "₦13.5M verified in practice",
      detail:
        "₦31.5M remains on the contract. In live work, check the bank credit independently before recording a payment.",
    },
  };
  const btn = (label, onClick, kind = "", disabled = false) =>
    h("button", { type: "button", className: "kg-btn " + kind, onClick, disabled }, label);
  const practiceLinks = (c, r) =>
    h(
      "div",
      { className: "kg-links" },
      btn(r.live[1], () => c.onWork(r.live[0]), "kg-primary"),
      c.role === "owner" && btn("Capture a conversation", () => c.onWork("capture")),
      btn("Go to Today", () => c.onWork("today"), "kg-link"),
    );
  window.KdPracticeList = function ({ config: c }) {
    const r = roles[c.role],
      p = c.progress;
    if (!r || p.hidden) return null;
    const work = {
      owner: [
        ["deal", "Create a live deal"],
        ["capture", "Save a conversation"],
        ["guardrails", "View approval rules"],
        ["workspace", "Explore the sales playbook"],
        ...(c.onboarding?.teamSize === "Just me" ? [] : [["team", "Open team invitations"]]),
      ],
      rep: [
        ["deals", "Explore your deals"],
        ["capture", "Save a conversation"],
        ["review", "Open Review"],
      ],
      manager: [
        ["deals", "Explore the team pipeline"],
        ["review", "Open pending decisions"],
      ],
      finance: [["review", "Open payment review"]],
    }[c.role];
    const done = (key) => p.live?.includes(key);
    const count = work.filter(([key]) => done(key)).length;
    if (count === work.length && p.completed === 3) return null;
    const progress =
      p.completed < 3
        ? p.completed + " of 3 practice steps"
        : count + " of " + work.length + " live steps";
    return h(
      "details",
      { className: "kg-list" },
      h(
        "summary",
        null,
        h("span", null, "Getting started", h("small", null, r.label + " · " + progress)),
        h(
          "span",
          { className: "kg-track" },
          h("i", { style: { width: (100 * (p.completed + count)) / (3 + work.length) + "%" } }),
        ),
      ),
      h("p", null, "Practice · Progress syncs to your account."),
      ...r.steps.map(([title], i) =>
        btn(
          (i < p.completed ? "✓ " : i + 1 + ". ") + title,
          () => c.onTour(i),
          "kg-item",
          i > p.completed,
        ),
      ),
      h("p", null, "In your workspace · " + count + " of " + work.length + " done"),
      ...work.map(([key, title]) =>
        btn((done(key) ? "✓ " : "") + title, () => c.onWork(key), "kg-item", !!done(key)),
      ),
      h(
        "div",
        { className: "kg-links" },
        btn("Meet Kloza", c.onWelcome, "kg-link"),
        btn("Hide checklist", c.onHide, "kg-link"),
      ),
    );
  };
  function Setup({ c }) {
    const key = "kd-quick-setup:" + c.workspaceId + ":" + c.userId;
    const [draft, setDraft] = window.React.useState(() => {
      let cached;
      try {
        cached = JSON.parse(localStorage.getItem(key));
      } catch {}
      return {
        workspaceName: c.workspaceName || "",
        industry: c.industry || "Other",
        amount: String(c.amount ?? 50000000),
        releasePolicy: c.releasePolicy || "deposit-before-work",
        teamSize: c.onboarding?.teamSize || "",
        challenge: c.onboarding?.challenge || "",
        ...cached,
      };
    });
    const [error, err] = window.React.useState(""),
      [busy, wait] = window.React.useState(false),
      [nameTouched, setNameTouched] = window.React.useState(false);
    const change = (name, value) => {
      const next = { ...draft, [name]: value };
      setDraft(next);
      err("");
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {}
    };
    const raw = String(draft.amount).trim(),
      amount = Number(raw.replace(/,/g, ""));
    const valid = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw) && amount <= 1e12;
    const policyLabels = {
      "deposit-before-work": "Deposit before work",
      "invoice-on-credit": "Invoice on credit",
      "no-payment-required": "No payment required",
    };
    const save = async (skip) => {
      if (!skip && !draft.workspaceName.trim()) setNameTouched(true);
      if (busy || c.busy || (!skip && (!valid || !draft.workspaceName.trim()))) return;
      wait(true);
      err("");
      try {
        const message = await c.onFinish(draft, skip);
        if (message) err(message);
        else
          try {
            localStorage.removeItem(key);
          } catch {}
      } catch (e) {
        err(e.message || "Could not save. Try again.");
      } finally {
        wait(false);
      }
    };
    const Select = window.KdSelect || "select";
    const select = (label, name, options) =>
      h(
        "label",
        null,
        label,
        h(
          Select,
          { "aria-label": label, value: draft[name], onChange: (e) => change(name, e.target.value) },
          ...options.map((x) => h("option", { key: x, value: x }, x || "Choose later")),
        ),
      );
    const starter = (c.templates[draft.industry] || []).map((f) => f.label);
    return h(
      window.React.Fragment,
      null,
      h(
        "div",
        { className: "kg-body" },
        h("h1", { id: "kg-title" }, "Set up your workspace"),
        h("p", null, "Start with the essentials. You can change these in Settings."),
        h(
          "fieldset",
          { disabled: busy || c.busy },
          h(
            "label",
            null,
            "Workspace name",
            h("input", {
              value: draft.workspaceName,
              maxLength: 100,
              placeholder: "Your company",
              onBlur: () => setNameTouched(true),
              onChange: (e) => change("workspaceName", e.target.value),
            }),
          ),
          select("Industry", "industry", ["Other", ...Object.keys(c.templates)]),
          h(
            "small",
            null,
            starter.length
              ? "Adds missing fields · " + starter.join(", ")
              : "Start with the standard deal fields.",
          ),
          select("Sales team size (optional)", "teamSize", ["", "Just me", "2–5", "6–20", "21+"]),
          select("First priority (optional)", "challenge", [
            "",
            "Follow up on leads",
            "See pipeline risks",
            "Coordinate my team",
            "Track payments",
          ]),
          h(
            "details",
            { className: "kg-limit" },
            h(
              "summary",
              null,
              valid
                ? "Sign-off from ₦" + amount.toLocaleString("en-NG") + " · Edit"
                : "Correct your approval limit",
            ),
            h(
              "label",
              null,
              "Manager sign-off threshold (NGN)",
              h("input", {
                inputMode: "decimal",
                value: draft.amount,
                "aria-invalid": !valid,
                onChange: (e) => change("amount", e.target.value),
              }),
            ),
          ),
          h(
            "small",
            null,
            "At or above this amount, a manager or owner must approve the proposal.",
          ),
          h(
            "details",
            { className: "kg-limit" },
            h(
              "summary",
              null,
              "Release policy · " +
                (policyLabels[draft.releasePolicy] || "Deposit before work") +
                " · Edit",
            ),
            h(
              "label",
              null,
              "Default release policy",
              h(
                Select,
                {
                  "aria-label": "Default release policy",
                  value: draft.releasePolicy,
                  onChange: (e) => change("releasePolicy", e.target.value),
                },
                h("option", { value: "deposit-before-work" }, "Deposit before work"),
                h("option", { value: "invoice-on-credit" }, "Invoice on credit"),
                h("option", { value: "no-payment-required" }, "No payment required"),
              ),
            ),
          ),
          h(
            "small",
            null,
            "Enforced on Sales-to-Ops handoffs. Managers can still override per deal with an audit reason.",
          ),
          !valid &&
            h("p", { role: "alert" }, "Enter a valid amount from ₦0 to ₦1,000,000,000,000."),
          nameTouched &&
            !draft.workspaceName.trim() &&
            h("p", { role: "alert" }, "Enter a workspace name."),
        ),
      ),
      h(
        "footer",
        null,
        error && h("p", { role: "alert" }, error),
        h(
          "div",
          { className: "kg-links" },
          btn(c.onboarding ? "Cancel" : "Skip setup", () => save(true), "kg-link", busy || c.busy),
          btn(
            busy ? "Saving…" : "Save and meet Kloza",
            () => save(false),
            "kg-primary",
            busy || c.busy || !valid || !draft.workspaceName.trim(),
          ),
        ),
      ),
    );
  }
  function Walk({ c, r }) {
    const [hint, show] = window.React.useState(""),
      [feedback, setFeedback] = window.React.useState("");
    const i = c.step || 0,
      completed = c.progress?.completed || 0;
    const [title, section, evidence, context, prompt, choices, correct, retry] = r.steps[i];
    if (c.mode === "practice")
      return h(
        window.React.Fragment,
        null,
        h(
          "div",
          { className: "kg-body" },
          h("div", { className: "kg-eyebrow" }, "Sample deal · " + (i + 1) + " of 3"),
          h("h1", { id: "kg-title" }, title),
          h(
            "section",
            { className: "kg-record" },
            h("strong", null, section),
            h("p", null, evidence),
            h("p", null, context),
          ),
          h(
            "div",
            { className: "kg-task" },
            h("aside", { id: "kg-prompt" }, h("strong", null, "Kloza"), h("p", null, prompt)),
            h(
              "div",
              { className: "kg-choices", role: "group", "aria-labelledby": "kg-prompt" },
              ...choices.map((choice, n) =>
                btn(choice, () => (n === correct ? c.onPass(i) : show(retry)), "kg-choice"),
              ),
              hint && h("p", { role: "alert" }, hint),
            ),
          ),
        ),
        h(
          "footer",
          null,
          h(
            "div",
            { className: "kg-links" },
            btn("Back", () => (i ? c.onTour(i - 1) : c.onWelcome())),
            btn("Skip to Today", () => c.onWork("today"), "kg-link"),
          ),
        ),
      );
    if (c.mode === "result")
      return h(
        window.React.Fragment,
        null,
        h(
          "div",
          { className: "kg-body" },
          h("span", { className: "kd-art kd-art-success kd-art-intro", "aria-hidden": true }),
        h("div", { className: "kg-eyebrow" }, "Practice complete · 3 of 3"),
          h("h1", { id: "kg-title" }, r.result),
          h("p", null, r.detail),
          h("small", null, "Your live workspace is unchanged."),
          c.role === "owner" &&
            h(
              "div",
              { className: "kg-options" },
              h("strong", null, "Optional workspace settings"),
              ...[
                ["workspace", "Teach Kloza your sales rules"],
                ["guardrails", "Review approval rules"],
                ["team", "Invite teammates"],
              ]
                .filter(([key]) => key !== "team" || c.onboarding?.teamSize !== "Just me")
                .map(([key, text]) => btn(text, () => c.onWork(key), "kg-item")),
              c.onboarding &&
                !c.onboarding.referralSource &&
                h(
                  "details",
                  null,
                  h("summary", null, "How did you hear about us? (optional)"),
                  h(
                    "label",
                    null,
                    "Referral source",
                    h(
                      "select",
                      { value: feedback, onChange: (e) => setFeedback(e.target.value) },
                      ...["", "LinkedIn", "Google", "WhatsApp", "Referral", "Event", "Other"].map(
                        (v) => h("option", { key: v, value: v }, v || "Choose a source"),
                      ),
                    ),
                  ),
                  btn(
                    "Share answer",
                    async () => {
                      if (!(await c.onReferral(feedback))) show("Could not save. Try again.");
                    },
                    "kg-link",
                    !feedback || c.busy,
                  ),
                  hint && h("p", { role: "alert" }, hint),
                ),
            ),
        ),
        h("footer", null, practiceLinks(c, r)),
      );
    const first = c.userName?.trim().split(/\s+/)[0];
    const priority = {
      "Follow up on leads": ["capture", "Capture a conversation"],
      "See pipeline risks": ["today", "View Today"],
      "Coordinate my team": ["team", "Open Team & access"],
      "Track payments": ["review", "Open payment review"],
    }[c.onboarding?.challenge];
    const live = c.role === "owner" && priority ? priority : r.live;
    return h(
      window.React.Fragment,
      null,
      h(
        "div",
        { className: "kg-body" },
        h("span", { className: "kd-art kd-art-welcome kd-art-intro", "aria-hidden": true }),
        h("h1", { id: "kg-title" }, first ? "Hi " + first + ", I’m Kloza" : "Meet Kloza"),
        h("p", null, r.intro),
        h(
          "section",
          { className: "kg-record" },
          h("div", { className: "kg-eyebrow" }, "Apex Industries · Private sample"),
          h("h2", null, r.goal),
          h("p", null, "Three steps. No live records will change."),
          btn(
            completed === 3 ? "Replay walkthrough" : completed ? "Resume practice" : "Try a sample",
            () => c.onTour(completed % 3),
            "kg-primary",
          ),
          completed > 0 && completed < 3 && btn("Restart", () => c.onTour(0), "kg-link"),
        ),
        h("small", null, "Find this again in Settings → Help & tour."),
      ),
      h(
        "footer",
        null,
        h(
          "div",
          { className: "kg-links" },
          btn(live[1], () => c.onWork(live[0])),
          btn("Explore workspace", () => c.onWork("today"), "kg-link"),
        ),
      ),
    );
  }
  window.KdGuide = function ({ config: c }) {
    const panel = window.React.useRef(null),
      setup = c.mode === "setup",
      r = roles[c.role];
    const active = setup ? c.owner !== false && (!c.role || c.role === "owner") : !!(r && c.mode);
    window.React.useEffect(() => {
      const root = document.getElementById("dc-root");
      const release = () => {
        if (root && !document.querySelector(".kd-guide-panel")) root.inert = false;
      };
      if (!active) {
        release();
        return;
      }
      const prev = document.activeElement;
      if (root) root.inert = true;
      return () =>
        queueMicrotask(() => {
          release();
          if (!root?.inert) prev?.focus?.();
        });
    }, [active]);
    window.React.useEffect(() => {
      if (active) panel.current?.focus();
    }, [active, c.mode, c.step]);
    if (!active) return null;
    const keyboard = (e) => {
      if (e.key === "Escape" && !setup) {
        e.stopPropagation();
        c.onClose();
      }
      if (e.key !== "Tab") return;
      const controls = [...panel.current.querySelectorAll("button,input,select,summary")].filter(
        (el) => !el.disabled && el.getClientRects().length,
      );
      if (!controls.length) return;
      if (e.shiftKey && [controls[0], panel.current].includes(document.activeElement)) {
        e.preventDefault();
        controls.at(-1).focus();
      }
      if (!e.shiftKey && document.activeElement === controls.at(-1)) {
        e.preventDefault();
        controls[0].focus();
      }
    };
    return window.ReactDOM.createPortal(
      h(
        "div",
        { className: "kg-shade" },
        h(
          "section",
          {
            className: "kd-guide-panel kg-panel " + (c.mode === "practice" ? "kg-practice" : ""),
            role: "dialog",
            "aria-modal": true,
            "aria-labelledby": "kg-title",
            ref: panel,
            tabIndex: -1,
            onKeyDown: keyboard,
          },
          h(
            "header",
            null,
            h(
              "strong",
              null,
              h("span", { className: "kd-art kd-art-cloud kd-art-mini", "aria-hidden": true }),
              " Kloza · " + (r?.label || "Owner"),
            ),
            !setup && btn("Exit", c.onClose, "kg-link"),
          ),
          setup
            ? h(Setup, { c, key: c.workspaceId + ":" + c.userId })
            : h(Walk, {
                c,
                r,
                key: c.workspaceId + ":" + c.userId + ":" + c.role + ":" + c.mode + ":" + c.step,
              }),
        ),
      ),
      document.body,
    );
  };
})();
