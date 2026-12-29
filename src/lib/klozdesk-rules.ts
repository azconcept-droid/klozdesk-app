// Shared approval rules: bundled into the Klozdesk page (as the global `KlozRules`) and enforced again by /api/workspace.
// Keep this file dependency-free so both sides run the exact same logic.
// api/src/modules/workspaces/domain-rules.ts is kept byte-identical to this file.
import { releaseProblem, isReleasePolicy, type ReleasePolicy } from "./klozdesk-release";
export * from "./klozdesk-release";
export type Role = "owner" | "manager" | "finance" | "sales_rep" | "field_rep" | "tech_lead";
export type FieldDef = { key: string; label?: string; type: string; archived?: boolean };
export type Policy = {
  signoffAmount: number;
  fxRates?: { USD?: number; GBP?: number; EUR?: number };
  releasePolicy?: ReleasePolicy;
  requireReceiptForVerification?: boolean;
};
export type Decision = {
  field: string;
  decision: string;
  value?: string;
  kind?: string;
  currency?: string;
};

export const DEFAULT_SIGNOFF = 50_000_000;
export const DEFAULT_FX_TO_NGN: Record<string, number> = {
  NGN: 1,
  USD: 1600,
  GBP: 2050,
  EUR: 1750,
};
export const ROLES: Role[] = ["owner", "manager", "finance", "sales_rep", "field_rep", "tech_lead"];
const LEGACY_DEFS: FieldDef[] = [
  "solar capacity",
  "battery capacity",
  "roof assessment",
  "quote revision",
].map((key) => ({ key, type: "text" }));
const TECHNICAL_KEYS = new Set([
  "solar capacity",
  "battery capacity",
  "roof assessment",
  "quote revision",
]);

/** Platform ADMIN is intentionally not a workspace role and never normalizes to one. */
export function normalizeRole(role: unknown): Role | undefined {
  if (typeof role !== "string") return undefined;
  const key = role.toLowerCase();
  if (key === "rep") return "sales_rep";
  return (ROLES as string[]).includes(key) ? (key as Role) : undefined;
}

export const isRole = (role: unknown): role is Role =>
  typeof role === "string" && (ROLES as string[]).includes(role);
const MONEY_STRIP_RE = /NGN|USD|GBP|EUR|₦|\$|£|€|,/gi;
const MONEY_TOKEN_RE = /NGN|USD|GBP|EUR|₦|\$|£|€/gi;
const VALID_MONEY_RE =
  /^(?:(?:NGN|USD|GBP|EUR|₦|\$|£|€)\s*)?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/i;
export const toAmount = (value: unknown) => {
  const cleaned = String(value ?? "")
    .replace(MONEY_STRIP_RE, "")
    .trim();
  return cleaned ? Number(cleaned) : NaN;
};

export function detectCurrency(value: unknown, fallback?: string): string {
  const raw = String(value ?? "");
  const token = raw.match(MONEY_TOKEN_RE)?.[0]?.toUpperCase();
  if (token === "$" || token === "USD") return "USD";
  if (token === "£" || token === "GBP") return "GBP";
  if (token === "€" || token === "EUR") return "EUR";
  if (token === "₦" || token === "NGN") return "NGN";
  const fb = String(fallback ?? "NGN")
    .trim()
    .toUpperCase();
  return fb in DEFAULT_FX_TO_NGN ? fb : "NGN";
}

export function toNgnEquivalent(
  value: unknown,
  fallbackCurrency?: string,
  fxRates?: { USD?: number; GBP?: number; EUR?: number },
): number {
  const amount = toAmount(value);
  if (!Number.isFinite(amount)) return NaN;
  const code = detectCurrency(value, fallbackCurrency);
  const custom =
    fxRates && code !== "NGN" ? (fxRates as Record<string, number | undefined>)[code] : undefined;
  const rate =
    typeof custom === "number" && Number.isFinite(custom) && custom > 0
      ? custom
      : (DEFAULT_FX_TO_NGN[code] ?? 1);
  return amount * rate;
}

