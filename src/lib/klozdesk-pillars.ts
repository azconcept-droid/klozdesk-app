// Shared pure domain engine for Klozdesk's 3 Core Governance Pillars:
// 1. Show Me the Proof (Quote Grounding & Multi-Currency)
// 2. Sales rep leaves, pipeline stays (1-click deal handover & handover brief)
// 3. Executive Risk Triage (6-Signal Deterministic Engine, Top-5 Cap & Snooze)

export type CurrencyCode = "NGN" | "USD" | "GBP" | "EUR";
export type GroundingStatus = "verified" | "unverified_quote" | "manual";
export type RiskSignalType =
  | "unapproved_high_value"
  | "handoff_gap"
  | "silent_stall"
  | "handover_sla"
  | "overdue_commitment"
  | "citation_blindspot";

export const SUPPORTED_CURRENCIES: readonly CurrencyCode[] = ["NGN", "USD", "GBP", "EUR"];

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
  EUR: "€",
};

export function normalizeCurrency(code?: string): CurrencyCode {
  const upper = String(code || "NGN").trim().toUpperCase();
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(upper) ? (upper as CurrencyCode) : "NGN";
}

export function formatMoney(amount: number, currency: CurrencyCode = "NGN"): string {
  const safe = Number.isFinite(amount) ? (amount === 0 ? 0 : amount) : 0;
  const sym = CURRENCY_SYMBOLS[normalizeCurrency(currency)];
  return `${sym}${safe.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function parseMoneyAmount(value: unknown): number {
  const cleaned = String(value ?? "")
    .replace(/NGN|USD|GBP|EUR|₦|\$|£|€|,/gi, "")
    .trim();
  if (!cleaned) return NaN;
  return Number(cleaned);
}

export function groupTotalsByCurrency<T extends { currency?: string }>(
  items: T[],
  getAmount: (item: T) => number,
): { totals: Partial<Record<CurrencyCode, number>>; formatted: string } {
  const totals: Partial<Record<CurrencyCode, number>> = {};
  for (const item of items) {
    const code = normalizeCurrency(item.currency);
    const val = getAmount(item);
    if (!Number.isFinite(val) || val <= 0) continue;
    totals[code] = (totals[code] || 0) + val;
  }
  const parts = SUPPORTED_CURRENCIES.filter((c) => (totals[c] || 0) > 0).map((c) =>
    formatMoney(totals[c] || 0, c),
  );
  return {
    totals,
    formatted: parts.length ? parts.join(" · ") : formatMoney(0, "NGN"),
  };
}

// ---------- Pillar 1: Server/Client Quote-Grounding Verification ----------

function normalizeForMatch(text: string): string {
  return String(text || "")
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\p{L}\p{N}\s₦$£€%.,:/-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function verifyQuoteGrounding(rawText: string, quote: string, isManual = false): GroundingStatus {
  if (isManual) return "manual";
  const src = normalizeForMatch(rawText);
  const q = normalizeForMatch(quote);
  if (!src || !q || q.length < 3) return "unverified_quote";
  if (src.includes(q)) return "verified";
  // Tolerate minor punctuation differences (e.g. ellipsis or trailing colon)
  const strippedSrc = src.replace(/[.,:/-]/g, " ").replace(/\s+/g, " ").trim();
  const strippedQ = q.replace(/[.,:/-]/g, " ").replace(/\s+/g, " ").trim();
  if (strippedQ.length >= 3 && strippedSrc.includes(strippedQ)) return "verified";
  return "unverified_quote";
}

// ---------- Pillar 2: Company-Owned Deal Continuity & 1-Click Handover ----------

export interface HandoverMeta {
  fromName: string;
  toName: string;
  at: string;
  reason: string;
  acknowledgedAt?: string;
}

export interface PillarDeal {
  id: string;
  company: string;
  stage: string;
  value?: number;
  currency?: string;
  owner?: string;
  sample?: boolean;
  handover?: HandoverMeta;
  paymentReported?: string;
  paymentReportedBy?: string;
  paymentReportedAt?: string;
  paymentVerified?: string;
  paymentVerifiedBy?: string;
  paymentVerifiedAt?: string;
  paymentMilestones?: Array<{
    id?: string;
    label?: string;
    amount?: number;
    status?: string;
    note?: string;
    claimedBy?: string;
    claimedAt?: string;
    verifiedBy?: string;
    verifiedAt?: string;
    receiptName?: string;
    receiptType?: string;
    receiptData?: string;
    receiptUploadedBy?: string;
    receiptUploadedAt?: string;
  }>;
  closedStatus?: string;
  [key: string]: unknown;
}

export interface MemberAttributionContext {
  teamLoaded?: boolean;
  members?: Array<{ email?: string; name?: string }>;
  currentUser?: { email?: string; name?: string } | null;
}

const isSalesRepRole = (role?: string) => role === "sales_rep" || role === "rep";

const SYSTEM_ATTRIBUTION_PLACEHOLDERS = new Set([
  "workspace owner",
  "unassigned",
  "a member",
  "a teammate",
  "owner",
  "manager",
  "sales_rep",
  "finance",
  "member",
  "sample sales rep",
  "demo sales rep",
  "demo manager",
  "demo owner",
]);

export function canReassignDeals(role?: string): boolean {
  return role === "owner" || role === "manager";
}

export function canCloseDeal(role?: string): boolean {
  return role === "owner" || role === "manager";
}

export function canVerifyPayment(role?: string): boolean {
  return role === "finance" || role === "owner";
}

export function canReportPayment(role?: string): boolean {
  return isSalesRepRole(role) || role === "manager" || role === "owner";
}

export function canManageMilestoneReceipt(role?: string, status?: string): boolean {
  if (status === "verified") return canVerifyPayment(role);
  return canReportPayment(role) || canVerifyPayment(role);
}

export function formatMemberAttribution(
  name: string | undefined,
  ctx?: MemberAttributionContext,
): string {
  const clean = String(name || "").trim();
  if (!clean) return "";
  if (clean.endsWith(" (Former member)")) return clean;
  if (!ctx || !ctx.teamLoaded) return clean;
  const low = clean.toLowerCase();
  if (SYSTEM_ATTRIBUTION_PLACEHOLDERS.has(low)) return clean;

  const active = new Set<string>();
  const addId = (raw?: string) => {
    const v = String(raw || "").trim().toLowerCase();
    if (!v) return;
    active.add(v);
    const at = v.indexOf("@");
    if (at > 0) {
      const local = v.slice(0, at);
      active.add(local);
      active.add(local.replace(/[._-]+/g, " "));
    }
  };
  if (ctx.currentUser) {
    addId(ctx.currentUser.email);
    addId(ctx.currentUser.name);
  }
  for (const m of ctx.members || []) {
    addId(m.email);
    addId(m.name);
  }
  if (active.has(low)) return clean;
  return `${clean} (Former member)`;
}

export interface PillarProposal {
  id: string;
  dealId: string;
  field: string;
  edited?: string;
  previous?: string;
  quote?: string;
  sourceText?: string;
  status: string;
  kind?: string;
  createdAt?: string;
  groundingStatus?: GroundingStatus;
  handoverFlag?: boolean;
  [key: string]: unknown;
}

export interface PillarHistory {
  id: string;
  dealId: string;
  field: string;
  decision: string;
  value?: string;
  proposedValue?: string;
  quote?: string;
  sourceText?: string;
  kind?: string;
  actor?: string;
  when?: string;
  [key: string]: unknown;
}

export interface RiskSnooze {
  dealId: string;
  signalType: RiskSignalType;
  until: string; // YYYY-MM-DD
  reason: string;
  actor: string;
  createdAt: string;
}

export interface SalesPlaybook {
  positioning?: string | undefined;
  pricingRules?: string | undefined;
  objections?: string | undefined;
  tone?: string | undefined;
}

export interface PillarWorkspaceState {
  workspaceDeals?: PillarDeal[] | undefined;
  captures?: Array<{ id: string; dealId: string; text: string; when?: string; createdAt?: string }> | undefined;
  proposals?: PillarProposal[] | undefined;
  reviewedFields?: Record<string, string> | undefined;
  reviewHistory?: PillarHistory[] | undefined;
  riskSnoozes?: RiskSnooze[] | undefined;
  playbook?: SalesPlaybook | undefined;
  policy?: { signoffAmount?: number } | undefined;
}

export function getApprovedDealAmount(state: PillarWorkspaceState, deal: PillarDeal): number {
  const raw = state.reviewedFields?.[`${deal.id}:amount`];
  const parsed = raw ? parseMoneyAmount(raw) : NaN;
  if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  return Number.isFinite(deal.value) ? Number(deal.value) : 0;
}

export function getMemberInventory(
  state: PillarWorkspaceState,
  ownerMatch: string | string[],
  options?: { todayIso?: string; ingestKeysCount?: number },
) {
  const targets = new Set(
    (Array.isArray(ownerMatch) ? ownerMatch : [ownerMatch])
      .map((s) => String(s || "").trim().toLowerCase())
      .filter(Boolean),
  );
  const deals =
    targets.size === 0
      ? []
      : (state.workspaceDeals || []).filter(
          (d) => !d.sample && targets.has(String(d.owner || "").trim().toLowerCase()),
        );
  const dealIds = new Set(deals.map((d) => d.id));
  const pendingProposals = (state.proposals || []).filter(
    (p) => p.status === "pending" && dealIds.has(p.dealId),
  );
  const rf = state.reviewedFields || {};
  const todayIso =
    options?.todayIso || new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  let overdueCount = 0;
  for (const d of deals) {
    const nextAction = rf[`${d.id}:next action`] || "";
    const actionDone = !!rf[`${d.id}:completed action`];
    const nextDue = rf[`${d.id}:next action due`] || "";
    if (nextAction && !actionDone && nextDue && nextDue < todayIso) {
      overdueCount += 1;
    }
  }
  const { totals, formatted } = groupTotalsByCurrency(deals, (d) => getApprovedDealAmount(state, d));
  return {
    deals,
    dealCount: deals.length,
    pendingProposalCount: pendingProposals.length,
    overdueCount,
    intakeKeyCount: options?.ingestKeysCount ?? 0,
    currencyTotals: totals,
    formattedExposure: formatted,
  };
}

export function planHandover(
  state: PillarWorkspaceState,
  params: {
    dealIds: string[];
    toOwner: string;
    actor: string;
    now: string;
    reason?: string;
    role?: string;
  },
) {
  if (params.role !== undefined && !canReassignDeals(params.role)) {
    return { error: "Only a manager or the workspace owner can reassign deals." };
  }
  const cleanTo = String(params.toOwner || "").trim();
  if (!cleanTo) return { error: "Select the incoming owner for this handover." };
  const idSet = new Set(params.dealIds.filter(Boolean));
  if (!idSet.size) return { error: "Select at least one deal to reassign." };

  const reason = String(params.reason || "Team handover").trim();
  const existingDeals = state.workspaceDeals || [];
  const newHistory: PillarHistory[] = [];
  const handedOverIds = new Set<string>();
  let handedOverCount = 0;

  const workspaceDeals = existingDeals.map((deal) => {
    if (!idSet.has(deal.id) || deal.sample) return deal;
    const fromName = String(deal.owner || "Unassigned").trim();
    if (fromName.toLowerCase() === cleanTo.toLowerCase()) return deal;
    handedOverCount += 1;
    handedOverIds.add(deal.id);
    newHistory.push({
      id: `handover-${deal.id}-${Date.now().toString(36)}-${handedOverCount}`,
      dealId: deal.id,
      field: "owner",
      decision: "accepted",
      kind: "handover",
      value: cleanTo,
      proposedValue: cleanTo,
      quote: `Reassigned from ${fromName} to ${cleanTo} (${reason})`,
      actor: params.actor,
      when: params.now,
    });
    return {
      ...deal,
      owner: cleanTo,
      handover: {
        fromName,
        toName: cleanTo,
        at: params.now,
        reason,
        acknowledgedAt: "",
      },
    };
  });

  if (!handedOverCount) {
    return { error: "No eligible deals changed owner." };
  }

  const proposals = (state.proposals || []).map((p) =>
    p.status === "pending" && handedOverIds.has(p.dealId) ? { ...p, handoverFlag: true } : p,
  );

  const reviewedFields = { ...(state.reviewedFields || {}) };
  let naoIndex = 0;
  for (const id of handedOverIds) {
    const prevNextOwner = reviewedFields[`${id}:next action owner`];
    if (prevNextOwner && prevNextOwner !== cleanTo && prevNextOwner === existingDeals.find(d=>d.id===id)?.owner) {
      naoIndex += 1;
      reviewedFields[`${id}:next action owner`] = cleanTo;
      newHistory.push({
        id: `handover-nao-${id}-${Date.now().toString(36)}-${naoIndex}`,
        dealId: id,
        field: "next action owner",
        decision: "accepted",
        kind: "handover",
        value: cleanTo,
        proposedValue: cleanTo,
        previous: prevNextOwner,
        quote: `Reassigned next action owner from ${prevNextOwner} to ${cleanTo} (${reason})`,
        actor: params.actor,
        when: params.now,
      });
    }
  }

  return {
    workspaceDeals,
    proposals,
    reviewedFields,
    reviewHistory: [...newHistory, ...(state.reviewHistory || [])],
    handedOverCount,
  };
}

export function acknowledgeHandover(state: PillarWorkspaceState, dealId: string, now: string) {
  const workspaceDeals = (state.workspaceDeals || []).map((deal) =>
    deal.id === dealId && deal.handover
      ? { ...deal, handover: { ...deal.handover, acknowledgedAt: now } }
      : deal,
  );
  return { workspaceDeals };
}

export function reportDealPayment(
  state: PillarWorkspaceState,
  params: {
    dealId: string;
    note: string;
    actor: string;
    role?: string;
    now: string;
  },
) {
  if (params.role !== undefined && !canReportPayment(params.role)) {
    return { error: "Only sales reps, managers, or the workspace owner can report customer payment claims." };
  }
  const cleanNote = String(params.note || "").trim();
  if (!cleanNote) return { error: "Add a payment claim or receipt reference before submitting." };
  if (cleanNote.length > 500) return { error: "Keep the payment note under 500 characters." };
  const deal = (state.workspaceDeals || []).find((d) => d.id === params.dealId);
  if (!deal || deal.sample) {
    return { error: "Payment claims can only be recorded on live deals." };
  }
  const workspaceDeals = (state.workspaceDeals || []).map((d) =>
    d.id === params.dealId
      ? {
          ...d,
          paymentReported: cleanNote,
          paymentReportedBy: params.actor,
          paymentReportedAt: params.now,
          paymentVerified: "",
          paymentVerifiedBy: "",
          paymentVerifiedAt: "",
        }
      : d,
  );
  const entry: PillarHistory = {
    id: `pay-claim-${params.dealId}-${Date.now().toString(36)}`,
    dealId: params.dealId,
    field: "payment claim",
    decision: "completed",
    kind: "payment_reported",
    value: cleanNote,
    proposedValue: cleanNote,
    quote: cleanNote,
    actor: params.actor,
    when: params.now,
  };
  return {
    workspaceDeals,
    reviewHistory: [entry, ...(state.reviewHistory || [])],
  };
}

export function verifyDealPayment(
  state: PillarWorkspaceState,
  params: {
    dealId: string;
    note?: string;
    actor: string;
    role?: string;
    now: string;
  },
) {
  if (!canVerifyPayment(params.role)) {
    return { error: "Only Finance or the workspace owner can verify customer payments." };
  }
  const deal = (state.workspaceDeals || []).find((d) => d.id === params.dealId);
  if (!deal || deal.sample) {
    return { error: "Payment verification can only be recorded on live deals." };
  }
  const cleanNote = String(params.note || "").trim();
  const verifiedText = cleanNote || String(deal.paymentReported || "").trim();
  if (!verifiedText) {
    return { error: "Enter receipt verification details or wait for a payment claim." };
  }
  if (verifiedText.length > 500) {
    return { error: "Keep the verification note under 500 characters." };
  }
  const workspaceDeals = (state.workspaceDeals || []).map((d) =>
    d.id === params.dealId
      ? {
          ...d,
          paymentVerified: verifiedText,
          paymentVerifiedBy: params.actor,
          paymentVerifiedAt: params.now,
        }
      : d,
  );
  const entry: PillarHistory = {
    id: `pay-verify-${params.dealId}-${Date.now().toString(36)}`,
    dealId: params.dealId,
    field: "payment verification",
    decision: "completed",
    kind: "payment_verification",
    value: verifiedText,
    proposedValue: verifiedText,
    quote: verifiedText,
    actor: params.actor,
    when: params.now,
  };
  return {
    workspaceDeals,
    reviewHistory: [entry, ...(state.reviewHistory || [])],
  };
}

export function buildHandoverBrief(state: PillarWorkspaceState, deal: PillarDeal) {
  const rf = state.reviewedFields || {};
  const approvedFacts: Array<{ label: string; value: string }> = [
    { label: "Stage", value: rf[`${deal.id}:stage`] || deal.stage || "Discovery" },
    {
      label: "Approved value",
      value: formatMoney(getApprovedDealAmount(state, deal), normalizeCurrency(deal.currency)),
    },
  ];
  const reqVal = rf[`${deal.id}:requirement`];
  if (reqVal) {
    approvedFacts.push({ label: "Requirement", value: reqVal });
  }
  const decisionVal = rf[`${deal.id}:decision date`];
  if (decisionVal) {
    approvedFacts.push({ label: "Decision date", value: decisionVal });
  }

  const recentQuotes = (state.reviewHistory || [])
    .filter((e) => e.dealId === deal.id && e.decision === "accepted" && e.quote && e.kind !== "handover")
    .slice(0, 3)
    .map((e) => ({ field: e.field, quote: String(e.quote), when: e.when || "" }));

  const openProposals = (state.proposals || []).filter(
    (p) => p.dealId === deal.id && p.status === "pending",
  );

  return {
    dealId: deal.id,
    company: deal.company,
    handover: deal.handover || null,
    approvedFacts,
    recentQuotes,
    openProposalCount: openProposals.length,
    nextAction: rf[`${deal.id}:next action`] || "Confirm handover intro with buyer",
    nextActionDue: rf[`${deal.id}:next action due`] || "",
  };
}

// ---------- Pillar 3: Deterministic 6-Signal Executive Risk Engine ----------

export interface RiskItem {
  dealId: string;
  company: string;
  owner: string;
  stage: string;
  currency: CurrencyCode;
  approvedAmount: number;
  formattedAmount: string;
  signalType: RiskSignalType;
  severity: number;
  priorityScore: number;
  headline: string;
  detail: string;
  ctaLabel: string;
  ctaTarget: "queue" | "deal";
}

export function isRiskSnoozed(
  snoozes: RiskSnooze[] | undefined,
  dealId: string,
  signalType: RiskSignalType,
  todayIso: string,
): boolean {
  return (snoozes || []).some(
    (s) => s.dealId === dealId && s.signalType === signalType && s.until >= todayIso,
  );
}

export function createRiskSnooze(
  existing: RiskSnooze[] | undefined,
  params: {
    dealId: string;
    signalType: RiskSignalType;
    until: string;
    reason: string;
    actor: string;
    role: string;
    todayIso: string;
    nowIso: string;
  },
): { riskSnoozes?: RiskSnooze[]; error?: string } {
  const reason = String(params.reason || "").trim();
  if (!reason) return { error: "Add a short reason before snoozing this risk." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.until) || params.until < params.todayIso) {
    return { error: "Choose a valid future date in YYYY-MM-DD format." };
  }
  const diffDays = Math.floor(
    (Date.parse(params.until + "T00:00:00Z") - Date.parse(params.todayIso + "T00:00:00Z")) / 86400000,
  );
  if (isSalesRepRole(params.role) && diffDays > 14) {
    return { error: "Sales reps can snooze a risk for up to 14 days." };
  }
  const filtered = (existing || []).filter(
    (s) => !(s.dealId === params.dealId && s.signalType === params.signalType),
  );
  return {
    riskSnoozes: [
      ...filtered,
      {
        dealId: params.dealId,
        signalType: params.signalType,
        until: params.until,
        reason,
        actor: params.actor,
        createdAt: params.nowIso,
      },
    ],
  };
}

export function computeExecutiveRiskTriage(
  state: PillarWorkspaceState,
  options: {
    todayIso: string;
    nowIso?: string;
    maxPriorities?: number;
    signoffAmount?: number;
    fxRates?: Partial<Record<CurrencyCode, number>>;
  },
) {
  const todayIso = options.todayIso;
  const nowMs = Date.parse(options.nowIso || `${todayIso}T12:00:00Z`);
  const maxPriorities = options.maxPriorities ?? 5;
  const threshold = options.signoffAmount ?? state.policy?.signoffAmount ?? 50_000_000;
  const rf = state.reviewedFields || {};
  const proposals = state.proposals || [];
  const history = state.reviewHistory || [];
  const captures = state.captures || [];
  const snoozes = state.riskSnoozes || [];

  const liveDeals = (state.workspaceDeals || []).filter((d) => !d.sample && !d.closedStatus);
  const flagged: RiskItem[] = [];
  let snoozedCount = 0;

  const pushSignal = (
    deal: PillarDeal,
    signalType: RiskSignalType,
    severity: number,
    headline: string,
    detail: string,
    ctaLabel: string,
    ctaTarget: "queue" | "deal",
  ) => {
    if (isRiskSnoozed(snoozes, deal.id, signalType, todayIso)) {
      snoozedCount += 1;
      return;
    }
    const currency = normalizeCurrency(deal.currency);
    const approvedAmount = getApprovedDealAmount(state, deal);
    const weight = Math.log10(Math.max(approvedAmount, 10));
    const priorityScore = Math.round(severity * weight * 10) / 10;
    flagged.push({
      dealId: deal.id,
      company: deal.company,
      owner: String(deal.owner || "Unassigned"),
      stage: rf[`${deal.id}:stage`] || deal.stage || "Discovery",
      currency,
      approvedAmount,
      formattedAmount: formatMoney(approvedAmount, currency),
      signalType,
      severity,
      priorityScore,
      headline,
      detail,
      ctaLabel,
      ctaTarget,
    });
  };

  const fxRates: Record<CurrencyCode, number> = { NGN: 1, USD: (options?.fxRates?.USD ?? 1600), GBP: (options?.fxRates?.GBP ?? 2050), EUR: (options?.fxRates?.EUR ?? 1750) };
  for (const deal of liveDeals) {
    const stage = rf[`${deal.id}:stage`] || deal.stage || "Discovery";
    const dealPending = proposals.filter((p) => p.dealId === deal.id && p.status === "pending");

    // 1. Unapproved High-Value Change (Critical 100)
    const highValueProp = dealPending.find((p) => {
      if (p.kind === "dispute") return true;
      if (p.field === "stage" && String(p.edited || "").trim() === "Committed") return true;
      if (p.field === "amount") {
        const val = parseMoneyAmount(p.edited);
        const rate = fxRates[normalizeCurrency(deal.currency)] ?? 1;
        return Number.isFinite(val) && val * rate >= threshold;
      }
      return /discount/i.test(p.field);
    });
    if (highValueProp) {
      const propVal = highValueProp.field === "amount" && Number.isFinite(parseMoneyAmount(highValueProp.edited))
        ? formatMoney(parseMoneyAmount(highValueProp.edited), normalizeCurrency(deal.currency))
        : (highValueProp.edited || "proposed");
      pushSignal(
        deal,
        "unapproved_high_value",
        100,
        `${deal.company} needs manager sign-off`,
        `${highValueProp.field}: ${propVal} awaiting approval`,
        "Review & sign off",
        "queue",
      );
    }

    // 2. Delivery / Finance Handoff Gap (Critical 90)
    const unverifiedMilestones = Array.isArray(deal.paymentMilestones)
      ? deal.paymentMilestones.filter((m) => m && m.status !== "verified" && m.status !== "scheduled")
      : [];
    if (unverifiedMilestones.length > 0) {
      const totalUnverified = unverifiedMilestones.reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
      const firstLabel = String(unverifiedMilestones[0]?.label || "Payment milestone").trim();
      const hasAttachedReceipt = unverifiedMilestones.some(
        (m) => typeof m.receiptData === "string" && m.receiptData.length > 0,
      );
      const receiptHint = hasAttachedReceipt ? " · receipt attached" : "";
      const summary =
        unverifiedMilestones.length === 1
          ? `${firstLabel} (${formatMoney(totalUnverified, normalizeCurrency(deal.currency))}) — awaiting Finance verification${receiptHint}`
          : `${unverifiedMilestones.length} milestones (${formatMoney(totalUnverified, normalizeCurrency(deal.currency))}) — awaiting Finance verification${receiptHint}`;
      pushSignal(
        deal,
        "handoff_gap",
        90,
        `${deal.company} payment milestone unverified`,
        summary,
        "Verify payment",
        "deal",
      );
    } else if (deal.paymentReported && !deal.paymentVerified) {
      pushSignal(
        deal,
        "handoff_gap",
        90,
        `${deal.company} payment claim unverified`,
        `Sales rep reported "${deal.paymentReported}" — awaiting Finance verification`,
        "Verify payment",
        "deal",
      );
    }

    // 3. Silent Stall (High 80 — >7d in Proposal/Committed, >10d otherwise)
    const stamps = [
      ...history.filter((e) => e.dealId === deal.id).map((e) => Date.parse(e.when || "")),
      ...captures.filter((c) => c.dealId === deal.id).map((c) => Date.parse(c.when || c.createdAt || "")),
    ].filter(Number.isFinite);
    if (stamps.length) {
      const latestIso = new Date(Math.max(...stamps)).toISOString().slice(0, 10);
      const idle = Math.max(
        0,
        Math.floor((Date.parse(todayIso + "T00:00:00Z") - Date.parse(latestIso + "T00:00:00Z")) / 86400000),
      );
      const limit = stage === "Proposal" || stage === "Committed" ? 7 : 10;
      if (idle > limit) {
        pushSignal(
          deal,
          "silent_stall",
          80,
          `${deal.company} silent for ${idle} days`,
          `No verified activity in ${stage} stage for ${idle} days (limit ${limit}d)`,
          "Open deal",
          "deal",
        );
      }
    }

    // 4. Handover SLA Breach (High 75 — unacknowledged > 48h)
    if (deal.handover && !deal.handover.acknowledgedAt) {
      const handedAt = Date.parse(deal.handover.at || "");
      const hours = Number.isFinite(handedAt) ? (nowMs - handedAt) / 36e5 : 0;
      if (hours >= 48) {
        pushSignal(
          deal,
          "handover_sla",
          75,
          `${deal.company} handover not acknowledged`,
          `Reassigned from ${deal.handover.fromName} to ${deal.handover.toName} over 48h ago`,
          "Open handover brief",
          "deal",
        );
      }
    }

    // 5. Overdue or Missing Commitment (High 70)
    const nextAction = rf[`${deal.id}:next action`] || "";
    const actionDone = !!rf[`${deal.id}:completed action`];
    const nextDue = rf[`${deal.id}:next action due`] || "";
    if (nextAction && !actionDone && nextDue && nextDue < todayIso) {
      pushSignal(
        deal,
        "overdue_commitment",
        70,
        `${deal.company} follow-up overdue`,
        `"${nextAction}" was due ${nextDue}`,
        "Open deal",
        "deal",
      );
    } else if (!nextAction && stage !== "Committed") {
      pushSignal(
        deal,
        "overdue_commitment",
        65,
        `${deal.company} missing next action`,
        `Active ${stage} deal has no committed next step`,
        "Set next step",
        "deal",
      );
    }

    // 6. Citation Blind Spot (Medium 50 — Proposal/Committed with 0 cited approvals)
    if (stage === "Proposal" || stage === "Committed") {
      const hasCited = history.some(
        (e) => e.dealId === deal.id && e.decision === "accepted" && e.kind !== "dispute" && e.quote && e.sourceText,
      );
      if (!hasCited) {
        pushSignal(
          deal,
          "citation_blindspot",
          50,
          `${deal.company} has 0% citation coverage`,
          `${stage} deal has no source-backed approvals yet`,
          "Capture proof",
          "deal",
        );
      }
    }
  }

  flagged.sort((a, b) => b.priorityScore - a.priorityScore || b.severity - a.severity);

  // Deduplicate top priorities to max 1 primary card per deal so executives see 3-5 distinct deals
  const seenDeals = new Set<string>();
  const topPriorities: RiskItem[] = [];
  for (const item of flagged) {
    if (seenDeals.has(item.dealId)) continue;
    seenDeals.add(item.dealId);
    topPriorities.push(item);
    if (topPriorities.length >= maxPriorities) break;
  }

  const flaggedDealIds = new Set(flagged.map((f) => f.dealId));
  const exposedDeals = liveDeals.filter((d) => flaggedDealIds.has(d.id));
  const currencyExposure = groupTotalsByCurrency(exposedDeals, (d) => getApprovedDealAmount(state, d));

  return {
    topPriorities,
    allFlagged: flagged,
    totalFlaggedCount: flagged.length,
    snoozedCount,
    currencyExposure,
  };
}

const ROLE_SIGNAL_TIER: Record<string, Record<RiskSignalType, number>> = {
  finance: {
    handoff_gap: 100,
    unapproved_high_value: 50,
    citation_blindspot: 40,
    silent_stall: 30,
    handover_sla: 20,
    overdue_commitment: 10,
  },
  manager: {
    unapproved_high_value: 100,
    handover_sla: 90,
    silent_stall: 80,
    overdue_commitment: 70,
    handoff_gap: 60,
    citation_blindspot: 50,
  },
  sales_rep: {
    handover_sla: 100,
    overdue_commitment: 90,
    silent_stall: 80,
    citation_blindspot: 70,
    handoff_gap: 50,
    unapproved_high_value: 10,
  },
};
// Legacy saved state used `rep`; keep it readable without emitting it.
ROLE_SIGNAL_TIER.rep = ROLE_SIGNAL_TIER.sales_rep;

export function prioritizeTriageForRole<
  T extends {
    topPriorities: RiskItem[];
    allFlagged: RiskItem[];
    totalFlaggedCount: number;
    snoozedCount: number;
    currencyExposure: { totals: Partial<Record<CurrencyCode, number>>; formatted: string };
  },
>(
  triage: T,
  role?: string,
  optionsOrMax?: number | { maxPriorities?: number; ownerMatches?: string[] },
): T {
  if (!triage || !Array.isArray(triage.allFlagged)) return triage;
  const maxPriorities =
    typeof optionsOrMax === "number" ? optionsOrMax : (optionsOrMax?.maxPriorities ?? 5);
  const ownerMatches =
    typeof optionsOrMax === "object" && optionsOrMax !== null ? optionsOrMax.ownerMatches || [] : [];
  const ownSet = new Set(
    ownerMatches.map((s) => String(s || "").trim().toLowerCase()).filter(Boolean),
  );
  const tiers = role && ROLE_SIGNAL_TIER[role] ? ROLE_SIGNAL_TIER[role] : null;
  const sorted = [...triage.allFlagged].sort((a, b) => {
    if (!tiers) {
      return b.priorityScore - a.priorityScore || b.severity - a.severity;
    }
    if (isSalesRepRole(role) && ownSet.size > 0) {
      const aOwn = ownSet.has(String(a.owner || "").trim().toLowerCase()) ? 1 : 0;
      const bOwn = ownSet.has(String(b.owner || "").trim().toLowerCase()) ? 1 : 0;
      if (bOwn !== aOwn) return bOwn - aOwn;
    }
    const tierDiff = (tiers[b.signalType] || 0) - (tiers[a.signalType] || 0);
    if (tierDiff !== 0) return tierDiff;
    return b.priorityScore - a.priorityScore || b.severity - a.severity;
  });

  const seenDeals = new Set<string>();
  const topPriorities: RiskItem[] = [];
  for (const item of sorted) {
    if (seenDeals.has(item.dealId)) continue;
    seenDeals.add(item.dealId);
    topPriorities.push(item);
    if (topPriorities.length >= maxPriorities) break;
  }

  return {
    ...triage,
    topPriorities,
    allFlagged: sorted,
  };
}

// ---------- Pre-Call Battle Card & Sales Playbook Context ----------

export interface CallBattleCard {
  dealId: string;
  company: string;
  stage: string;
  approvedValue: string;
  owner: string;
  confirmedFacts: Array<{ label: string; value: string }>;
  recentQuotes: Array<{ field: string; quote: string; when: string }>;
  gapsToClarify: string[];
  pendingCount: number;
  targetNextStep: string;
  playbookNotes: Array<{ label: string; text: string }>;
  hasPlaybook: boolean;
}

export function normalizePlaybook(raw?: SalesPlaybook | null): Required<SalesPlaybook> {
  return {
    positioning: String(raw?.positioning || "").trim().slice(0, 1500),
    pricingRules: String(raw?.pricingRules || "").trim().slice(0, 1500),
    objections: String(raw?.objections || "").trim().slice(0, 2500),
    tone: String(raw?.tone || "").trim().slice(0, 600),
  };
}

export function buildCallBattleCard(
  state: PillarWorkspaceState,
  deal: PillarDeal,
  todayIso?: string,
): CallBattleCard {
  const rf = state.reviewedFields || {};
  const stage = rf[`${deal.id}:stage`] || deal.stage || "Discovery";
  const currency = normalizeCurrency(deal.currency);
  const approvedValue = formatMoney(getApprovedDealAmount(state, deal), currency);
  const owner = String(deal.owner || "Unassigned");

  const confirmedFacts: Array<{ label: string; value: string }> = [
    { label: "Stage", value: stage },
    { label: "Approved value", value: approvedValue },
    { label: "Owner", value: owner },
  ];
  const reqVal = rf[`${deal.id}:requirement`];
  if (reqVal) confirmedFacts.push({ label: "Scope / Requirement", value: reqVal });
  const decVal = rf[`${deal.id}:decision date`];
  if (decVal) confirmedFacts.push({ label: "Decision date", value: decVal });

  const recentQuotes = (state.reviewHistory || [])
    .filter((e) => e.dealId === deal.id && e.decision === "accepted" && e.quote && e.kind !== "handover")
    .slice(0, 3)
    .map((e) => ({ field: e.field, quote: String(e.quote), when: e.when || "" }));

  const pending = (state.proposals || []).filter((p) => p.dealId === deal.id && p.status === "pending");
  const gapsToClarify: string[] = [];
  if (!reqVal) gapsToClarify.push("Confirm exact project scope or technical requirements.");
  if (!decVal) gapsToClarify.push("Lock a concrete buyer decision date.");
  const nextAction = rf[`${deal.id}:next action`] || "";
  const nextDue = rf[`${deal.id}:next action due`] || "";
  if (!nextAction) {
    gapsToClarify.push("Agree on a specific next commitment before hanging up.");
  } else if (todayIso && nextDue && nextDue < todayIso && !rf[`${deal.id}:completed action`]) {
    gapsToClarify.push(`Overdue commitment: "${nextAction}" was due ${nextDue}.`);
  }
  if (pending.length) {
    gapsToClarify.push(
      `${pending.length} unapproved ${pending.length === 1 ? "change" : "changes"} in Review (${pending.map((p) => p.field).join(", ")}) — do not promise unapproved terms.`,
    );
  }
  const unverifiedMilestones = (deal.paymentMilestones || []).filter(
    (m) => m.status !== "verified" && m.status !== "scheduled",
  );
  if (unverifiedMilestones.length > 0) {
    gapsToClarify.push(
      `${unverifiedMilestones.length} payment ${unverifiedMilestones.length === 1 ? "milestone" : "milestones"} awaiting Finance verification.`,
    );
  } else if (deal.paymentReported && !deal.paymentVerified) {
    gapsToClarify.push("Payment receipt reported but not yet verified by Finance.");
  }
  if (!recentQuotes.length) {
    gapsToClarify.push("No source-cited approvals on this deal yet — capture a debrief right after this call.");
  }

  const pb = normalizePlaybook(state.playbook);
  const playbookNotes: Array<{ label: string; text: string }> = [];
  if (pb.pricingRules) playbookNotes.push({ label: "Pricing & terms guardrails", text: pb.pricingRules });
  if (pb.objections) playbookNotes.push({ label: "Objection playbook", text: pb.objections });
  if (pb.positioning) playbookNotes.push({ label: "Positioning", text: pb.positioning });
  if (pb.tone) playbookNotes.push({ label: "Brand tone", text: pb.tone });

  return {
    dealId: deal.id,
    company: deal.company,
    stage,
    approvedValue,
    owner,
    confirmedFacts,
    recentQuotes,
    gapsToClarify,
    pendingCount: pending.length,
    targetNextStep: nextAction || "Lock next step, owner, and decision date",
    playbookNotes,
    hasPlaybook: playbookNotes.length > 0,
  };
}

export function formatBattleCardText(card: CallBattleCard): string {
  const lines = [
    `PRE-CALL BRIEF · ${card.company}`,
    `Stage: ${card.stage} | Approved value: ${card.approvedValue} | Owner: ${card.owner}`,
    "",
    "CONFIRMED FACTS:",
    ...card.confirmedFacts.map((f) => `- ${f.label}: ${f.value}`),
    "",
    "GAPS & RISKS TO CLARIFY:",
    ...(card.gapsToClarify.length ? card.gapsToClarify.map((g) => `- ${g}`) : ["- None — all core facts verified."]),
  ];
  if (card.recentQuotes.length) {
    lines.push("", "LATEST VERIFIED QUOTES:", ...card.recentQuotes.map((q) => `- [${q.field}] "${q.quote}"`));
  }
  if (card.playbookNotes.length) {
    lines.push("", "PLAYBOOK GUARDRAILS:", ...card.playbookNotes.map((n) => `- ${n.label}: ${n.text}`));
  }
  lines.push("", `TARGET NEXT COMMITMENT: ${card.targetNextStep}`);
  return lines.join("\n");
}

// ---------- Blueprint Typed Outbound & Recovery States ----------

export type OutboundBlueprintState =
  | "MISSING_APPROVAL"
  | "PREVIEW"
  | "READY_FOR_APPROVAL"
  | "HANDED_OFF"
  | "QUEUED"
  | "SUBMITTING"
  | "PROVIDER_ACCEPTED"
  | "SENT_CONFIRMED"
  | "SEND_UNKNOWN"
  | "FAILED_DEFINITE";

export function deriveOutboundBlueprintState(input: {
  status?: string;
  empty?: boolean;
  recipientOk?: boolean;
  sendState?: string;
}): {
  state: OutboundBlueprintState;
  label: string;
  tone: "ok" | "warn" | "danger" | "muted";
  blocksRetry: boolean;
} {
  const override = String(input.sendState || "").trim().toUpperCase();
  const raw = override || String(input.status || "").trim().toLowerCase();

  if (raw === "SEND_UNKNOWN" || raw === "send_unknown") {
    return {
      state: "SEND_UNKNOWN",
      label: "SEND_UNKNOWN · Reconcile before retrying",
      tone: "danger",
      blocksRetry: true,
    };
  }
  if (raw === "FAILED_DEFINITE" || raw === "failed_definite" || raw === "failed") {
    return {
      state: "FAILED_DEFINITE",
      label: "FAILED_DEFINITE · Provider rejected send",
      tone: "danger",
      blocksRetry: false,
    };
  }
  if (raw === "SENT_CONFIRMED" || raw === "sent_confirmed") {
    return {
      state: "SENT_CONFIRMED",
      label: "SENT_CONFIRMED",
      tone: "ok",
      blocksRetry: false,
    };
  }
  if (raw === "PROVIDER_ACCEPTED" || raw === "provider_accepted") {
    return {
      state: "PROVIDER_ACCEPTED",
      label: "PROVIDER_ACCEPTED · Delivery pending confirmation",
      tone: "ok",
      blocksRetry: false,
    };
  }
  if (raw === "SUBMITTING" || raw === "submitting") {
    return {
      state: "SUBMITTING",
      label: "SUBMITTING · Sending to provider",
      tone: "warn",
      blocksRetry: true,
    };
  }
  if (raw === "QUEUED" || raw === "queued") {
    return {
      state: "QUEUED",
      label: "QUEUED · Waiting for provider",
      tone: "warn",
      blocksRetry: false,
    };
  }
  if (raw === "HANDED_OFF" || raw === "copied") {
    return {
      state: "HANDED_OFF",
      label: "HANDED_OFF · Copied (not confirmed sent)",
      tone: "muted",
      blocksRetry: false,
    };
  }
  if (input.empty) {
    return {
      state: "MISSING_APPROVAL",
      label: "MISSING_APPROVAL · Approve facts in Review first",
      tone: "warn",
      blocksRetry: true,
    };
  }
  if (input.recipientOk) {
    return {
      state: "READY_FOR_APPROVAL",
      label: "READY_FOR_APPROVAL",
      tone: "ok",
      blocksRetry: false,
    };
  }
  return {
    state: "PREVIEW",
    label: "PREVIEW",
    tone: "muted",
    blocksRetry: false,
  };
}


