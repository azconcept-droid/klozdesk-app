const React = window.React;
const roles = {
  owner: [
    "Business owner",
    "Know which deals need a decision.",
    "folder",
    "See what’s holding up revenue.",
    "Your revenue view is ready.",
  ],
  manager: [
    "Sales manager",
    "Keep the team’s promises on track.",
    "invite",
    "Give your team a clear next move.",
    "Your team’s day is ready.",
  ],
  rep: [
    "Sales rep",
    "Turn conversations into follow-ups.",
    "capture",
    "Pick up where the conversation ended.",
    "Your sales day is ready.",
  ],
  finance: [
    "Finance",
    "Check payments against bank records.",
    "verified",
    "Know which payments still need proof.",
    "Your payment review is ready.",
  ],
};
const tasks = {
  team: ["Bring my team together", "Invite teammates", "invite"],
  deals: ["Spot deals that need attention", "Explore deals", "attention"],
  review: ["Keep approvals moving", "Open Review", "reviewed"],
  capture: ["Turn conversations into next steps", "Capture a conversation", "capture"],
  deal: ["Build my pipeline", "Add a deal", "folder"],
  integrations: ["Bring my tools together", "Explore integrations", "knowledge"],
};
const choices = {
  owner: ["deals", "team", "review", "deal"],
  manager: ["deals", "review"],
  rep: ["capture", "deal", "deals"],
  finance: ["review", "deals"],
};
const symbols = { NGN: "₦", USD: "$", GBP: "£", EUR: "€" };
const examples = {
  owner: (s) => [
    "What’s holding up this deal?",
    "The buyer agreed to a price. Their MD still needs to sign off.",
    "Count it as won",
    "Wait for sign-off",
    1,
    `Keep ${s}8.5m in the pipeline until the buyer confirms approval.`,
  ],
  manager: () => [
    "What should Ada do next?",
    "Ada owns this deal. The invoice is due before the approval meeting.",
    "Send the invoice tomorrow",
    "Wait until Thursday",
    0,
    "Ada can get the invoice in front of the MD before the decision.",
  ],
  rep: () => [
    "What did you promise the buyer?",
    "Check the customer’s words before accepting a reminder.",
    "Call on Thursday",
    "Send the invoice tomorrow",
    1,
    "Tomorrow’s follow-up is clear. Thursday is the buyer’s decision date.",
  ],
  finance: (s) => [
    "Can you verify this payment?",
    `The receipt shows ${s}850,000. There’s no matching credit in the bank record yet.`,
    "Keep it pending",
    "Mark it verified",
    0,
    "A receipt is a claim. Match the credit in the bank record before verifying it.",
  ],
};
const art = (name) => <span aria-hidden="true" className={"kd-art kd-art-" + name} />;
const channels = {
  whatsapp: "WhatsApp",
  gmail: "Gmail",
  outlook: "Outlook",
  hubspot: "HubSpot",
  salesforce: "Salesforce",
  manual: "Call or meeting notes",
};
const preferred = {
  owner: ["whatsapp", "gmail", "hubspot"],
  rep: ["whatsapp", "gmail", "outlook"],
  manager: ["hubspot", "salesforce", "outlook"],
  finance: ["outlook", "gmail", "whatsapp"],
};
const prompts = {
  owner: "What did the buyer agree to?",
  manager: "What did your team promise the buyer?",
  rep: "What should you follow up on?",
  finance: "What did the customer say about payment?",
};
function Journey({ c }) {
  const owner = c.role === "owner",
    saved = c.journey || {};
  const [d, set] = React.useState(() => ({
    step: "welcome",
    focus: c.role,
    name: c.workspaceName || "",
    size: "Just me",
    industry: c.industry,
    currency: c.currency,
    ...saved,
  }));
  const [dir, setDir] = React.useState("forward"),
    [error, err] = React.useState(""),
    [answer, choose] = React.useState(null);
  const head = React.useRef(null);
  const saveChain = React.useRef(Promise.resolve());
  const latestDraft = React.useRef(null);
  const focus = owner && Object.hasOwn(roles, d.focus) ? d.focus : c.role;
  const [note, edit] = React.useState({
    dealId: c.firstDeals?.[0]?.id || "new",
    company: "",
    text: "",
    consent: false,
  });
  const [working, lock] = React.useState(""),
    [check, show] = React.useState(null);
  const channel = d.channel || preferred[focus][0];
  const keys = [...new Set([...preferred[focus], ...Object.keys(channels)])];
  const update = (v) => {
    edit((old) => ({ ...old, ...v }));
    err("");
    show(null);
  };
  async function voice(file) {
    if (!file) return;
    lock("Transcribing…");
    err("");
    try {
      const transcript = await c.onVoice(file);
      if (!transcript) throw Error("No speech detected. Try another file or paste the text.");
      update({ text: [note.text, transcript].filter(Boolean).join("\n") });
    } catch (e) {
      err(e.message);
    } finally {
      lock("");
    }
  }
  async function capture() {
    if (working) return;
    err("");
    if (!note.consent || !note.text.trim())
      return err("Add the conversation and confirm you have permission.");
    if (note.dealId === "new" && !note.company.trim()) return err("Enter the company name.");
    if (!check) {
      const input = {
        ...note,
        channel,
        currency: d.currency || c.currency,
        source: crypto.randomUUID(),
      };
      const result = c.previewFirst(input);
      if (result.error) return err(result.error);
      show({ input, fields: result.proposals.filter((x) => x.sourceId === input.source) });
      return;
    }
    lock("Saving conversation…");
    try {
      await saveChain.current;
      await c.saveFirst(check.input);
      edit({ text: "", company: "", consent: false, dealId: "" });
      show(null);
      move("plan", { source: check.input.source, next: "review" });
    } catch (e) {
      err(e.message);
    } finally {
      lock("");
    }
  }
  const order = [
    "welcome",
    ...(owner ? ["role", "company"] : []),
    "goal",
    "sample",
    "decision",
    "channels",
    "conversation",
    "plan",
    "ready",
  ];
  const step = order.includes(d.step) ? d.step : "welcome",
    i = order.indexOf(step),
    r = roles[focus],
    sym = symbols[d.currency] || symbols[c.currency] || "₦",
    ex = examples[focus](sym);
  const goals = choices[focus],
    goal = goals.includes(d.goal) ? d.goal : goals[0];
  const options = [
    ...new Set([
      ...(d.source ? ["review"] : []),
      goal,
      ...choices[c.role],
      ...(owner ? ["capture", "integrations"] : []),
    ]),
  ].filter((x) => !(x === "team" && d.size === "Just me" && goal !== "team"));
  const next = options.includes(d.next) ? d.next : d.next === "later" ? "later" : goal;
  const first = c.userName.trim().split(/\s+/)[0];
  const Select = window.KdSelect || "select";
  const patch = (v) => {
    set((old) => ({ ...old, ...v }));
    err("");
  };
  React.useLayoutEffect(() => {
    head.current?.focus({ preventScroll: true });
    head.current?.closest("main")?.scrollTo?.(0, 0);
    choose(null);
  }, [step]);
  function move(to, extra = {}) {
    if (step === "company" && to === "goal" && !d.name.trim()) {
      err("Enter your company name.");
      return;
    }
    const targetIdx = order.indexOf(to);
    setDir(targetIdx !== -1 && targetIdx < i ? "back" : "forward");
    const draft = { ...d, step: to, focus, goal, next, ...extra };
    if (to === "plan" && !draft.source) delete draft.channel;
    if (!owner) {
      for (const k of ["name", "size", "industry", "currency"]) delete draft[k];
    }
    err("");
    if (to === "done" || to === "ready") lock("Saving…");
    else set(draft);
    latestDraft.current = draft;
    saveChain.current = saveChain.current
      .catch(() => {})
      .then(async () => {
        if (latestDraft.current !== draft && draft.step !== "ready" && draft.step !== "done") {
          return;
        }
        try {
          await c.onSaveJourney(draft);
          if (to === "ready") set(draft);
        } catch (e) {
          if (latestDraft.current === draft) {
            err(e.message || "We couldn’t save this step. Try again.");
          }
        } finally {
          if (to === "ready" || to === "done") lock("");
        }
      });
  }
  function field(label, key, values) {
    const props = { value: d[key], onChange: (e) => patch({ [key]: e.target.value }) };
    return (
      <label>
        {label}
        {values ? (
          <Select {...props} aria-label={label}>
            {values.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        ) : (
          <input {...props} maxLength={100} autoComplete="organization" />
        )}
      </label>
    );
  }
  function option(id, title, desc, img, active, select) {
    return (
      <button type="button" key={id} className="kj-option" aria-pressed={active} onClick={select}>
        {art(img)}
        <span>
          {title}
          {desc && <small>{desc}</small>}
        </span>
        <b aria-hidden="true">{active ? "✓" : ""}</b>
      </button>
    );
  }
  const copy = {
    welcome: [
      first ? "Welcome, " + first + "." : "Welcome to Klozdesk.",
      owner
        ? "I’m Kloza. Let’s set up your workspace, then try a deal together."
        : "I’m Kloza. You’re joining " +
          c.workspaceName +
          " on the " +
          { rep: "sales team", manager: "sales management team", finance: "finance team" }[c.role] +
          ". Let’s try a deal together.",
      "welcome",
      "Let’s get started",
    ],
    role: [
      "How do you spend your day?",
      "I’ll tailor your example and first steps. You’ll keep full owner access.",
      "invite",
      "Continue",
    ],
    company: [
      "Tell me about your business.",
      "I’ll use your industry to suggest deal fields. You can change these settings later.",
      "folder",
      "Continue",
    ],
    goal: [
      "What would help most?",
      "Choose one priority. I’ll put a shortcut on Today.",
      r[2],
      "Try a sample deal",
    ],
    sample: [
      "A message from Lagoon Foods.",
      "Read the message, then see what I picked up. This example stays out of your workspace.",
      "listening",
      "Show me what matters",
    ],
    decision: [ex[0], ex[1], "suggesting", "Continue"],
    channels: [
      "Where do your customers reach you?",
      "Choose one source for your first conversation. Only the content you share will be used.",
      "listening",
      "Continue with " + channels[channel],
    ],
    conversation: check
      ? [
          "Check your conversation.",
          c.preview
            ? "Preview only. Nothing will be saved."
            : "This note will be visible in your workspace. Suggested changes stay pending until reviewed.",
          "suggesting",
          c.preview ? "Simulate save" : "Save for review",
        ]
      : [
          prompts[focus],
          c.preview
            ? "Preview only. Use fictional details."
            : (focus === "finance" ? "A payment note won’t verify a payment. " : "") +
              "Share only the relevant part. Unsaved text stays on this device.",
          "capture",
          "Check conversation",
        ],
    plan: [
      d.source ? "Your conversation is ready for review." : "Where would you like to start?",
      "Choose a first action for Today. You’ll review everything before sending or connecting anything.",
      "calendar",
      "Prepare my workspace",
    ],
    ready: [
      r[4],
      next === "later"
        ? "You can pick up the practice guide whenever you like on Today."
        : "Look for “" + tasks[next][1] + "” on Today. I’ll be there when you need me.",
      "success",
      "Take me to Today",
    ],
  }[step];
  const finance = focus === "finance";
  const quote = finance
    ? `We’ve transferred the ${sym}850,000 deposit for the ${sym}8.5m order. I’ve attached the receipt. Can you confirm?`
    : `We’ve agreed on ${sym}8.5m. Our MD will sign off on Thursday. Please send the revised invoice tomorrow morning.`;
  return (
    <div className="kj-shell">
      <header>
        <strong>
          <img src="assets/klozdesk-icon-brand.png" alt="" />
          Klozdesk
        </strong>
        <div className="kj-progress" aria-label={"Step " + (i + 1) + " of " + order.length}>
          {order.map((x, j) => (
            <i key={x} data-on={j <= i} />
          ))}{" "}
        </div>
        <div className="kj-header-meta">
          <span>
            {i + 1} / {order.length}
          </span>
          {step !== "ready" && (
            <button
              type="button"
              className="kj-skip"
              disabled={!!working}
              onClick={() => move("done", { next: "later" })}
            >
              Skip
            </button>
          )}
        </div>
      </header>
      <main>
        <div className="kj-layout" key={step} data-dir={dir}>
          <aside aria-hidden="true">
            {art(copy[2])}
            <p>{step === "welcome" ? "Meet Kloza" : r[0]}</p>
            <strong>{step === "welcome" ? "Every deal starts with a conversation." : r[3]}</strong>
          </aside>
          <section>
            <div className="kj-kloza">
              {art("cloud")} Kloza <span>·</span>{" "}
              {["decision", "sample"].includes(step) ? "Sample deal" : roles[c.role][0]}
            </div>
            <h1 ref={head} tabIndex={-1}>
              {copy[0]}
            </h1>
            <p>{copy[1]}</p>
            <fieldset disabled={!!working}>
              {step === "welcome" && (
                <div className="kj-note">
                  About 2 minutes · You can resume on another device after each step.
                </div>
              )}
              {step === "role" &&
                Object.entries(roles).map(([k, v]) =>
                  option(k, v[0], v[1], v[2], focus === k, () =>
                    patch({ focus: k, goal: choices[k][0], next: choices[k][0] }),
                  ),
                )}
              {step === "company" && (
                <div className="kj-fields">
                  {field("Company name", "name")}
                  {field("Industry", "industry", [
                    ...new Set(["Other", ...Object.keys(c.templates)]),
                  ])}
                  {field("Sales team size", "size", ["Just me", "2–5", "6–20", "21+"])}
                  {field("Default deal currency", "currency", ["NGN", "USD", "GBP", "EUR"])}
                </div>
              )}
              {step === "goal" &&
                goals.map((k) =>
                  option(
                    k,
                    finance && k === "review"
                      ? "Verify incoming payments"
                      : finance
                        ? "Check deal amounts"
                        : tasks[k][0],
                    null,
                    tasks[k][2],
                    goal === k,
                    () => patch({ goal: k, next: k }),
                  ),
                )}
              {step === "sample" && (
                <blockquote>
                  <small>Amaka · Lagoon Foods</small>“{quote}”
                </blockquote>
              )}
              {step === "decision" && (
                <div className="kj-decision">
                  <dl className="kj-facts">
                    {(finance
                      ? [
                          ["Order", `${sym}8,500,000`],
                          ["Deposit reported", `${sym}850,000`],
                          ["Bank match", "Pending"],
                        ]
                      : [
                          ["Deal value", `${sym}8,500,000`],
                          ["MD sign-off", "Thursday"],
                          ["Revised invoice", "Tomorrow morning"],
                        ]
                    ).map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <details>
                    <summary>Read the buyer’s message</summary>
                    {quote}
                  </details>
                  {[2, 3].map((n, j) => (
                    <button
                      type="button"
                      key={n}
                      className="kj-option"
                      aria-pressed={answer === j}
                      onClick={() => choose(j)}
                    >
                      {ex[n]}
                    </button>
                  ))}
                  <div
                    role="status"
                    data-tone={
                      answer === null ? undefined : answer === ex[4] ? "success" : "warning"
                    }
                  >
                    {answer !== null && (answer === ex[4] ? ex[5] : "Take another look. " + ex[1])}
                  </div>
                </div>
              )}
              {step === "channels" && (
                <div className="kj-channels">
                  {keys.map((k) => (
                    <button
                      type="button"
                      key={k}
                      aria-pressed={channel === k}
                      className="kj-option"
                      onClick={() => patch({ channel: k })}
                    >
                      {k === "manual" ? (
                        art("capture")
                      ) : (
                        <img
                          alt=""
                          width="30"
                          height="30"
                          src={"assets/integrations/" + k + "-logo.svg"}
                        />
                      )}
                      <span>{channels[k]}</span>
                    </button>
                  ))}
                  <p>
                    {channel === "whatsapp"
                      ? "Paste a message or upload a voice note. On Android, you can also share to the installed Klozdesk app."
                      : channel === "manual"
                        ? "Type a short recap or paste a transcript."
                        : ["gmail", "outlook"].includes(channel)
                          ? "Paste the relevant email thread. Direct mailbox connection isn’t available yet."
                          : "Paste a deal note from your CRM. Live sync isn’t available yet."}
                  </p>
                </div>
              )}
              {step === "conversation" &&
                (check ? (
                  <div className="kj-check">
                    <strong>
                      {note.dealId === "new"
                        ? "New deal · " + note.company
                        : c.firstDeals.find((x) => x.id === note.dealId)?.company}
                    </strong>
                    <blockquote>{note.text}</blockquote>
                    <dl className="kj-facts">
                      {check.fields.map((f) => (
                        <div key={f.id}>
                          <dt>{f.field}</dt>
                          <dd>{f.edited || "Needs your input"}</dd>
                        </div>
                      ))}
                    </dl>
                    {!check.fields.length && <p>Only the original note will be saved.</p>}
                  </div>
                ) : (
                  <div className="kj-fields kj-conversation">
                    <label>
                      Deal
                      <select
                        value={note.dealId}
                        onChange={(e) => update({ dealId: e.target.value })}
                      >
                        {c.firstDeals.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.company} · {x.product}
                          </option>
                        ))}
                        <option value="new">Create a new deal</option>
                      </select>
                    </label>
                    {note.dealId === "new" && (
                      <label>
                        Company name
                        <input
                          value={note.company}
                          maxLength={200}
                          onChange={(e) => update({ company: e.target.value })}
                        />
                      </label>
                    )}
                    <label>
                      {channels[channel]} · Conversation
                      <textarea
                        rows={4}
                        maxLength={20000}
                        value={note.text}
                        placeholder="Paste a message or write a short recap…"
                        onChange={(e) => update({ text: e.target.value })}
                      />
                    </label>
                    <label className="kj-permission">
                      <input
                        type="checkbox"
                        checked={note.consent}
                        onChange={(e) => update({ consent: e.target.checked })}
                      />
                      I have permission to share this content with my workspace and process it in
                      Klozdesk.
                    </label>
                    {c.canTranscribe && (
                      <label>
                        Transcribe audio · up to 3.2 MB
                        <input
                          type="file"
                          accept="audio/*,.opus,.ogg"
                          disabled={!note.consent}
                          onChange={(e) => {
                            voice(e.target.files[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                ))}
              {step === "plan" &&
                options.map((k) =>
                  option(
                    k,
                    tasks[k][1],
                    d.source && k === "review"
                      ? "Check your saved conversation"
                      : k === goal
                        ? "Based on your priority"
                        : null,
                    tasks[k][2],
                    next === k,
                    () => patch({ next: k }),
                  ),
                )}
            </fieldset>
            {error && <div role="alert">{error}</div>}
            <footer>
              {i > 0 && step !== "ready" && !d.source && (
                <button
                  type="button"
                  disabled={!!working}
                  onClick={() => (check ? show(null) : move(order[i - 1]))}
                >
                  Back
                </button>
              )}
              {step === "sample" && (
                <button type="button" onClick={() => move("channels")}>
                  Skip example
                </button>
              )}
              {(step === "channels" || (step === "conversation" && !check)) && (
                <button
                  disabled={!!working}
                  type="button"
                  onClick={() => {
                    edit({ ...note, text: "", consent: false });
                    move("plan");
                  }}
                >
                  Skip for now
                </button>
              )}
              {step === "plan" && (
                <button
                  disabled={!!working}
                  type="button"
                  onClick={() => move("ready", { next: "later" })}
                >
                  Do this later
                </button>
              )}
              <button
                type="button"
                className="kj-primary"
                disabled={!!working || (step === "decision" && answer !== ex[4])}
                onClick={() =>
                  step === "conversation"
                    ? capture()
                    : move(order[i + 1] || "done", step === "channels" ? { channel } : {})
                }
              >
                {working || copy[3]} <span aria-hidden="true">→</span>
              </button>
            </footer>
            {error && step !== "conversation" && (
              <button type="button" className="kj-exit" onClick={c.onLeaveJourney}>
                Continue without saving
              </button>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
window.KdJourney = ({ config: c }) =>
  c.gate === "active" && roles[c.role] ? (
    <Journey key={c.userId + c.workspaceId + c.role} c={c} />
  ) : (
    <div className="kj-shell kj-wait">
      {art("welcome")}
      {c.gate === "error" ? (
        <div>
          <p>We couldn’t load your preferences.</p>
          <button className="kj-primary" onClick={c.onRetryJourney}>
            Try again
          </button>
          <button onClick={c.onLeaveJourney}>Open workspace</button>
        </div>
      ) : (
        <span role="status">Opening your workspace…</span>
      )}
    </div>
  );
window.KdFirstAction = ({ config: c }) => {
  const j = c.journey,
    k = j?.next;
  if (j?.step !== "done" || !tasks[k] || c.progress.hidden || c.progress.live.includes(k))
    return null;
  return (
    <div className="kj-first">
      {art(tasks[k][2])}
      <div>
        <small>Your first step</small>
        <strong>{tasks[k][1]}</strong>
      </div>
      <button
        onClick={() =>
          k === "review" && j.source && c.reviewFirst ? c.reviewFirst(j.source) : c.onWork(k)
        }
      >
        Start →
      </button>
    </div>
  );
};