export function policyOf(data: { policy?: unknown } | null | undefined): Policy {
  const pol =
    data && typeof data.policy === "object" && data.policy !== null
      ? (data.policy as Record<string, unknown>)
      : undefined;
  const raw = pol?.["signoffAmount"];
  const rawFx =
    pol && typeof pol["fxRates"] === "object" && pol["fxRates"] !== null
      ? (pol["fxRates"] as Record<string, unknown>)
      : undefined;
  const fx: { USD?: number; GBP?: number; EUR?: number } = {};
  for (const code of ["USD", "GBP", "EUR"] as const) {
    const v = rawFx?.[code];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) fx[code] = v;
  }
  const releasePolicy = isReleasePolicy(pol?.["releasePolicy"]) ? pol["releasePolicy"] : undefined;
  const requireReceiptForVerification = pol?.["requireReceiptForVerification"] === true;
  return {
    signoffAmount:
      typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_SIGNOFF,
    ...(Object.keys(fx).length ? { fxRates: fx } : {}),
    ...(releasePolicy ? { releasePolicy } : {}),
    ...(requireReceiptForVerification ? { requireReceiptForVerification: true } : {}),
  };
}

export function isMoneyField(field: string, fieldDefs: FieldDef[] | undefined) {
  if (field === "amount") return true;
  return (fieldDefs ?? LEGACY_DEFS).some((d) => d.key === field && d.type === "currency");
}

export function isTechnicalField(field: string, fieldDefs: FieldDef[] | undefined) {
  if (isMoneyField(field, fieldDefs)) return false;
  return (
    (fieldDefs ?? LEGACY_DEFS).some((d) => d.key === field && d.type === "technical") ||
    TECHNICAL_KEYS.has(field)
  );
}

// Explicit role capability matrix. ADMIN is platform-level only and has no workspace rights.
export const CAPABILITIES: Record<
  Role,
  {
    approveRoutine: boolean;
    approveMoneyBelowSignoff: boolean;
    approveTechnical: boolean;
    approvalSignoff: boolean;
    verifyPayments: boolean;
    closeDeals: boolean;
    reassignDeals: boolean;
    manageFieldDefs: boolean;
    setGuardrails: boolean;
    exportErp: boolean;
    configureErpWebhook: boolean;
  }
> = {
  owner: {
    approveRoutine: true,
    approveMoneyBelowSignoff: true,
    approveTechnical: true,
    approvalSignoff: true,
    verifyPayments: true,
    closeDeals: true,
    reassignDeals: true,
    manageFieldDefs: true,
    setGuardrails: true,
    exportErp: true,
    configureErpWebhook: true,
  },
  manager: {
    approveRoutine: true,
    approveMoneyBelowSignoff: true,
    approveTechnical: true,
    approvalSignoff: true,
    verifyPayments: false,
    closeDeals: true,
    reassignDeals: true,
    manageFieldDefs: true,
    setGuardrails: false,
    exportErp: true,
    configureErpWebhook: true,
  },
  finance: {
    approveRoutine: false,
    approveMoneyBelowSignoff: true,
    approveTechnical: false,
    approvalSignoff: false,
    verifyPayments: true,
    closeDeals: false,
    reassignDeals: false,
    manageFieldDefs: false,
    setGuardrails: false,
    exportErp: true,
    configureErpWebhook: true,
  },
  sales_rep: {
    approveRoutine: true,
    approveMoneyBelowSignoff: true,
    approveTechnical: true,
    approvalSignoff: false,
    verifyPayments: false,
    closeDeals: false,
    reassignDeals: false,
    manageFieldDefs: false,
    setGuardrails: false,
    exportErp: false,
    configureErpWebhook: false,
  },
  field_rep: {
    approveRoutine: true,
    approveMoneyBelowSignoff: false,
    approveTechnical: false,
    approvalSignoff: false,
    verifyPayments: false,
    closeDeals: false,
    reassignDeals: false,
    manageFieldDefs: false,
    setGuardrails: false,
    exportErp: false,
    configureErpWebhook: false,
  },
  tech_lead: {
    approveRoutine: true,
    approveMoneyBelowSignoff: false,
    approveTechnical: true,
    approvalSignoff: false,
    verifyPayments: false,
    closeDeals: false,
    reassignDeals: false,
    manageFieldDefs: false,
    setGuardrails: false,
    exportErp: false,
    configureErpWebhook: false,
  },
};

