//@ Keep drafts scoped to one workspace and deal, even on a background refresh.
window.KdOperations = function Operations({ config: c }) {
  if (!c || c.sample) return null;
  return window.React.createElement(OperationForms, { key: c.scope, c });
};
function OperationForms({ c }) {
  const R = window.React,
    h = R.createElement;
  const [error, setError] = R.useState(null);
  const saving = R.useRef(false);
  const draftKey='kd-task:'+c.account+':'+c.scope;
  const taskForm=R.useRef(null);
  R.useEffect(()=>{
    const f=taskForm.current;
    try{
      const draft=JSON.parse(sessionStorage.getItem(draftKey)||'null');
      if(!f||!draft)return;
      if(c.book.tasks.some(t=>t.id===draft.eventId)){sessionStorage.removeItem(draftKey);return;}
      for(const [key,v] of Object.entries(draft)){
        const input=f.elements.namedItem(key);
        if(input){if(input.type==='checkbox')input.checked=!!v;else input.value=v}
      }
      f.closest('details').open=true;
      setError({key:'task.add:',text:'Recovered your unsaved task. Review the owner and prerequisite before saving.'});
    }catch{}
  },[draftKey]);
  const stash=f=>{try{sessionStorage.setItem(draftKey,JSON.stringify(Object.fromEntries(new FormData(f))))}catch{}};
  const money = (n) => "₦" + (n / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 });
  const button = (text, name) =>
    h(
      "button",
      {
        className: "kd-secondary kd-evidence-button",
        type: "submit",
        disabled: c.busy,
        name: "decision",
        value: name,
      },
      text,
    );
  const input = (name, label, type = "text") =>
    h(
      "label",
      null,
      label,
      h("input", {
        required: true,
        name,
        type,
        maxLength: 200,
        ...(name === "amount" ? { inputMode: "decimal", placeholder: "10,000,000" } : {}),
      }),
    );
  const form = (kind, target, ...children) => {
    const key = kind + ":" + (target?.id || "");
    const warn = (text) => setError({ key, text });
    async function submit(f, action) {
      if (c.busy || saving.current) return;
      const data = Object.fromEntries(new FormData(f));
      if(action==='task.add')stash(f);
      if (!action) return;
      let details = {
        value: data.task,
        owner: data.ownerId?c.people.find(x=>x.id===data.ownerId)?.label:data.owner,
        ...(data.ownerId?{ownerId:data.ownerId}:{}),
        ...(data.dueTime?{dueTime:data.dueTime}:{}),
        due: data.due,
        department: data.department || "Sales",
        ...(data.quoteGate ? { quoteGate: true } : {}),
        ...(data.dependsOn ? { dependsOn: data.dependsOn } : {}),
      };
      if (action === "payment.report") {
        const raw = data.amount.trim().replace(/^(₦|NGN)\s*/i, "");
        if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw))
          return warn("Enter the exact naira amount, for example 10,000,000.");
        const kobo = Math.round(Number(raw.replaceAll(",", "")) * 100);
        if (kobo <= 0 || kobo > 1e14)
          return warn("Enter a payment above ₦0 and no more than ₦1 trillion.");
        if (!data.reference.trim()) return warn("Enter a unique payment reference.");
        details = { kobo, value: money(kobo), reference: data.reference.trim() };
      }
      if (target) {
        details = { target: target.id, value: target.value };
        if (data.reference) details.reference = data.reference.trim();
      }
      if (action === "task.add" && (!data.task.trim() || !details.owner?.trim()))
        return warn("Enter a task and its owner.");
      saving.current = true;
      try {
        const problem = data.eventId ? await c.save(action, details, data.eventId) : await c.save(action, details);
        if (problem) warn(problem);
        else {
          setError(null);
          f.reset();
          if(action==='task.add'){try{sessionStorage.removeItem(draftKey)}catch{} if(f.elements.eventId)f.elements.eventId.value=crypto.randomUUID()}
        }
      } catch {
        warn("Save interrupted. Check Today before retrying.");
      } finally {
        saving.current = false;
      }
    }
    return h(
      "form",
      {
        className: "kd-op-form",
        ...(kind==='task.add'?{ref:taskForm,onChange:e=>stash(e.currentTarget)}:{}),
        onSubmit: (e) => {
          e.preventDefault();
          submit(e.currentTarget, kind);
        },
      },
      ...children,
      error?.key === key ? h("p", { role: "alert" }, error.text) : null,
    );
  };
  const { tasks, payments, pending, verified, balance } = c.book;
  return h(
    "section",
    { className: "kd-work kd-ops" },
    c.record&&(c.property||c.record.closedStatus==="won")?h(window.KdRelease,{config:c}):null,
    h("h2", null, "Parallel tasks"),
    h(
      "p",
      null,
      "Tasks appear on Today until completed. Assigned members can acknowledge in the deal. No email or WhatsApp is sent.",
    ),
    ...tasks.map((t) =>
      h(
        "article",
        { key: t.id, "data-attention-task": t.id },
        h("strong", null, t.value),
        t.ownerId?h("p",null,c.record.taskAcks?.[t.id]===t.ownerId?"Acknowledged by "+t.owner:"Awaiting acknowledgement · in app only"):null,
        t.ownerId&&t.ownerId===c.account&&!c.record.taskAcks?.[t.id]?h("button",{type:"button",className:"kd-secondary",onClick:async()=>{const err=await c.patch({taskAcks:{...c.record.taskAcks,[t.id]:c.account}});if(err)setError({key:"task.ack:"+t.id,text:err});else setError(null)}},"Acknowledge task"):null,
        error?.key==="task.ack:"+t.id?h("p",{role:"alert"},error.text):null,
        h(
          "p",
          null,
          t.owner +
            " · " +
            t.due + (t.dueTime?" "+t.dueTime+" WAT":"") +
            (t.department ? " · " + t.department : "") +
            (t.quoteGate ? " · Blocks priced drafts" : ""),
        ),
        ...tasks
          .filter((x) => x.dependsOn === t.id)
          .map((x) => h("p", { key: x.id }, "Blocking " + x.value + " · " + x.owner)),
        tasks.some((x) => x.id === t.dependsOn)
          ? h("strong", null, "Waiting for " + tasks.find((x) => x.id === t.dependsOn).value)
          : form("task.close", t, button("Mark complete", "task.close")),
      ),
    ),
    h(
      "details",
      null,
      h("summary", null, "Add task"),
      form(
        "task.add",
        null,
        c.account?h("input",{type:"hidden",name:"eventId",defaultValue:crypto.randomUUID()}):null,
        input("task", "Task"),
        c.people?.length?h("label",null,"Owner",h("select",{name:"ownerId",required:true},h("option",{value:""},"Choose a member"),...c.people.map(x=>h("option",{key:x.id,value:x.id},x.label)))):input("owner", "Owner"),
        h("label",null,"Due time (WAT, optional)",h("input",{name:"dueTime",type:"time"})),
        input("due", "Due date", "date"),
        tasks.length
          ? h(
              "label",
              null,
              "Blocked by",
              h(
                "select",
                { name: "dependsOn" },
                h("option", { value: "" }, "No prerequisite"),
                ...tasks.map((t) =>
                  h("option", { key: t.id, value: t.id }, t.value + " · " + t.owner),
                ),
              ),
            )
          : null,
        h(
          "label",
          null,
          "Department",
          h(
            "select",
            { name: "department" },
            ...["Sales", "Engineering", "Finance", "Operations", "Management"].map((x) =>
              h("option", { key: x }, x),
            ),
          ),
        ),
        h(
          "label",
          null,
          h("input", { type: "checkbox", name: "quoteGate" }),
          "Technical sign-off required before copying a priced draft",
        ),
        button("Save task", "task.add"),
      ),
    ),
    c.useMilestones
      ? null
      : h(
          R.Fragment,
          null,
          h("h2", null, "Payments"),
          h(
            "p",
            null,
            "Awaiting verification " + money(pending) + " · Verified " + money(verified),
          ),
          h(
            "strong",
            null,
            c.hasAmount
              ? (balance < 0 ? "Credit " : "Outstanding ") + money(Math.abs(balance))
              : "Balance unavailable until a deal amount is set",
          ),
          h(
            "p",
            null,
            "Only verified receipts affect the balance. Use references, never bank details.",
          ),
          ...payments.map((p) =>
            h(
              "article",
              { key: p.id, "data-attention-receipt": p.id },
              h("strong", null, money(p.kobo) + " · " + p.reference),
              h("p", null, "Reported by " + p.actor),
              p.result
                ? h(
                    "p",
                    null,
                    (p.result.kind === "payment.verify" ? "Verified" : "Rejected") +
                      " by " +
                      p.result.actor +
                      " · " +
                      p.result.reference,
                  )
                : h(
                    R.Fragment,
                    null,
                    h("p", null, "Awaiting finance verification"),
                    c.finance
                      ? h(ReceiptDecision, {
                          payment: p,
                          save: c.save,
                          busy: c.busy,
                          balance,
                          hasAmount: c.hasAmount,
                          money,
                        })
                      : null,
                  ),
            ),
          ),
          h(
            "details",
            null,
            h("summary", null, "Report payment"),
            form(
              "payment.report",
              null,
              input("amount", "Amount (NGN)"),
              input("reference", "Unique payment reference or evidence ID"),
              button("Submit for verification", "payment.report"),
            ),
          ),
        ),
  );
}
function ReceiptDecision({ payment, save, busy, money, balance, hasAmount }) {
  const R = window.React,
    h = R.createElement;
  const [mode, choose] = R.useState("");
  const [message, setMessage] = R.useState("");
  const [problem, fail] = R.useState("");
  const locked = R.useRef(false);
  const first = R.useRef(null),
    reject = R.useRef(null);
  const field = R.useRef(null);
  const previous = R.useRef("");
  R.useEffect(() => {
    if (mode) field.current?.focus();
    else if (previous.current)
      (previous.current === "payment.reject" ? reject : first).current?.focus();
    previous.current = mode;
  }, [mode]);
  const verify = mode === "payment.verify";
  function change(next) {
    choose(next);
    setMessage("");
    fail("");
  }
  const action = (label, next, ref) =>
    h(
      "button",
      {
        ref,
        type: "button",
        className: "kd-secondary kd-evidence-button",
        disabled: busy,
        onClick: () => change(next),
      },
      label,
    );
  if (!mode)
    return h(
      "div",
      { className: "kd-op-form", role: "group", "aria-label": "Payment " + payment.reference },
      action("Verify receipt", "payment.verify", first),
      action("Reject report", "payment.reject", reject),
    );
  const after = balance - payment.kobo;
  return h(
    "form",
    {
      className: "kd-op-form",
      onSubmit: async (e) => {
        e.preventDefault();
        if (busy || locked.current) return;
        if (!message.trim()) {
          fail(
            verify ? "Enter the bank receipt reference." : "Explain why this report is incorrect.",
          );
          field.current?.focus();
          return;
        }
        locked.current = true;
        try {
          const error = await save(mode, {
            target: payment.id,
            value: payment.value,
            reference: message.trim(),
          });
          if (error) fail(error);
          else change("");
        } catch {
          fail("Could not confirm the save. Check the payment status before retrying.");
        } finally {
          locked.current = false;
        }
      },
    },
    h(
      "p",
      { "aria-live": "polite" },
      verify
        ? "Check " +
            money(payment.kobo) +
            " against your bank records. " +
            (hasAmount
              ? (after < 0 ? "This creates a credit of " : "New outstanding balance ") +
                money(Math.abs(after)) +
                ". "
              : "") +
            "This decision is final."
        : "Rejecting this report leaves the balance unchanged. This decision is final.",
    ),
    h(
      "label",
      null,
      verify ? "Bank receipt reference" : "Reason for rejection",
      h("input", {
        ref: field,
        required: true,
        value: message,
        maxLength: 200,
        disabled: busy,
        onChange: (e) => {
          setMessage(e.target.value);
          fail("");
        },
      }),
    ),
    h(
      "button",
      { type: "submit", className: "kd-primary kd-evidence-button", disabled: busy },
      verify ? "Confirm verification" : "Confirm rejection",
    ),
    action("Cancel", ""),
    problem ? h("p", { role: "alert" }, problem) : null,
  );
}
