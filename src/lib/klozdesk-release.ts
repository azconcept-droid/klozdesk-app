/* eslint-disable @typescript-eslint/no-explicit-any */
// Shared browser/API decisions. The workspace revision check serializes competing holds.
export const RELEASE_POLICIES = [
  "deposit-before-work",
  "invoice-on-credit",
  "no-payment-required",
] as const;
export type ReleasePolicy = (typeof RELEASE_POLICIES)[number];

type Row = Record<string, any> &
  Partial<
    Record<
      | "amount"
      | "archived"
      | "bankRef"
      | "block"
      | "closedStatus"
      | "company"
      | "creditTerms"
      | "dealId"
      | "estate"
      | "fieldDefs"
      | "id"
      | "key"
      | "kind"
      | "label"
      | "memberId"
      | "note"
      | "onboarding"
      | "opsHandover"
      | "override"
      | "owner"
      | "ownerId"
      | "paymentMilestones"
      | "policy"
      | "quote"
      | "receiptData"
      | "receiptName"
      | "releasePolicy"
      | "requiredDeposit"
      | "reservation"
      | "reviewHistory"
      | "reviewedFields"
      | "status"
      | "target"
      | "taskAcks"
      | "taskOwners"
      | "unit"
      | "value"
      | "workspaceDeals",
      any
    >
  >;
const ref = (v: unknown) =>
  String(v ?? "")
    .normalize("NFKC")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "");
export const unitKey = (r: Row) => [r?.estate, r?.block, r?.unit].map(ref).join("|");
export const isReleasePolicy = (v: unknown): v is ReleasePolicy =>
  typeof v === "string" && (RELEASE_POLICIES as readonly string[]).includes(v);