const rolesWith = (capability: keyof RoleCapabilities): Role[] =>
  ROLES.filter((role) => CAPABILITIES[role][capability]);
type RoleCapabilities = (typeof CAPABILITIES)[Role];

/** Who may approve this value. Rejecting, leaving unresolved and completing an action stay open to every member. */
export function approvers(
  d: Decision,
  ctx: { policy: Policy; fieldDefs?: FieldDef[] | undefined },
): { roles: Role[]; reason: string } {
  if (d.kind === "dispute")
    return {
      roles: rolesWith("approvalSignoff"),
      reason: "Undoing an approved value needs a manager or the owner.",
    };
  if (isMoneyField(d.field, ctx.fieldDefs)) {
    const ngnValue = toNgnEquivalent(d.value, d.currency, ctx.policy.fxRates);
    if (Number.isFinite(ngnValue) && ngnValue >= ctx.policy.signoffAmount) {
      const code = detectCurrency(d.value, d.currency);
      const custom =
        ctx.policy.fxRates && code !== "NGN"
          ? (ctx.policy.fxRates as Record<string, number | undefined>)[code]
          : undefined;
      const rate =
        typeof custom === "number" && Number.isFinite(custom) && custom > 0
          ? custom
          : (DEFAULT_FX_TO_NGN[code] ?? 1);
      const symMap: Record<string, string> = { NGN: "₦", USD: "$", GBP: "£", EUR: "€" };
      const foreignLimit = code !== "NGN" ? Math.round(ctx.policy.signoffAmount / rate) : null;
      const fxHint =
        foreignLimit !== null
          ? ` (approx. ${symMap[code] ?? code + " "}${foreignLimit.toLocaleString("en-US")} at ₦${rate.toLocaleString("en-NG")}/${code})`
          : "";
      return {
        roles: rolesWith("approvalSignoff"),
        reason: `Amounts of NGN ${ctx.policy.signoffAmount.toLocaleString("en-NG")} or more${fxHint} need manager sign-off.`,
      };
    }
    return {
      roles: rolesWith("approveMoneyBelowSignoff"),
      reason: "Below the sign-off amount, so a sales rep, Finance, a manager, or the owner may approve.",
    };
  }
  if (d.kind === "handover")
    return {
      roles: rolesWith("reassignDeals"),
      reason: "Reassigning deals requires a manager or the owner.",
    };
  if (d.kind === "payment_verification" || d.field === "payment verification")
    return {
      roles: rolesWith("verifyPayments"),
      reason: "Verifying customer payment receipts requires Finance or the owner.",
    };
  if (d.kind === "release.override" || d.field === "release override")
    return {
      roles: rolesWith("approvalSignoff"),
      reason: "Authorizing a release override requires a manager or the owner.",
    };
  if (d.kind === "deal_outcome" || d.field === "close request" || d.field === "deal outcome")
    return {
      roles: rolesWith("closeDeals"),
      reason: "Closing or reopening a deal requires a manager or the owner.",
    };
  if (d.field === "stage" && String(d.value ?? "").trim() === "Committed")
    return {
      roles: rolesWith("closeDeals"),
      reason: "Moving a deal to Committed needs manager sign-off.",
    };
  if (isTechnicalField(d.field, ctx.fieldDefs))
    return {
      roles: rolesWith("approveTechnical"),
      reason: "Technical fields need a tech lead, sales rep, manager, or the owner.",
    };
  return {
    roles: rolesWith("approveRoutine"),
    reason: "Routine approvals require a sales rep, field rep, tech lead, manager, or the owner.",
  };
}

