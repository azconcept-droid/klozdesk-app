const React = window.React;
const money = (n) => "₦" + n.toLocaleString("en-NG");
const roles = ["Founder", "Sales manager", "Sales rep", "Engineering", "Finance", "Operations"];
const names = ["Bola", "Tunde", "Ada", "Chidi", "Amaka", "Seyi"];
const defaults = [
  ["Technical scope", 3, "Required", 0],
  ["Buyer acceptance", 2, "Required", 0],
  ["Signed contract", 1, "Required", 0],
  ["Verified deposit", 4, "Required", 0],
  ["Equipment available", 5, "Required", 0],
  ["Installation scheduled", 5, "Required", 0],
  ["Director approval", 0, "Quote (₦)", 50000000],
  ["Discount review", 1, "Discount (%)", 5],
  ["Contract revision", 0, "Increase (%)", 10],
];
const measures = ["Required", "Quote (₦)", "Discount (%)", "Increase (%)"];
function Practice() {
  const [role, pick] = React.useState(1),
    [rules, update] = React.useState(defaults),
    [done, mark] = React.useState([]),
    [released, release] = React.useState(false);
  const [values, set] = React.useState([1, 72000000, 7, 12]);
  function reset() {
    mark([]);
    release(false);
  }
  const required = rules.filter(
    ([, , metric, min]) => metric === "Required" || values[measures.indexOf(metric)] > min,
  );
  const waiting = required.filter((r) => !done.includes(r));
  const clear = waiting.length === 0 && required.length > 0;
  return (
    <section>
      <p>
        <strong>Practice only · Lagos Solar</strong> — changes reset when you leave. No live
        approvals or notifications.
      </p>
      <label>
        View as
        <select value={role} onChange={(e) => pick(+e.target.value)}>
          {roles.map((r, i) => (
            <option key={r} value={i}>
              {names[i]} · {r}
            </option>
          ))}
        </select>
      </label>
      <p>
        {
          [
            "Review revenue exposure and major changes",
            "Resolve discounts and contract blockers",
            "Confirm buyer acceptance before handoff",
            "Validate technical scope before quoting",
            "Match deposits to bank records",
            "Confirm equipment and installation before dispatch",
          ][role]
        }
      </p>
      <details>
        <summary>Scenario and approval policies</summary>
        {measures.slice(1).map((m, i) => (
          <label key={m}>
            {m}
            <input
              type="number"
              min="0"
              value={values[i + 1]}
              onChange={(e) => {
                set(values.map((v, j) => (j === i + 1 ? Math.max(0, +e.target.value) : v)));
                reset();
              }}
            />
          </label>
        ))}
        {role !== 0 ? (
          <p>Switch to Founder to configure rules.</p>
        ) : (
          <>
            {rules.map(([title, who, metric, min], i) => {
              function change(next) {
                update(rules.map((r, j) => (i === j ? next : r)));
                reset();
              }
              return (
                <div className="kc-rule" key={i}>
                  <strong>{title}</strong>
                  <select
                    aria-label={title + " approver"}
                    disabled={i < 6}
                    value={who}
                    onChange={(e) => change([title, +e.target.value, metric, min])}
                  >
                    {roles.map((r, j) => (
                      <option key={r} value={j}>
                        {r}
                      </option>
                    ))}
                  </select>
                  {metric !== "Required" && (
                    <label>
                      {metric} above
                      <input
                        type="number"
                        min="0"
                        value={min}
                        onChange={(e) => change([title, who, metric, Math.max(0, +e.target.value)])}
                      />
                    </label>
                  )}
                  {i >= 6 && (
                    <button
                      onClick={() => {
                        update(rules.filter((r) => r !== rules[i]));
                        reset();
                      }}
                    >
                      Remove {title}
                    </button>
                  )}
                </div>
              );
            })}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget,
                  d = new FormData(f),
                  title = d.get("title").trim();
                if (!title || rules.some((r) => r[0].toLowerCase() === title.toLowerCase()))
                  return f.querySelector("input").setCustomValidity("Enter a unique check name");
                update([...rules, [title, +d.get("who"), d.get("metric"), +d.get("min")]]);
                reset();
                f.reset();
              }}
            >
              <input
                name="title"
                placeholder="New check"
                aria-label="New check"
                required
                maxLength="60"
                onInput={(e) => e.target.setCustomValidity("")}
              />
              <select name="who" aria-label="New approver">
                {roles.map((r, j) => (
                  <option key={r} value={j}>
                    {r}
                  </option>
                ))}
              </select>
              <select name="metric" aria-label="Condition">
                {measures.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <label>
                Above (ignored for required checks)
                <input name="min" type="number" min="0" step="any" defaultValue="0" required />
              </label>
              <button>Add rule</button>
            </form>
          </>
        )}
      </details>
      <h3>
        Delivery readiness · {required.length - waiting.length}/{required.length}
      </h3>
      <progress value={required.length - waiting.length} max={required.length} />
      {required.map((r) => (
        <div className="kc-rule" key={r[0]}>
          <span>
            {r[0]} · {names[r[1]]} ({roles[r[1]]})
          </span>
          {done.includes(r) ? (
            "Approved"
          ) : r[1] === role ? (
            <button onClick={() => mark([...done, r])}>Approve {r[0]}</button>
          ) : (
            "Pending"
          )}
        </div>
      ))}
      <p role="status">
        {released
          ? "Simulated dispatch recorded"
          : clear
            ? "Ready for Operations"
            : "Dispatch blocked · " + waiting.map((r) => r[0]).join(", ")}
      </p>
      <button disabled={role !== 5 || !clear || released} onClick={() => release(true)}>
        Simulate dispatch
      </button>{" "}
      <button onClick={reset}>Reset approvals</button>
    </section>
  );
}
window.KdHandoffPractice = Practice;
const topics = {
  all: "All",
  tasks: "Due or blocked",
  finance: "Finance",
  technical: "Technical",
  review: "Approvals",
  idle: "Inactive",
};
const priority = ["Overdue", "Blocked", "Pending", "Due today", "Inactive"];
const amountLabel = (n, currency) =>
  n.toLocaleString("en-NG", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
function exposure(rows) {
  const sums = new Map();
  for (const d of rows)
    if (d.amount > 0) sums.set(d.currency, (sums.get(d.currency) || 0) + d.amount);
  return Array.from(sums, ([currency, n]) => amountLabel(n, currency)).join(" · ");
}

function attentionRows({ state: s, workflow: w, health, role, today, reviewers }) {
  const manager = role === "owner" || role === "manager";
  const finance = role === "finance";
  if (!manager && !finance && !["rep","sales_rep","field_rep","tech_lead"].includes(role)) return [];
  const signals = health.calculate(s, today);

  const norm = (x) =>
    String(x || "")
      .trim()
      .toLowerCase();
  const mine = [s.user?.email, s.user?.name, s.user?.id].map(norm).filter(Boolean);
  const owns = (label, id) => (id ? id === s.user?.id : mine.includes(norm(label)));
  const rows = [];
  for (const d of s.workspaceDeals || []) {
    if (d.sample) continue;
    const deal = w.deal(s, d),
      book = w.ledger(s, d.id),
      items = [];
    const responsible = manager || owns(deal.owner, d.ownerId);
    const snoozed = (type) =>
      (s.riskSnoozes || []).some(
        (r) => r.dealId === d.id && r.signalType === type && r.until >= today,
      );
    const add = (tag, rank, owner, reason, action, destination, target) =>
      items.push({ tag, rank, owner, reason, action, destination, target });
    if (manager || finance) {
      const pending = (d.paymentMilestones || []).filter(
        (m) => m && !["scheduled", "verified"].includes(m.status),
      );
      if (pending.length || (d.paymentReported && !d.paymentVerified))
        add(
          "finance",
          2,
          "Finance",
          pending.length === 1
            ? (pending[0].label || "Payment") + (Number(pending[0].amount)>0 ? " · "+amountLabel(Number(pending[0].amount),deal.currency||"NGN") : "")+" needs verification"
            : pending.length
              ? pending.length + " milestones need verification"
              : "Payment needs verification",
          role === "manager" ? "View payment" : "Check payment",
          "payment",
        );
      for (const p of book.payments.filter((p) => !p.result))
        add(
          "finance",
          2,
          "Finance",
          money(p.kobo / 100) + " reported · " + p.reference,
          role === "manager" ? "View receipt" : "Check receipt",
          "receipt",
          p.id,
        );
    }
    if (!finance && !d.closedStatus) {
      for (const t of book.tasks) {
        if (!responsible && !owns(t.owner, t.ownerId)) continue;
        const parent = book.tasks.find((x) => x.id === t.dependsOn);
        const late = !!t.due && w.late(t, today);
        if (
          !parent &&
          !t.quoteGate &&
          (!t.due || t.due > today || (late && snoozed("overdue_commitment")))
        )
          continue;
        const why = parent
          ? "Waiting for " + parent.value + " (" + (parent.owner || "unassigned") + ")"
          : t.quoteGate
            ? "Pricing blocked until sign-off"
            : "";
        const when = t.due ? "Due " + t.due + (t.dueTime ? " at " + t.dueTime + " WAT" : "") : "";
        add(
          t.quoteGate ? "technical" : "tasks",
          late ? 0 : parent || t.quoteGate ? 1 : 3,
          t.owner || t.department || "Unassigned",
          [t.value, why, when].filter(Boolean).join(" · "),
          "View task",
          "task",
          t.id,
        );
      }
      if (
        deal.nextAction &&
        !deal.actionDone &&
        deal.actionDue &&
        deal.actionDue <= today &&
        (responsible || owns(deal.actionOwner)) &&
        !(deal.actionDue < today && snoozed("overdue_commitment"))
      )
        add(
          "tasks",
          deal.actionDue < today ? 0 : 3,
          deal.actionOwner || "Unassigned",
          deal.nextAction + " · Due " + deal.actionDue,
          "Open deal",
          "deal",
        );
      if (responsible) {
        for (const proposal of s.proposals.filter(p=>p.dealId===d.id)) {
          if(proposal.status==="unknown") {
            add("review",2,deal.owner||"Sales",proposal.field+" needs clarification","Resolve field","resolve",proposal.id);
            continue;
          }
          if(proposal.status!=="pending" || (snoozed("unapproved_high_value") && w.isQuoteFieldForHealth(s,proposal.field))) continue;
          const roles=reviewers(proposal);
          const who=roles.length===4?"Any member":roles.map(r=>r[0].toUpperCase()+r.slice(1)).join(" or ");
          add("review",2,who,proposal.field+" awaiting a decision",roles.includes(role)?"Review change":"View request","review",proposal.id);
        }
      }
      if (responsible && signals.stalled.some((x) => x.id === d.id) && !snoozed("silent_stall"))
        add(
          "idle",
          4,
          deal.owner || "Unassigned",
          "No recorded activity for " + health.idleDays(s, d.id, today) + " days",
          "View evidence",
          "sources",
        );
    }
    if (items.length) {
      const amount = w.amount(s.reviewedFields[w.key(d.id, "amount")] || "0");
      rows.push({
        id: d.id,
        company: d.company,
        currency: deal.currency || "NGN",
        amount: Number.isFinite(amount) ? amount : 0,
        items: items.sort((a, b) => a.rank - b.rank),
      });
    }
  }
  return rows;
}

function AttentionList({ config: c }) {
  const [topic, select] = React.useState("all");
  const [expanded, expand] = React.useState(false);
  const rows = attentionRows(c);
  const matches = (i, key) => key === "all" || i.tag === key;
  const counts = Object.keys(topics)
    .map((key) => [key, rows.filter((d) => d.items.some((i) => matches(i, key))).length])
    .filter(([, n]) => n);
  const selected = counts.some(([k]) => k === topic) ? topic : "all";
  const list = rows
    .map((d) => ({ ...d, items: d.items.filter((i) => matches(i, selected)) }))
    .filter((d) => d.items.length)
    .sort((a, b) => a.items[0].rank - b.items[0].rank || (a.currency===b.currency ? b.amount-a.amount : a.currency.localeCompare(b.currency)) || a.company.localeCompare(b.company));
  const total = c.role==="finance" ? "" : exposure(list);
  const scope = {
    rep: "Your deals and assigned tasks",
    finance: "Finance",
    manager: "Team",
    owner: "Workspace",
  }[c.role];
  const action = (d, i) => (
    <button
      type="button"
      className="kd-evidence-button kd-secondary"
      onClick={() => c.act(d.id, i)}
      aria-label={i.action + " for " + d.company + " · " + i.reason}
    >
      {i.action} <span aria-hidden="true">→</span>
    </button>
  );
  if (!scope) return null;
  return (
    <section className="kd-attention" aria-label="Deals Needing Attention">
      <header>
        <h2><span className={`kd-art kd-art-alert kd-art-${rows.length ? "attention" : "reviewed"}`} aria-hidden="true" />Deals Needing Attention</h2>
        {!rows.length ? (
          <span className="ka-clear" role="status">
            No recorded blockers for you
          </span>
        ) : (
          <span aria-live="polite">
            {scope} · {list.length} {list.length === 1 ? "deal" : "deals"}
            {total && (
              <>
                {" "}
                · <strong>{total}</strong> in approved deal value
              </>
            )}
          </span>
        )}
      </header>
      {counts.length > 2 && (
        <><select aria-label="Filter deals by blocker" className="day-filter" value={selected} onChange={e=>{select(e.target.value);expand(false)}}>
          {counts.map(([key,n])=><option key={key} value={key}>{key==="all"?"All blockers":topics[key]} · {n}</option>)}
        </select>
        <div className="ka-filters" role="group" aria-label="Filter by blocker">
          {counts.map(([k, n]) => (
            <button
              type="button"
              key={k}
              aria-pressed={selected === k}
              onClick={() => {
                select(k);
                expand(false);
              }}
            >
              {topics[k]} · {n}
            </button>
          ))}
        </div></>
      )}
      {(expanded ? list : list.slice(0, 3)).map((d) => {
        const i = d.items[0];
        return (
          <article key={d.id}>
            <div className="ka-line">
              <div>
                <span className={"ka-priority ka-p" + i.rank}>{priority[i.rank]}</span>
                <strong>{d.company}</strong>
                {c.role!=="finance" && <span>{exposure([d]) || "Value unconfirmed"}</span>}
              </div>
              <div>
                <strong>{i.owner}</strong>
                <span>{i.reason}</span>
              </div>
              {action(d, i)}
            </div>
            {d.items.length > 1 && (
              <details>
                <summary>
                  {d.items.length - 1} more {d.items.length === 2 ? "issue" : "issues"}
                </summary>
                {d.items.slice(1).map((other, j) => (
                  <div className="ka-extra" key={j}>
                    <span>
                      <strong>{other.owner}</strong> · {other.reason}
                    </span>
                    {action(d, other)}
                  </div>
                ))}
              </details>
            )}
          </article>
        );
      })}
      {list.length > 3 && (
        <button
          className="ka-more"
          type="button"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? "Show fewer" : "View all " + list.length + " deals"}
        </button>
      )}
    </section>
  );
}
window.KdCoordination = function Coordination({ config: c }) {
  return c ? (
    <AttentionList key={[c.state.workspaceId, c.state.user?.id, c.role].join(":")} config={c} />
  ) : null;
};