export function releasePolicyOf(state: Row, deal?: Row): ReleasePolicy {
  if (isReleasePolicy(deal?.releasePolicy)) return deal.releasePolicy;
  if (isReleasePolicy(state?.policy?.releasePolicy)) return state.policy.releasePolicy;
  return "deposit-before-work";
}
export function releasePolicyLabel(policy: ReleasePolicy): string {
  if (policy === "invoice-on-credit") return "Invoice on credit";
  if (policy === "no-payment-required") return "No payment required";
  return "Deposit before work";
}
export function propertyMode(state: Row, deal: Row) {
  return (
    !!deal?.reservation ||
    state.onboarding?.industry?.toLowerCase?.() === "real estate" ||
    (state.fieldDefs || []).some((x: Row) => x.key === "property type" && !x.archived)
  );
}
export function releaseChecklistFor(state: Row, deal?: Row) {
  if (deal && propertyMode(state, deal)) {
    return [
      { key: "scope", label: "Buyer identity and agreed property checked" },
      { key: "contacts", label: "Unit and buyer contacts confirmed" },
      { key: "mobilization", label: "Deposit reconciled with Finance" },
      { key: "siteAccess", label: "Title clearance and allocation documents checked" },
    ];
  }
  const industry = String(state?.onboarding?.industry || "").toLowerCase();
  if (industry === "b2b saas") {
    return [
      { key: "scope", label: "Security review & technical scope approved" },
      { key: "contacts", label: "Customer admin & onboarding contacts confirmed" },
      { key: "mobilization", label: "Subscription billing / deposit confirmed with Finance" },
      { key: "siteAccess", label: "Workspace provisioning & go-live date locked" },
    ];
  }
  if (industry === "software & agencies") {
    return [
      { key: "scope", label: "Project scope & creative/artwork brief signed off" },
      { key: "contacts", label: "Client sponsor & review contacts handed over" },
      { key: "mobilization", label: "Retainer / mobilization payment confirmed with Finance" },
      { key: "siteAccess", label: "Repo, asset access & sprint kickoff date locked" },
    ];
  }
  if (industry === "professional services") {
    return [
      { key: "scope", label: "Engagement terms & deliverable scope signed off" },
      { key: "contacts", label: "Client executive & working contacts confirmed" },
      { key: "mobilization", label: "Retainer / fee schedule confirmed with Finance" },
      { key: "siteAccess", label: "Data room access & engagement kickoff date locked" },
    ];
  }
  if (industry === "logistics") {
    return [
      { key: "scope", label: "Route, SLA & fleet capacity confirmed" },
      { key: "contacts", label: "Dispatch & receiving warehouse contacts handed over" },
      { key: "mobilization", label: "Freight deposit / credit terms confirmed with Finance" },
      { key: "siteAccess", label: "Loading window & dispatch kickoff date locked" },
    ];
  }
  if (industry === "equipment supply") {
    return [
      { key: "scope", label: "SKU spec, quantity & stock availability confirmed" },
      { key: "contacts", label: "Receiving site & technical contacts handed over" },
      { key: "mobilization", label: "Deposit / payment terms confirmed with Finance" },
      { key: "siteAccess", label: "Warehouse dispatch & delivery date locked" },
    ];
  }
  if (industry === "manufacturing") {
    return [
      { key: "scope", label: "Batch spec, tooling & quality criteria signed off" },
      { key: "contacts", label: "Production & buyer QA contacts confirmed" },
      { key: "mobilization", label: "Production deposit confirmed with Finance" },
      { key: "siteAccess", label: "Factory slot & dispatch schedule locked" },
    ];
  }
  return [
    { key: "scope", label: "Technical scope & approved specs confirmed" },
    { key: "contacts", label: "Site location & key contacts handed over" },
    { key: "mobilization", label: "Mobilization payment status confirmed with Finance" },
    { key: "siteAccess", label: "Site access & installation kickoff date locked" },
  ];
}
function hasAuthorizedOverride(h: Row) {
  const ov = h?.override;
  return (
    !!ov &&
    typeof ov.byId === "string" &&
    !!ov.byId.trim() &&
    typeof ov.reason === "string" &&
    ov.reason.trim().length >= 8 &&
    ["owner", "manager"].includes(ov.role)
  );
}
export function releaseChecks(state: Row, d: Row, now = Date.now()) {
  const h = d.opsHandover || {},
    r = d.reservation,
    reasons: string[] = [];
  const property = propertyMode(state, d);
  const policy = releasePolicyOf(state, d);
  const override = hasAuthorizedOverride(h);
  const ms: Row[] = d.paymentMilestones || [];
  const paid = ms
    .filter((m) => m.status === "verified")
    .reduce((n, m) => n + Math.round(m.amount * 100), 0);
  const history: Row[] = (state.reviewHistory || []).filter((e: Row) => e.dealId === d.id);
  const open = history.filter(
    (t) =>
      t.kind === "task.add" && !history.some((x) => x.kind === "task.close" && x.target === t.id),
  );
  if (d.closedStatus !== "won") reasons.push("Commercial win pending");
  if (!h.leadId || !h.lead?.trim()) reasons.push("Choose a receiving member");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h.kickoffDate || "")) reasons.push("Set the handoff date");
  if (!["scope", "contacts", "mobilization", "siteAccess"].every((k) => h.checks?.[k] === true))
    reasons.push("Finish all four checks");
  if (ms.some((m) => m.status === "claimed")) reasons.push("Finance has unverified claims");
  if (property) {
    if (!r || (!(Date.parse(r.until) > now) && !h.acceptedBy))
      reasons.push("Reserve this unit before release");
    if (!r?.clearance?.trim()) reasons.push("Record title clearance evidence");
    if (!(r?.deposit > 0) || paid < Math.round(r.deposit * 100))
      reasons.push("Required deposit not verified");
    if (!state.reviewedFields?.[d.id + ":amount"]) reasons.push("Approve the deal price");
  } else if (policy === "deposit-before-work") {
    if (!override) {
      const minDep = Number(d.requiredDeposit) > 0 ? Number(d.requiredDeposit) : 0;
      if (!paid) {
        reasons.push(
          ms.length
            ? "Payment verification pending"
            : "Payment verification required before release (deposit-before-work policy)",
        );
      } else if (minDep > 0 && paid < Math.round(minDep * 100)) {
        reasons.push("Required deposit not verified");
      }
    }
  } else if (policy === "invoice-on-credit") {
    if (!state.reviewedFields?.[d.id + ":amount"])
      reasons.push("Approve the deal price for credit invoicing");
    if (!String(d.creditTerms || "").trim() && !override)
      reasons.push("Record approved credit terms before release");
  }
  for (const t of open) reasons.push("Open task · " + t.value + " (" + t.owner + ")");
  return reasons;
}
export function paymentProblem(deals: Row[], d: Row, m: Row) {
  if (m.status === "scheduled") return "";
  const key = ref(m.note),
    bank = ref(m.bankRef);
  for (const deal of deals)
    for (const x of deal.paymentMilestones || []) {
      if ((deal.id === d.id && x.id === m.id) || x.status === "scheduled") continue;
      if (
        (key && key === ref(x.note) && deal.id === d.id) ||
        (bank && bank === ref(x.bankRef)) ||
        (!key &&
          !ref(x.note) &&
          deal.id === d.id &&
          ref(m.label) === ref(x.label) &&
          m.amount === x.amount)
      )
        return (
          "Duplicate payment. Review " +
          deal.company +
          " · " +
          x.label +
          " before recording another credit."
        );
    }
  return "";
}
export function releaseProblem(
  old: Row,
  next: Row,
  role: string,
  userId?: string,
  now = Date.now(),
) {
  const deals: Row[] = next.workspaceDeals || [],
    before: Row[] = old.workspaceDeals || [];
  const manager = ["owner", "manager"].includes(role);
  const same = (a: unknown, b: unknown): boolean =>
    a === b ||
    (!!a &&
      !!b &&
      typeof a === "object" &&
      typeof b === "object" &&
      Object.keys(a).length === Object.keys(b).length &&
      Object.entries(a).every(([k, v]) => Object.hasOwn(b, k) && same(v, (b as Row)[k])));
  const held = new Map<string, string>();
  for (const prior of before)
    if (
      (prior.reservation || prior.opsHandover?.acceptedBy) &&
      !deals.some((d) => d.id === prior.id)
    )
      return "Keep the reserved deal on record.";
  for (const d of deals) {
    const prev = before.find((x) => x.id === d.id) || {},
      r = d.reservation,
      h = d.opsHandover || {},
      p = prev.opsHandover || {};
    if (
      d.releasePolicy !== prev.releasePolicy ||
      d.requiredDeposit !== prev.requiredDeposit ||
      d.creditTerms !== prev.creditTerms
    ) {
      if (!manager || p.acceptedBy)
        return "Only a manager or the owner can change release policy before handoff acceptance.";
      if (d.releasePolicy !== undefined && !isReleasePolicy(d.releasePolicy))
        return "Choose a valid release policy.";
      if (
        d.requiredDeposit !== undefined &&
        (!Number.isFinite(d.requiredDeposit) || d.requiredDeposit < 0 || d.requiredDeposit > 1e12)
      )
        return "Enter a valid required deposit amount.";
    }
    if (r && (Date.parse(r.until) > now || h.acceptedBy)) {
      const key = unitKey(r);
      if (held.has(key))
        return "Unit already held by another active enquiry. Keep this enquiry open without a second hold.";
      held.set(key, d.company);
    }
    if (!same(prev.reservation, r)) {
      if (!manager || p.acceptedBy) return "Only a manager can change an unallocated hold.";
      if (r && prev.reservation && unitKey(r) !== unitKey(prev.reservation))
        return "Release the existing hold before changing units.";
      if (
        r &&
        (![r.estate, r.block, r.unit].every((v) => typeof v === "string" && ref(v)) ||
          !(Date.parse(r.until) > now) ||
          !Number.isFinite(r.deposit) ||
          r.deposit < 0.01 ||
          typeof r.clearance !== "string")
      )
        return "Enter the development, block, unit, positive deposit and future expiry.";
    }
    for (const v of prev.paymentMilestones || [])
      if (
        v.status === "verified" &&
        !d.paymentMilestones?.some(
          (x: Row) =>
            x.id === v.id &&
            x.status === "verified" &&
            x.amount === v.amount &&
            x.bankRef === v.bankRef,
        )
      )
        return "Keep verified payments and their original credit references.";
    const requireReceipt =
      next.policy?.requireReceiptForVerification === true ||
      old.policy?.requireReceiptForVerification === true;
    for (const m of d.paymentMilestones || []) {
      const prior = prev.paymentMilestones?.find((x: Row) => x.id === m.id);
      if (same(prior, m)) continue;
      const error = paymentProblem(deals, d, m);
      if (error) return error;
      if (m.status === "verified" && prior?.status !== "verified") {
        if (
          !prior ||
          prior.status !== "claimed" ||
          !ref(m.bankRef) ||
          m.amount !== prior.amount ||
          m.amount <= 0
        )
          return "Match the existing payment claim to a unique bank credit first.";
        if (
          requireReceipt &&
          (typeof m.receiptData !== "string" ||
            !m.receiptData.trim() ||
            typeof m.receiptName !== "string" ||
            !m.receiptName.trim())
        )
          return "Attach a payment receipt before verifying this milestone.";
      }
      if (prior?.status === "verified" && m.bankRef !== prior.bankRef)
        return "Keep the original bank credit reference.";
    }
    if (!same(p.override, h.override)) {
      if (p.acceptedBy) return "An accepted handoff cannot be edited.";
      if (!manager) return "Only a manager or the owner can authorize a release override.";
      if (h.override) {
        const ov = h.override;
        if (
          typeof ov.reason !== "string" ||
          ov.reason.trim().length < 8 ||
          ov.reason.trim().length > 500
        )
          return "Provide a clear override reason (at least 8 characters).";
        if (ov.role !== role || (userId && ov.byId !== userId) || !ov.by?.trim() || !ov.at)
          return "Release override must record the authorizing manager identity.";
        const audited = (next.reviewHistory || []).some(
          (e: Row) =>
            e.kind === "release.override" &&
            e.dealId === d.id &&
            String(e.quote || "").trim() === ov.reason.trim(),
        );
        if (!audited) return "Release override requires an audit history record.";
      }
    }
    if (!same(p, h)) {
      if (p.acceptedBy) return "An accepted handoff cannot be edited.";
      if (h.acceptedBy) {
        const { acceptedBy, acceptedAt, ...other } = h;
        if (
          !userId ||
          userId !== p.leadId ||
          userId !== acceptedBy ||
          !acceptedAt ||
          !same(other, p)
        )
          return "Only the designated recipient can accept the saved handoff.";
        const issues = releaseChecks(old, prev, now).concat(releaseChecks(next, d, now));
        if (issues.length) return issues[0]!;
      } else if (!manager) return "Only a manager can prepare a handoff.";
    }
    if (p.acceptedBy && d.closedStatus !== prev.closedStatus)
      return "Resolve the accepted allocation before reopening.";
    if (!same(prev.taskOwners, d.taskOwners)) {
      if (!manager) return "Only managers can transfer tasks.";
      for (const [id, assignment] of Object.entries(d.taskOwners || {}) as [string, Row][]) {
        if (
          !assignment.owner ||
          !Object.keys(assignment).every((k) => ["owner", "ownerId"].includes(k)) ||
          !old.reviewHistory?.some(
            (e: Row) => e.kind === "task.add" && e.dealId === d.id && e.id === id,
          )
        )
          return "Review the task owner.";
      }
    }
    for (const [id, ack] of Object.entries(d.taskAcks || {})) {
      const t = (old.reviewHistory || []).find(
        (x: Row) => x.id === id && x.dealId === d.id && x.kind === "task.add",
      );
      if (
        ack !== prev.taskAcks?.[id] &&
        (!userId || (prev.taskOwners?.[id]?.ownerId || t?.ownerId) !== userId || ack !== userId)
      )
        return "Only the assigned member can acknowledge this task.";
    }
    for (const id of Object.keys(prev.taskAcks || {}))
      if (!d.taskAcks?.[id] && same(prev.taskOwners?.[id], d.taskOwners?.[id]))
        return "Keep task acknowledgements.";
  }
  return "";
}