/** Returns '' when allowed, otherwise a plain-language reason. */
export function canDecide(
  role: Role | undefined,
  d: Decision,
  ctx: { policy: Policy; fieldDefs?: FieldDef[] | undefined },
): string {
  const normalizedRole = normalizeRole(role);
  if (!normalizedRole) return "Your workspace role could not be confirmed.";
  role = normalizedRole;
  if (d.decision !== "accepted") return "";
  if (isMoneyField(d.field, ctx.fieldDefs)) {
    const trimmed = String(d.value ?? "").trim();
    if (d.kind !== "dispute" || trimmed !== "") {
      const tokens = trimmed.match(MONEY_TOKEN_RE) ?? [];
      const num = toAmount(trimmed);
      if (
        !trimmed ||
        tokens.length > 1 ||
        !VALID_MONEY_RE.test(trimmed) ||
        !Number.isFinite(num) ||
        num < 0 ||
        num > 1_000_000_000_000
      ) {
        return "Enter a valid numeric amount.";
      }
    }
  }
  const rule = approvers(d, ctx);
  return rule.roles.includes(role) ? "" : rule.reason;
}

export const canManageRules = (role: Role | undefined) =>
  !!role && CAPABILITIES[role].manageFieldDefs;
/** Financial guardrails (the sign-off amount) are an owner decision. */
export const canSetGuardrails = (role: Role | undefined) =>
  !!role && CAPABILITIES[role].setGuardrails;
/** ERP exports & verified payout webhooks are open to owner, Finance, and managers (never regular sales reps). */
export const canExportErp = (role: Role | undefined) => !!role && CAPABILITIES[role].exportErp;
export const canConfigureErpWebhook = (role: Role | undefined) =>
  !!role && CAPABILITIES[role].configureErpWebhook;
export const canVerifyPayments = (role: Role | undefined) =>
  !!role && CAPABILITIES[role].verifyPayments;
export const canCloseDeal = (role: Role | undefined) => !!role && CAPABILITIES[role].closeDeals;
export const canReassignDeal = (role: Role | undefined) =>
  !!role && CAPABILITIES[role].reassignDeals;

export type Risk = "high" | "medium" | "low";
/** Risk of approving a proposal: high needs manager sign-off, medium is a money value below the sign-off amount or an outdated proposal, low is everything else. */
export function riskOf(
  d: Decision,
  ctx: { policy: Policy; fieldDefs?: FieldDef[] | undefined },
  conflict = false,
): Risk {
  const rule = approvers(d, ctx);
  if (!rule.roles.includes("sales_rep") && !rule.roles.includes("finance")) return "high";
  if (conflict || rule.roles.includes("finance")) return "medium";
  return "low";
}

const canonical = (v: unknown): string =>
  Array.isArray(v)
    ? "[" + v.map(canonical).join(",") + "]"
    : v && typeof v === "object"
      ? "{" +
        Object.keys(v)
          .sort()
          .map((k) => JSON.stringify(k) + ":" + canonical((v as Record<string, unknown>)[k]))
          .join(",") +
        "}"
      : JSON.stringify(v);

type Data = {
  reviewedFields?: Record<string, string>;
  reviewHistory?: Array<Record<string, unknown>>;
  fieldDefs?: FieldDef[];
  policy?: unknown;
  outbound?: Array<Record<string, unknown>>;
  workspaceDeals?: Array<Record<string, unknown>>;
  erpWebhook?: unknown;
};