window.KdRelease=function Release({config:c}){
 const [error,set]=React.useState(""),[busy,lock]=React.useState(false);
 const [ovReason,setOvReason]=React.useState("");
 const [,tick]=React.useState(0);
 React.useEffect(()=>{const id=setInterval(()=>tick(i=>i+1),15000);return()=>clearInterval(id)},[]);
 if(!c||c.sample||!c.record)return null;
 const {record:d,rules,manager,people,account}=c,r=d.reservation,h=d.opsHandover||{};
 const active=r&&(Date.parse(r.until)>Date.now()||h.acceptedBy);
 const policy=rules.releasePolicyOf?rules.releasePolicyOf(c.snapshot,d):"deposit-before-work";
 const policyLabel=rules.releasePolicyLabel?rules.releasePolicyLabel(policy):"Deposit before work";
 const run=async patch=>{if(busy)return;lock(true);try{set(await c.patch(patch)||"")}finally{lock(false)}};
 const problems=rules.releaseChecks(c.snapshot,d);
 const accept=()=>run({opsHandover:{...h,acceptedBy:account,acceptedAt:new Date().toISOString()}});
 const reserve=e=>{
 e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));
 const until=new Date(f.until+":00+01:00");if(!(until.getTime()>Date.now()))return set("Choose a future expiry in Lagos time.");
 run({reservation:{estate:f.estate.trim(),block:f.block.trim(),unit:f.unit.trim(),deposit:Number(f.deposit),until:until.toISOString(),clearance:f.clearance.trim(),heldBy:account}});
 };
 const releaseHold=async()=>{
  if(busy)return;
  const ok=c.confirm
   ? await c.confirm({title:"Release unit hold?",message:"Release this unit and clear its title evidence? The enquiry stays open.",confirmLabel:"Release hold",cancelLabel:"Keep hold",tone:"warning",icon:"hgi-alert-02"})
   : false;
  if(ok)run({reservation:null});
 };
 const savePolicy=e=>{
  e.preventDefault();
  const f=Object.fromEntries(new FormData(e.currentTarget));
  const nextPolicy=String(f.releasePolicy||"deposit-before-work");
  const patch={releasePolicy:nextPolicy};
  if(nextPolicy==="deposit-before-work"){
   const rawDep=String(f.requiredDeposit||"").trim();
   patch.requiredDeposit=rawDep?Number(rawDep):undefined;
   patch.creditTerms=undefined;
  }else if(nextPolicy==="invoice-on-credit"){
   patch.creditTerms=String(f.creditTerms||"").trim();
   patch.requiredDeposit=undefined;
  }else{
   patch.requiredDeposit=undefined;
   patch.creditTerms=undefined;
  }
  run(patch);
 };
 const submitOverride=async e=>{
  e.preventDefault();
  if(busy)return;
  const reason=ovReason.trim();
  if(reason.length<8)return set("Provide a clear override reason (at least 8 characters).");
  if(!c.overrideRelease)return set("Release override is unavailable here.");
  lock(true);
  try{
   const err=await c.overrideRelease(reason);
   set(err||"");
   if(!err)setOvReason("");
  }finally{lock(false);}
 };
 const send=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget)),member=people.find(x=>x.id===f.lead);
 if(!member)return set("Choose a workspace member.");
 run({opsHandover:{...h,leadId:member.id,lead:member.label,kickoffDate:f.date}})};
 const wat=r?new Date(Date.parse(r.until)+3600000).toISOString().slice(0,16):"";
 const canOverride=manager&&!h.acceptedBy&&!c.property&&!h.override&&problems.some(p=>/payment|deposit|credit terms/i.test(p));
 return <section className="kc">
 {c.property&&<>
 <h3>Unit reservation</h3>
 <p>{r?[r.estate,r.block,r.unit].join(" / ")+(h.acceptedBy?" · Allocated":active?" · Held until "+wat.replace("T"," ")+" WAT":" · Expired"):"No exclusive hold. Confirm availability before requesting payment."}</p>
 {r&&<p>Held by {people.find(x=>x.id===r.heldBy)?.label||d.owner||"Workspace manager"} · Required deposit · {c.currency} {r.deposit.toLocaleString("en-NG")} · Title evidence · {r.clearance||"Pending"}</p>}
 {manager&&!h.acceptedBy&&<details><summary>{r?"Edit hold and title clearance":"Reserve a unit"}</summary>
 <form key={JSON.stringify(r)} onSubmit={reserve}>
 <label>Development<input name="estate" required maxLength="100" defaultValue={r?.estate}/></label>
 <label>Block or phase<input name="block" required maxLength="60" defaultValue={r?.block}/></label>
 <label>Unit ID<input name="unit" required maxLength="60" defaultValue={r?.unit}/></label>
 <label>Hold until (WAT)<input type="datetime-local" name="until" required defaultValue={wat}/></label>
 <label>Required deposit ({c.currency})<input name="deposit" type="number" min="0.01" step="0.01" required defaultValue={r?.deposit}/></label>
 <label>Title clearance reference (leave blank until approved)<input name="clearance" maxLength="120" defaultValue={r?.clearance}/></label>
 <button disabled={busy}>Save reservation</button>
 {r&&<button type="button" disabled={busy} onClick={releaseHold}>Release hold</button>}
 </form></details>}
 </>}
 {d.closedStatus==="won"&&<>
 <h3>Receiving team</h3>
 <p>{h.lead||"Unassigned"} · {h.kickoffDate||"No handoff date"}</p>
 {!c.property&&<p>Release policy · <strong>{policyLabel}</strong>{policy==="deposit-before-work"&&Number(d.requiredDeposit)>0?" · Min deposit "+c.currency+" "+Number(d.requiredDeposit).toLocaleString("en-NG"):""}{policy==="invoice-on-credit"&&d.creditTerms?" · "+d.creditTerms:""}</p>}
 {!c.property&&manager&&!h.acceptedBy&&<details><summary>Configure release policy</summary>
 <form key={policy+":"+String(d.requiredDeposit||"")+":"+String(d.creditTerms||"")} onSubmit={savePolicy}>
 <label>Policy<select name="releasePolicy" defaultValue={policy}>
  <option value="deposit-before-work">Deposit before work</option>
  <option value="invoice-on-credit">Invoice on credit</option>
  <option value="no-payment-required">No payment required</option>
 </select></label>
 <label>Required deposit ({c.currency}, optional)<input name="requiredDeposit" type="number" min="0" step="0.01" defaultValue={d.requiredDeposit??""}/></label>
 <label>Credit terms (for invoice-on-credit, e.g. Net 30)<input name="creditTerms" maxLength="200" defaultValue={d.creditTerms||""}/></label>
 <button disabled={busy}>Save release policy</button>
 </form></details>}
 {h.override&&<p>Release override authorized by {h.override.by}: {h.override.reason}</p>}
 {canOverride&&<details><summary>Authorize payment gate override</summary>
 <form onSubmit={submitOverride}>
 <label>Override reason (logged in audit history)<input name="reason" required minLength="8" maxLength="500" placeholder="e.g. MD approved Net 14 PO #4421" value={ovReason} onChange={e=>setOvReason(e.target.value)}/></label>
 <button disabled={busy}>Authorize override</button>
 </form></details>}
 {manager&&!h.acceptedBy&&<form onSubmit={send}><label>Receiving member<select name="lead" required defaultValue={h.leadId||""}><option value="">Choose a member</option>{people.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
 <label>Handoff date<input type="date" required name="date" defaultValue={h.kickoffDate}/></label>
 <button disabled={busy}>Save recipient</button></form>}
 <p role="status">{problems.length?"Hold release · "+problems.join(" · "):h.acceptedBy?"Accepted by "+h.lead:"Awaiting acceptance by "+h.lead}</p>
 {h.leadId===account&&!h.acceptedBy&&<button disabled={busy||!!problems.length} onClick={accept}>Accept handoff</button>}</>}
 {error&&<p role="alert">{error}</p>}
 </section>
}