export type { ReleasePolicy } from "./klozdesk-release";
/** Server check: every new decision is allowed for the role, and every approved-value change is backed by one. */
export function checkSave(role: Role | undefined, oldData: Data, newData: Data, userId?: string): string {
  const normalizedRole = normalizeRole(role);
  if (!normalizedRole) return "Your workspace role could not be confirmed.";
  role = normalizedRole;
  const oldIds = new Set((oldData.reviewHistory ?? []).map((e) => String(e["id"])));
  const fresh = (newData.reviewHistory ?? []).filter((e) => !oldIds.has(String(e["id"])));
  const opIssue = checkOperations(role, oldData, fresh, newData);
  if (opIssue) return opIssue;
  const ctx = { policy: policyOf(oldData), fieldDefs: oldData.fieldDefs ?? newData.fieldDefs };
  const dealCurrencies = new Map<string, string>();
  const dealOwners = new Map<string, string>();
  const dealTaskOwners = new Map<string, Record<string, string>>();
  const collectDeal = (d: Record<string, unknown>) => {
    const id = d && d["id"] ? String(d["id"]) : "";
    if (!id) return;
    if (typeof d["currency"] === "string") dealCurrencies.set(id, d["currency"]);
    if (typeof d["ownerId"] === "string" && d["ownerId"].trim()) {
      dealOwners.set(id, d["ownerId"].trim());
    }
    const taskOwners = d["taskOwners"];
    if (taskOwners && typeof taskOwners === "object") {
      dealTaskOwners.set(
        id,
        Object.fromEntries(
          Object.entries(taskOwners as Record<string, unknown>).map(([taskId, assignment]) => [
            taskId,
            typeof (assignment as Record<string, unknown> | null)?.["ownerId"] === "string"
              ? String((assignment as Record<string, unknown>)["ownerId"])
              : "",
          ]),
        ),
      );
    }
  };
  for (const d of oldData.workspaceDeals ?? []) collectDeal(d);
  for (const d of newData.workspaceDeals ?? []) collectDeal(d);
  const isRepRole = role === "sales_rep" || role === "field_rep" || role === "tech_lead";
  for (const e of fresh) {
    const dealId = String(e["dealId"] ?? "");
    const dealOwnerId = dealOwners.get(dealId) || dealTaskOwners.get(dealId)?.[String(e["id"] ?? "")];
    if (isRepRole && userId && dealOwnerId && dealOwnerId !== userId) {
      return "Only the deal owner, a manager, or the workspace owner can review proposals on another teammate's deal.";
    }
    const fieldName = String(e["field"] ?? "");
    const kindName = typeof e["kind"] === "string" ? e["kind"] : "";
    const isPaymentEvent =
      fieldName.toLowerCase().startsWith("payment") || kindName.toLowerCase().startsWith("payment");
    if (role === "finance" && !isMoneyField(fieldName, ctx.fieldDefs) && !isPaymentEvent) {
      return "Finance can only review money fields and payment verification.";
    }
    const dealCurrency = dealCurrencies.get(dealId);
    const problem = canDecide(
      role,
      {
        field: fieldName,
        decision: String(e["decision"] ?? ""),
        value: String(e["value"] ?? ""),
        ...(kindName ? { kind: kindName } : {}),
        ...(dealCurrency ? { currency: dealCurrency } : {}),
      },
      ctx,
    );
    if (problem) return problem;
  }
  const before = oldData.reviewedFields ?? {},
    after = newData.reviewedFields ?? {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[key] === after[key]) continue;
    const cut = key.lastIndexOf(":");
    const dealId = key.slice(0, cut),
      field = key.slice(cut + 1);
    if (field === "next action" && after[key]) {
      for (const part of ["next action owner", "next action due"]) {
        const v = after[dealId + ":" + part];
        if (
          !v?.trim() ||
          (part.endsWith("due") &&
            (!/^\d{4}-\d\d-\d\d$/.test(v) ||
              !Number.isFinite(Date.parse(v)) ||
              new Date(v).toISOString().slice(0, 10) !== v)) ||
          !fresh.some(
            (e) =>
              e["dealId"] === dealId &&
              e["field"] === part &&
              e["decision"] === "accepted" &&
              e["value"] === v,
          )
        )
          return "Approve the task, owner and deadline together.";
      }
    }
    if (field === "completed action") {
      if (!(key in after)) continue;
      if (
        fresh.some(
          (e) =>
            e["dealId"] === dealId &&
            e["field"] === "next action" &&
            e["decision"] === "completed" &&
            e["value"] === after[key],
        )
      )
        continue;
    } else if (
      fresh.some(
        (e) =>
          e["dealId"] === dealId &&
          e["field"] === field &&
          e["decision"] === "accepted" &&
          e["value"] === (after[key] ?? ""),
      )
    )
      continue;
    return "Approved values can only change through a recorded review.";
  }
  if (oldData.workspaceDeals !== undefined || newData.workspaceDeals !== undefined) {
    const oldDealMap = new Map((oldData.workspaceDeals ?? []).map((d) => [String(d["id"]), d]));
    const newDealIds = new Set((newData.workspaceDeals ?? []).map((d) => String(d["id"])));
    for (const oldDeal of oldData.workspaceDeals ?? []) {
      if (newDealIds.has(String(oldDeal["id"]))) continue;
      const oldMs = Array.isArray(oldDeal["paymentMilestones"])
        ? (oldDeal["paymentMilestones"] as Array<Record<string, unknown>>)
        : [];
      const hasVerifiedMs = oldMs.some((m) => String(m["status"] ?? "") === "verified");
      const hasVerifiedDealPay = String(oldDeal["paymentVerified"] ?? "").trim() !== "";
      if ((hasVerifiedMs || hasVerifiedDealPay) && !canVerifyPayments(role)) {
        return "Only Finance or the workspace owner can delete deals with verified customer payments.";
      }
    }
    for (const newDeal of newData.workspaceDeals ?? []) {
      const oldDeal = oldDealMap.get(String(newDeal["id"]));
      const oldVer = String(oldDeal?.["paymentVerified"] ?? "");
      const newVer = String(newDeal["paymentVerified"] ?? "");
      const oldVerBy = String(oldDeal?.["paymentVerifiedBy"] ?? "");
      const newVerBy = String(newDeal["paymentVerifiedBy"] ?? "");
      const oldVerAt = String(oldDeal?.["paymentVerifiedAt"] ?? "");
      const newVerAt = String(newDeal["paymentVerifiedAt"] ?? "");
      if (oldVer !== newVer || oldVerBy !== newVerBy || oldVerAt !== newVerAt) {
        const clearedForNewClaim =
          newVer === "" &&
          newVerBy === "" &&
          newVerAt === "" &&
          String(newDeal["paymentReported"] ?? "").trim() !== "" &&
          String(newDeal["paymentReported"] ?? "") !== String(oldDeal?.["paymentReported"] ?? "");
        if (!clearedForNewClaim && !canVerifyPayments(role)) {
          return "Only Finance or the workspace owner can verify customer payments.";
        }
      }

      const oldHo =
        oldDeal && typeof oldDeal["handover"] === "object" && oldDeal["handover"] !== null
          ? (oldDeal["handover"] as Record<string, unknown>)
          : null;
      const newHo =
        typeof newDeal["handover"] === "object" && newDeal["handover"] !== null
          ? (newDeal["handover"] as Record<string, unknown>)
          : null;
      const isPureAck =
        !!oldHo &&
        !!newHo &&
        String(oldHo["fromName"] ?? "") === String(newHo["fromName"] ?? "") &&
        String(oldHo["toName"] ?? "") === String(newHo["toName"] ?? "") &&
        String(oldHo["at"] ?? "") === String(newHo["at"] ?? "") &&
        String(oldHo["reason"] ?? "") === String(newHo["reason"] ?? "");
      const handoverChanged = canonical(oldHo) !== canonical(newHo) && !isPureAck;

      if (!oldDeal) {
        if (newHo && !canReassignDeal(role)) {
          return "Only a manager or the workspace owner can reassign deals.";
        }
      } else if (
        String(oldDeal["owner"] ?? "") !== String(newDeal["owner"] ?? "") ||
        handoverChanged
      ) {
        if (!canReassignDeal(role)) {
          return "Only a manager or the workspace owner can reassign deals.";
        }
      }

      const oldClosed = String(oldDeal?.["closedStatus"] ?? "");
      const newClosed = String(newDeal["closedStatus"] ?? "");
      if (oldClosed !== newClosed && !canCloseDeal(role)) {
        return "Only a manager or the workspace owner can close or reopen deals.";
      }

      const oldMilestones = Array.isArray(oldDeal?.["paymentMilestones"])
        ? (oldDeal["paymentMilestones"] as Array<Record<string, unknown>>)
        : [];
      const newMilestones = Array.isArray(newDeal["paymentMilestones"])
        ? (newDeal["paymentMilestones"] as Array<Record<string, unknown>>)
        : [];
      if (oldMilestones.length > 0 || newMilestones.length > 0) {
        const oldMsMap = new Map(oldMilestones.map((m) => [String(m["id"] ?? ""), m]));
        const newMsMap = new Map(newMilestones.map((m) => [String(m["id"] ?? ""), m]));
        for (const prev of oldMilestones) {
          if (
            String(prev["status"] ?? "") === "verified" &&
            !newMsMap.has(String(prev["id"] ?? ""))
          ) {
            if (!canVerifyPayments(role)) {
              return "Only Finance or the workspace owner can modify verified customer payments.";
            }
          }
        }
        const receiptKeys = [
          "receiptName",
          "receiptType",
          "receiptData",
          "receiptUploadedBy",
          "receiptUploadedAt",
        ] as const;
        for (const ms of newMilestones) {
          const prev = oldMsMap.get(String(ms["id"] ?? ""));
          const prevStatus = String(prev?.["status"] ?? "");
          const nextStatus = String(ms["status"] ?? "");
          const verifiedChanged =
            (prevStatus !== "verified" && nextStatus === "verified") ||
            (prevStatus === "verified" && nextStatus !== "verified") ||
            (nextStatus === "verified" &&
              (String(prev?.["verifiedBy"] ?? "") !== String(ms["verifiedBy"] ?? "") ||
                String(prev?.["verifiedAt"] ?? "") !== String(ms["verifiedAt"] ?? "")));
          if (verifiedChanged && !canVerifyPayments(role)) {
            return "Only Finance or the workspace owner can verify customer payments.";
          }
          const receiptChanged = receiptKeys.some(
            (k) => String(prev?.[k] ?? "") !== String(ms[k] ?? ""),
          );
          if (
            receiptChanged &&
            (prevStatus === "verified" || nextStatus === "verified") &&
            !canVerifyPayments(role)
          ) {
            return "Only Finance or the workspace owner can modify receipts on verified payments.";
          }
          if (
            prev &&
            prevStatus === "verified" &&
            canonical(prev) !== canonical(ms) &&
            !canVerifyPayments(role)
          ) {
            return "Only Finance or the workspace owner can modify verified customer payments.";
          }
        }
      }
    }
  }
  // Copied-email records are an append-only log. The database reorders object keys, so compare canonically.
  const newOut = new Map((newData.outbound ?? []).map((o) => [String(o["id"]), canonical(o)]));
  for (const o of oldData.outbound ?? [])
    if (newOut.get(String(o["id"])) !== canonical(o))
      return "Recorded emails cannot be changed or removed.";
  if (
    canonical(oldData.policy ?? null) !== canonical(newData.policy ?? null) &&
    !canSetGuardrails(role)
  )
    return "Only the owner can change the sign-off amount.";
  if (
    canonical(oldData.fieldDefs ?? null) !== canonical(newData.fieldDefs ?? null) &&
    !canManageRules(role)
  )
    return "Only a manager or the owner can change deal fields.";
  if (
    canonical(oldData.erpWebhook ?? null) !== canonical(newData.erpWebhook ?? null) &&
    !canConfigureErpWebhook(role)
  )
    return "Only the owner, Finance, or a manager can configure ERP webhooks.";
  const prevDeals = new Map((oldData.workspaceDeals ?? []).map((d) => [String(d["id"]), d]));
  const nextForRelease = {
    ...newData,
    workspaceDeals: (newData.workspaceDeals ?? []).map((d) => ({
      ...(prevDeals.get(String(d["id"])) ?? {}),
      ...d,
    })),
  };
  return releaseProblem(oldData, nextForRelease, role, userId);
}


// Operations share the immutable, server-attributed workspace history.
type Entry = Record<string, unknown>;
const ops = ["task.add", "task.close", "payment.report", "payment.verify", "payment.reject"];
const validText = (s: unknown, max = 200) => typeof s === "string" && !!s.trim() && s.length <= max;
function checkOperations(role: Role, old: Data, fresh: Entry[], next: Data) {
  const history = old.reviewHistory ?? [];
  const known = new Map(history.map((e) => [e["id"], e]));
  const committed = new Map((next.reviewHistory ?? []).map((e) => [e["id"], e]));
  for (const row of history) {
    const kind = String(row["kind"]);
    if (
      (ops.includes(kind) || kind === "release.override") &&
      canonical(row) !== canonical(committed.get(row["id"]))
    )
      return "Recorded operations cannot be edited or removed.";
  }
  const ended = new Set(
    history.filter((e) => ops.includes(String(e["kind"])) && e["target"]).map((e) => e["target"]),
  );
  const refs = new Set(
    history
      .filter((e) => e["kind"] === "payment.report")
      .map((e) => String(e["reference"]).trim().toLowerCase()),
  );
  const receipts = new Set(
    history
      .filter((e) => e["kind"] === "payment.verify")
      .map((e) => String(e["reference"]).trim().toLowerCase()),
  );
  for (const e of fresh) {
    if (typeof e["kind"] !== "string" || !ops.includes(e["kind"])) continue;
    if (
      e["decision"] !== "completed" ||
      e["field"] !== e["kind"] ||
      !validText(e["value"], 2000) ||
      !next.workspaceDeals?.some((d) => d["id"] === e["dealId"] && !d["sample"])
    )
      return "Choose a live deal and supply the event details.";
    if (e["kind"] === "task.add") {
      if (e["dependsOn"] !== undefined) {
        const parent = known.get(e["dependsOn"]);
        if (
          !parent ||
          parent["kind"] !== "task.add" ||
          parent["dealId"] !== e["dealId"] ||
          ended.has(e["dependsOn"])
        )
          return "Select an open prerequisite on this deal.";
      }
      const due = String(e["due"]);
      if (
        !validText(e["owner"], 2000) ||
        typeof e["due"] !== "string" ||
        !/^\d{4}-\d\d-\d\d$/.test(due) ||
        !Number.isFinite(Date.parse(due)) ||
        new Date(due).toISOString().slice(0, 10) !== due
      )
        return "Enter a task owner and valid due date.";
      continue;
    }
    if (e["kind"] === "payment.report") {
      if (
        !Number.isSafeInteger(e["kobo"]) ||
        Number(e["kobo"]) <= 0 ||
        Number(e["kobo"]) > 1e14 ||
        !validText(e["reference"])
      )
        return "Enter a positive payment and evidence reference.";
      const key = String(e["reference"]).trim().toLowerCase();
      if (refs.has(key)) return "This payment reference has already been reported.";
      refs.add(key);
      continue;
    }
    const original = known.get(e["target"]);
    if (
      !original ||
      original["dealId"] !== e["dealId"] ||
      original["kind"] !== (e["kind"] === "task.close" ? "task.add" : "payment.report") ||
      ended.has(e["target"])
    )
      return "Refresh this deal. The item is unavailable or already resolved.";
    ended.add(e["target"]);
    if (e["kind"] === "task.close") {
      if (original["dependsOn"] !== undefined && !ended.has(original["dependsOn"]))
        return "Complete the prerequisite first.";
      continue;
    }
    if (role !== "finance" && role !== "owner")
      return "Only finance or the workspace owner can reconcile payments.";
    if (!validText(e["reference"])) return "Supply a bank reference or rejection reason.";
    if (e["kind"] === "payment.verify") {
      const key = String(e["reference"]).trim().toLowerCase();
      if (receipts.has(key)) return "This bank receipt has already been applied.";
      receipts.add(key);
    }
  }
  return "";
}
