// Pure Layer-1 ERP / Accounting bridge: QuickBooks Online CSV, Sage 50/Evolution CSV,
// TallyPrime XML Voucher, SAP Business One / S/4HANA Journal CSV, outbound webhook payload/events,
// and SSRF-safe HTTPS URL validation.
// Dependency-free so it bundles cleanly into the browser SPA (as `KdErp`) and runs on the server.

export type ErpExportScope = "all" | "milestones" | "won";
export type ErpExportRange = "all" | "30d" | "90d";
export type ErpWebhookEventType = "milestone.verified" | "deal.won";

export interface ErpWebhookLastDelivery {
  at: string;
  event: ErpWebhookEventType | "webhook.test";
  ok: boolean;
  status: number;
  message?: string;
}

export interface ErpWebhookConfig {
  enabled: boolean;
  url: string;
  secret?: string;
  events: {
    milestoneVerified: boolean;
    dealWon: boolean;
  };
  lastDelivery?: ErpWebhookLastDelivery;
}

export interface ErpRecord {
  id: string;
  kind: "milestone" | "won";
  dealId: string;
  company: string;
  customerCode: string;
  amount: number;
  currency: string;
  dateIso: string; // YYYY-MM-DD
  timestamp: string;
  reference: string;
  description: string;
  verifiedBy: string;
  milestoneId?: string;
  milestoneLabel?: string;
  hasReceipt: boolean;
  receiptName: string;
  receiptUploadedAt: string;
}

export interface ErpExportOptions {
  scope?: ErpExportScope;
  range?: ErpExportRange;
  todayIso?: string;
  companyName?: string;
  qboBankAccount?: string;
  qboRevenueAccount?: string;
  sageBankNominal?: string;
  sageRevenueNominal?: string;
  sageDepartment?: string;
  sageTaxCode?: string;
  tallyBankLedger?: string;
  tallyRevenueLedger?: string;
  sapBankGl?: string;
  sapArGl?: string;
  sapRevenueGl?: string;
}

export interface ErpWebhookEvent {
  event: ErpWebhookEventType;
  record: ErpRecord;
}

interface WorkspaceLike {
  workspaceDeals?: Array<Record<string, unknown>>;
  reviewedFields?: Record<string, string>;
}

const CURRENCIES = new Set(["NGN", "USD", "GBP", "EUR"]);

function normalizeCurrency(raw: unknown): string {
  const up = String(raw ?? "NGN")
    .trim()
    .toUpperCase();
  return CURRENCIES.has(up) ? up : "NGN";
}

function parseMoneyLike(value: unknown): number {
  const cleaned = String(value ?? "")
    .replace(/NGN|USD|GBP|EUR|₦|\$|£|€|,|\s/gi, "")
    .trim();
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function getApprovedAmount(state: WorkspaceLike, deal: Record<string, unknown>): number {
  const dealId = String(deal["id"] ?? "");
  const reviewedRaw = state.reviewedFields?.[`${dealId}:amount`];
  const parsed = reviewedRaw ? parseMoneyLike(reviewedRaw) : NaN;
  if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  const base = Number(deal["value"]);
  return Number.isFinite(base) && base >= 0 ? base : 0;
}

function toIsoDate(raw: unknown, fallbackIso: string): string {
  const str = String(raw ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = Date.parse(str);
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return fallbackIso;
}

function makeCustomerCode(company: string): string {
  const alnum = String(company ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return (alnum || "CUSTOMER").slice(0, 8);
}

function shortId(id: string): string {
  const clean = String(id ?? "")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
  return (clean || "000000").slice(-6);
}

function formatAmount2(amount: number): string {
  return (Math.round(amount * 100) / 100).toFixed(2);
}

function toDdmmyyyy(dateIso: string): string {
  const [y, m, d] = dateIso.split("-");
  if (!y || !m || !d) return dateIso;
  return `${d}/${m}/${y}`;
}

function toYyyymmdd(dateIso: string): string {
  return dateIso.replace(/-/g, "");
}

/**
 * RFC-4180 CSV cell serializer with spreadsheet formula-injection neutralization
 * (Excel / Google Sheets / Calc prefixes `'`). Numeric cells stay unprefixed.
 */
export function sanitizeCsvCell(val: unknown, isNumeric = false): string {
  const raw = String(val ?? "");
  let str = raw.replace(/\r\n|\r|\n/g, " ");
  if (!isNumeric && (/^\s*[=+\-@]/.test(str) || /^[\t\r\n]/.test(raw))) {
    str = "'" + str;
  }
  if (/[",\r\n]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function csvRow(cells: Array<{ v: unknown; num?: boolean }>): string {
  return cells.map((c) => sanitizeCsvCell(c.v, Boolean(c.num))).join(",");
}

/**
 * Strips invalid XML 1.0 characters (control chars, 0xFFFE/0xFFFF, lone UTF-16 surrogates) and escapes `& < > " '`.
 */
export function escapeXml(val: unknown): string {
  const raw = String(val ?? "");
  let clean = "";
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < raw.length ? raw.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        clean += raw[i]! + raw[i + 1]!;
        i++;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) continue;
    if (code === 0xfffe || code === 0xffff) continue;
    if (code === 9 || code === 10 || code === 13 || code >= 32) {
      clean += raw[i]!;
    }
  }
  return clean
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function withinRange(dateIso: string, range: ErpExportRange, todayIso: string): boolean {
  if (range === "all") return true;
  const days = range === "30d" ? 30 : 90;
  const todayMs = Date.parse(todayIso + "T23:59:59Z");
  const recMs = Date.parse(dateIso + "T00:00:00Z");
  if (!Number.isFinite(todayMs) || !Number.isFinite(recMs)) return true;
  const diffDays = (todayMs - recMs) / 86_400_000;
  return diffDays >= -1 && diffDays <= days;
}

function buildMilestoneRecord(
  deal: Record<string, unknown>,
  ms: Record<string, unknown>,
  todayIso: string,
): ErpRecord | null {
  const status = String(ms["status"] ?? "")
    .trim()
    .toLowerCase();
  if (status !== "verified" && status !== "paid") return null;
  const amount = Number(ms["amount"]);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const dealId = String(deal["id"] ?? "");
  const msId = String(ms["id"] ?? "");
  const company = String(deal["company"] ?? "").trim() || "Customer";
  const label = String(ms["label"] ?? "").trim() || "Payment milestone";
  const note = String(ms["note"] ?? "").trim();
  const timestamp =
    String(ms["verifiedAt"] ?? ms["claimedAt"] ?? "").trim() || `${todayIso}T00:00:00Z`;
  const dateIso = toIsoDate(timestamp, todayIso);
  const receiptData = typeof ms["receiptData"] === "string" ? ms["receiptData"] : "";

  return {
    id: `ms:${dealId}:${msId}`,
    kind: "milestone",
    dealId,
    company,
    customerCode: makeCustomerCode(company),
    amount,
    currency: normalizeCurrency(deal["currency"]),
    dateIso,
    timestamp,
    reference: (note || `KD-MS-${shortId(msId || dealId)}`).slice(0, 60),
    description: `${company} - ${label}${note ? ` (${note})` : ""}`,
    verifiedBy: String(ms["verifiedBy"] ?? "Finance").trim() || "Finance",
    milestoneId: msId,
    milestoneLabel: label,
    // Strictly NEVER include receiptData base64 in ERP records or payloads.
    hasReceipt: receiptData.length > 0,
    receiptName: typeof ms["receiptName"] === "string" ? ms["receiptName"].trim() : "",
    receiptUploadedAt:
      typeof ms["receiptUploadedAt"] === "string" ? ms["receiptUploadedAt"].trim() : "",
  };
}

function buildWonRecord(
  state: WorkspaceLike,
  deal: Record<string, unknown>,
  todayIso: string,
): ErpRecord | null {
  if (
    String(deal["closedStatus"] ?? "")
      .trim()
      .toLowerCase() !== "won"
  )
    return null;
  const amount = getApprovedAmount(state, deal);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const dealId = String(deal["id"] ?? "");
  const company = String(deal["company"] ?? "").trim() || "Customer";
  const scope =
    String(state.reviewedFields?.[`${dealId}:requirement`] ?? "").trim() ||
    String(deal["product"] ?? "").trim() ||
    "Closed Won contract";
  const timestamp = String(deal["closedAt"] ?? "").trim() || `${todayIso}T00:00:00Z`;
  const dateIso = toIsoDate(timestamp, todayIso);

  return {
    id: `won:${dealId}`,
    kind: "won",
    dealId,
    company,
    customerCode: makeCustomerCode(company),
    amount,
    currency: normalizeCurrency(deal["currency"]),
    dateIso,
    timestamp,
    reference: `KD-WON-${shortId(dealId)}`,
    description: scope,
    verifiedBy: String(deal["closedBy"] ?? deal["owner"] ?? "Manager").trim() || "Manager",
    hasReceipt: false,
    receiptName: "",
    receiptUploadedAt: "",
  };
}

/**
 * Extracts verified payment milestones and Closed Won deals from non-sample workspace deals.
 * Strictly strips receiptData base64 from every record.
 */
export function extractErpRecords(
  state: WorkspaceLike | null | undefined,
  opts?: ErpExportOptions,
): ErpRecord[] {
  if (!state || !Array.isArray(state.workspaceDeals)) return [];
  const scope: ErpExportScope = opts?.scope ?? "all";
  const range: ErpExportRange = opts?.range ?? "all";
  const todayIso = opts?.todayIso || new Date().toISOString().slice(0, 10);
  const out: ErpRecord[] = [];

  for (const deal of state.workspaceDeals) {
    if (!deal || deal["sample"] === true) continue;

    if (scope === "all" || scope === "milestones") {
      const milestones = Array.isArray(deal["paymentMilestones"])
        ? (deal["paymentMilestones"] as Array<Record<string, unknown>>)
        : [];
      for (const ms of milestones) {
        if (!ms) continue;
        const rec = buildMilestoneRecord(deal, ms, todayIso);
        if (rec && withinRange(rec.dateIso, range, todayIso)) out.push(rec);
      }
    }

    if (scope === "all" || scope === "won") {
      const rec = buildWonRecord(state, deal, todayIso);
      if (rec && withinRange(rec.dateIso, range, todayIso)) out.push(rec);
    }
  }

  out.sort((a, b) => b.dateIso.localeCompare(a.dateIso) || a.company.localeCompare(b.company));
  return out;
}

/** QuickBooks Online native Sales Receipt / Invoice CSV. */
export function formatQuickBooksCsv(records: ErpRecord[], opts?: ErpExportOptions): string {
  const bankAcc = (opts?.qboBankAccount || "Bank Account").trim() || "Bank Account";
  const revAcc = (opts?.qboRevenueAccount || "Sales Revenue").trim() || "Sales Revenue";
  const lines: string[] = [
    "*RefNo,*Customer,*TransactionDate,TransactionType,Item(Product/Service),Memo/Description,Account,*Amount,Currency,VerifiedBy",
  ];
  for (const r of records) {
    lines.push(
      csvRow([
        { v: r.reference },
        { v: r.company },
        { v: r.dateIso },
        { v: r.kind === "milestone" ? "Sales Receipt" : "Invoice" },
        { v: r.kind === "milestone" ? r.milestoneLabel || "Milestone Payment" : "Contract Sale" },
        { v: r.description },
        { v: r.kind === "milestone" ? bankAcc : revAcc },
        { v: formatAmount2(r.amount), num: true },
        { v: r.currency },
        { v: r.verifiedBy },
      ]),
    );
  }
  return lines.join("\r\n");
}

/** Sage 50 / Sage Evolution native Audit Trail CSV (10 columns). */
export function formatSageCsv(records: ErpRecord[], opts?: ErpExportOptions): string {
  const bankNom = (opts?.sageBankNominal || "1200").trim() || "1200";
  const revNom = (opts?.sageRevenueNominal || "4000").trim() || "4000";
  const dept = (opts?.sageDepartment || "0").trim() || "0";
  const taxCode = (opts?.sageTaxCode || "T0").trim() || "T0";

  const lines: string[] = [
    "Type,Account Reference,Nominal A/C Ref,Department Code,Date,Reference,Details,Net Amount,Tax Code,Tax Amount",
  ];
  for (const r of records) {
    const curSuffix = r.currency !== "NGN" ? ` [${r.currency}]` : "";
    const maxDescLen = Math.max(0, 60 - curSuffix.length);
    const details = `${r.description.slice(0, maxDescLen).trim()}${curSuffix}`.slice(0, 60);
    lines.push(
      csvRow([
        { v: r.kind === "milestone" ? "SA" : "SI" },
        { v: r.customerCode },
        { v: r.kind === "milestone" ? bankNom : revNom },
        { v: dept },
        { v: toDdmmyyyy(r.dateIso) },
        { v: r.reference.slice(0, 30) },
        { v: details },
        { v: formatAmount2(r.amount), num: true },
        { v: taxCode },
        { v: "0.00", num: true },
      ]),
    );
  }
  return lines.join("\r\n");
}

/** TallyPrime balanced XML Voucher import envelope (Receipt & Sales vouchers; every voucher sums to 0.00). */
export function formatTallyPrimeXml(records: ErpRecord[], opts?: ErpExportOptions): string {
  const company = (opts?.companyName || "Klozdesk Workspace").trim() || "Klozdesk Workspace";
  const bankLedger = (opts?.tallyBankLedger || "Bank Account").trim() || "Bank Account";
  const revLedger = (opts?.tallyRevenueLedger || "Sales Revenue").trim() || "Sales Revenue";

  const vouchers = records
    .map((r) => {
      const vchType = r.kind === "milestone" ? "Receipt" : "Sales";
      const amt = formatAmount2(r.amount);
      const debitLedger = r.kind === "milestone" ? bankLedger : r.company;
      const creditLedger = r.kind === "milestone" ? r.company : revLedger;
      const narration = `${r.description} [${r.currency}] (Ref: ${r.reference}; Verified by: ${r.verifiedBy})`;

      return [
        `      <TALLYMESSAGE xmlns:UDF="TallyUDF">`,
        `        <VOUCHER VCHTYPE="${vchType}" ACTION="Create">`,
        `          <DATE>${escapeXml(toYyyymmdd(r.dateIso))}</DATE>`,
        `          <VOUCHERTYPENAME>${vchType}</VOUCHERTYPENAME>`,
        `          <VOUCHERNUMBER>${escapeXml(r.reference)}</VOUCHERNUMBER>`,
        `          <PARTYLEDGERNAME>${escapeXml(r.company)}</PARTYLEDGERNAME>`,
        `          <NARRATION>${escapeXml(narration)}</NARRATION>`,
        `          <ALLLEDGERENTRIES.LIST>`,
        `            <LEDGERNAME>${escapeXml(debitLedger)}</LEDGERNAME>`,
        `            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>`,
        `            <AMOUNT>-${amt}</AMOUNT>`,
        `          </ALLLEDGERENTRIES.LIST>`,
        `          <ALLLEDGERENTRIES.LIST>`,
        `            <LEDGERNAME>${escapeXml(creditLedger)}</LEDGERNAME>`,
        `            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>`,
        `            <AMOUNT>${amt}</AMOUNT>`,
        `          </ALLLEDGERENTRIES.LIST>`,
        `        </VOUCHER>`,
        `      </TALLYMESSAGE>`,
      ].join("\n");
    })
    .join("\n");

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<ENVELOPE>`,
    `  <HEADER>`,
    `    <TALLYREQUEST>Import Data</TALLYREQUEST>`,
    `  </HEADER>`,
    `  <BODY>`,
    `    <IMPORTDATA>`,
    `      <REQUESTDESC>`,
    `        <REPORTNAME>Vouchers</REPORTNAME>`,
    `        <STATICVARIABLES>`,
    `          <SVCURRENTCOMPANY>${escapeXml(company)}</SVCURRENTCOMPANY>`,
    `        </STATICVARIABLES>`,
    `      </REQUESTDESC>`,
    `      <REQUESTDATA>`,
    ...(vouchers ? [vouchers] : []),
    `      </REQUESTDATA>`,
    `    </IMPORTDATA>`,
    `  </BODY>`,
    `</ENVELOPE>`,
  ].join("\n");
}

/** SAP Business One / S/4HANA balanced double-entry Journal Entry CSV (13 columns, 2 lines per record). */
export function formatSapJournalCsv(records: ErpRecord[], opts?: ErpExportOptions): string {
  const bankGl = (opts?.sapBankGl || "101000").trim() || "101000";
  const arGl = (opts?.sapArGl || "120000").trim() || "120000";
  const revGl = (opts?.sapRevenueGl || "400000").trim() || "400000";

  const lines: string[] = [
    "JournalEntryID,ReferenceDate,DueDate,DocumentType,LineNum,GLAccount,ShortName,Debit,Credit,Currency,LineMemo,Ref1,Ref2",
  ];
  records.forEach((r, idx) => {
    const jeId = String(idx + 1);
    const sapDate = toYyyymmdd(r.dateIso);
    const amt = formatAmount2(r.amount);
    const docType = r.kind === "milestone" ? "DZ" : "DR";
    const ref2 = r.dealId.slice(0, 16);

    if (r.kind === "milestone") {
      // Line 0: Debit Bank
      lines.push(
        csvRow([
          { v: jeId, num: true },
          { v: sapDate },
          { v: sapDate },
          { v: docType },
          { v: "0", num: true },
          { v: bankGl },
          { v: "" },
          { v: amt, num: true },
          { v: "0.00", num: true },
          { v: r.currency },
          { v: r.description.slice(0, 100) },
          { v: r.reference.slice(0, 30) },
          { v: ref2 },
        ]),
      );
      // Line 1: Credit Accounts Receivable (Customer)
      lines.push(
        csvRow([
          { v: jeId, num: true },
          { v: sapDate },
          { v: sapDate },
          { v: docType },
          { v: "1", num: true },
          { v: arGl },
          { v: r.customerCode },
          { v: "0.00", num: true },
          { v: amt, num: true },
          { v: r.currency },
          { v: r.description.slice(0, 100) },
          { v: r.reference.slice(0, 30) },
          { v: ref2 },
        ]),
      );
    } else {
      // Line 0: Debit Accounts Receivable (Customer)
      lines.push(
        csvRow([
          { v: jeId, num: true },
          { v: sapDate },
          { v: sapDate },
          { v: docType },
          { v: "0", num: true },
          { v: arGl },
          { v: r.customerCode },
          { v: amt, num: true },
          { v: "0.00", num: true },
          { v: r.currency },
          { v: r.description.slice(0, 100) },
          { v: r.reference.slice(0, 30) },
          { v: ref2 },
        ]),
      );
      // Line 1: Credit Sales Revenue
      lines.push(
        csvRow([
          { v: jeId, num: true },
          { v: sapDate },
          { v: sapDate },
          { v: docType },
          { v: "1", num: true },
          { v: revGl },
          { v: "" },
          { v: "0.00", num: true },
          { v: amt, num: true },
          { v: r.currency },
          { v: r.description.slice(0, 100) },
          { v: r.reference.slice(0, 30) },
          { v: ref2 },
        ]),
      );
    }
  });
  return lines.join("\r\n");
}

/**
 * Builds the canonical JSON payload for outbound ERP webhooks and clipboard exports.
 * Strictly omits receiptData base64; includes only receipt metadata flags.
 */
export function buildErpWebhookPayload(
  event: ErpWebhookEventType | "webhook.test",
  record: ErpRecord,
  workspace: { id: string; name: string },
  meta?: { deliveryId?: string; timestamp?: string },
) {
  return {
    event,
    version: "1.0",
    deliveryId: meta?.deliveryId || "preview",
    timestamp: meta?.timestamp || new Date().toISOString(),
    workspace: {
      id: workspace.id,
      name: workspace.name,
    },
    record: {
      id: record.id,
      kind: record.kind,
      dealId: record.dealId,
      company: record.company,
      customerCode: record.customerCode,
      amount: record.amount,
      currency: record.currency,
      date: record.dateIso,
      reference: record.reference,
      description: record.description,
      verifiedBy: record.verifiedBy,
      ...(record.milestoneId ? { milestoneId: record.milestoneId } : {}),
      ...(record.milestoneLabel ? { milestoneLabel: record.milestoneLabel } : {}),
      receipt: {
        hasReceipt: record.hasReceipt,
        receiptName: record.receiptName,
        receiptUploadedAt: record.receiptUploadedAt,
      },
    },
  };
}

/**
 * Detects newly verified milestones and newly Closed Won deals between old and new workspace saves.
 * Ignores sample deals, already-verified milestones, scheduled/claimed milestones, and Closed Lost/reopen.
 */
export function detectErpWebhookEvents(
  oldData: WorkspaceLike | null | undefined,
  newData: WorkspaceLike | null | undefined,
  todayIso?: string,
): ErpWebhookEvent[] {
  const events: ErpWebhookEvent[] = [];
  if (!newData || !Array.isArray(newData.workspaceDeals)) return events;
  const fallbackDate = todayIso || new Date().toISOString().slice(0, 10);
  const oldDealMap = new Map(
    (Array.isArray(oldData?.workspaceDeals) ? oldData.workspaceDeals : []).map((d) => [
      String(d["id"] ?? ""),
      d,
    ]),
  );

  for (const newDeal of newData.workspaceDeals) {
    if (!newDeal || newDeal["sample"] === true) continue;
    const dealId = String(newDeal["id"] ?? "");
    const oldDeal = oldDealMap.get(dealId);

    // 1. Newly verified milestones
    const oldMs = Array.isArray(oldDeal?.["paymentMilestones"])
      ? (oldDeal["paymentMilestones"] as Array<Record<string, unknown>>)
      : [];
    const newMs = Array.isArray(newDeal["paymentMilestones"])
      ? (newDeal["paymentMilestones"] as Array<Record<string, unknown>>)
      : [];
    const oldMsMap = new Map(oldMs.map((m) => [String(m["id"] ?? ""), m]));

    for (const ms of newMs) {
      if (!ms) continue;
      const prev = oldMsMap.get(String(ms["id"] ?? ""));
      const prevStatus = String(prev?.["status"] ?? "").toLowerCase();
      const nextStatus = String(ms["status"] ?? "").toLowerCase();
      if (prevStatus !== "verified" && nextStatus === "verified") {
        const rec = buildMilestoneRecord(newDeal, ms, fallbackDate);
        if (rec) events.push({ event: "milestone.verified", record: rec });
      }
    }

    // 2. Newly Closed Won deal
    const prevClosed = String(oldDeal?.["closedStatus"] ?? "").toLowerCase();
    const nextClosed = String(newDeal["closedStatus"] ?? "").toLowerCase();
    if (prevClosed !== "won" && nextClosed === "won") {
      const rec = buildWonRecord(newData, newDeal, fallbackDate);
      if (rec) events.push({ event: "deal.won", record: rec });
    }
  }

  return events;
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0]!, nums[1]!, nums[2]!, nums[3]!];
}

function isPrivateIpv4Octets([a, b, c]: [number, number, number, number]): boolean {
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved
  return false;
}

function parseIpv6Segment(seg: string, allowTrailingV4: boolean): number[] | null {
  if (!seg) return [];
  const parts = seg.split(":");
  const words: number[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (allowTrailingV4 && i === parts.length - 1 && part.includes(".")) {
      const v4 = parseIpv4Octets(part);
      if (!v4) return null;
      words.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
      continue;
    }
    if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
    words.push(parseInt(part, 16));
  }
  return words;
}

function parseIpv6Words(ip: string): number[] | null {
  const dblCount = ip.split("::").length - 1;
  if (dblCount > 1) return null;
  if (dblCount === 1) {
    const [leftRaw = "", rightRaw = ""] = ip.split("::");
    if (leftRaw.includes(".")) return null;
    const left = parseIpv6Segment(leftRaw, false);
    const right = parseIpv6Segment(rightRaw, true);
    if (!left || !right) return null;
    const fillCount = 8 - (left.length + right.length);
    if (fillCount < 1) return null;
    return [...left, ...Array<number>(fillCount).fill(0), ...right];
  }
  const words = parseIpv6Segment(ip, true);
  if (!words || words.length !== 8) return null;
  return words;
}

/**
 * Checks whether an IPv4 or IPv6 literal is loopback, private, link-local, multicast, or reserved.
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip =
    String(rawIp ?? "")
      .trim()
      .toLowerCase()
      .replace(/^\[|\]$/g, "")
      .split("%")[0] ?? "";
  if (!ip) return true;

  const v4 = parseIpv4Octets(ip);
  if (v4) return isPrivateIpv4Octets(v4);

  if (!ip.includes(":")) return false;

  const words = parseIpv6Words(ip);
  if (!words) return true; // Fail closed on malformed IPv6 literals.

  const [w0 = 0, w1 = 0, w2 = 0, w3 = 0, w4 = 0, w5 = 0, w6 = 0, w7 = 0] = words;

  // IPv4-mapped IPv6 ::ffff:0:0/96 -> allow only if embedded IPv4 is public.
  if (w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0 && w4 === 0 && w5 === 0xffff) {
    return isPrivateIpv4Octets([(w6 >> 8) & 255, w6 & 255, (w7 >> 8) & 255, w7 & 255]);
  }

  // Only allow public Global Unicast 2000::/3 (blocks ::, ::1, ::/96, ::ffff:0:0:0/96, 64:ff9b::/96 NAT64, 100::/64, fc00::/7, fe80::/10, fec0::/10, ff00::/8).
  if ((w0 & 0xe000) !== 0x2000) return true;

  // Block special-purpose ranges inside 2000::/3 (Teredo, Benchmarking, ORCHID/v2, Documentation, 6to4).
  if (w0 === 0x2001 && w1 === 0x0000) return true; // 2001:0000::/32 Teredo
  if (w0 === 0x2001 && w1 === 0x0002 && w2 === 0x0000) return true; // 2001:0002::/48 Benchmarking
  if (w0 === 0x2001 && (w1 & 0xfff0) === 0x0010) return true; // 2001:0010::/28 ORCHID
  if (w0 === 0x2001 && (w1 & 0xfff0) === 0x0020) return true; // 2001:0020::/28 ORCHIDv2
  if (w0 === 0x2001 && w1 === 0x0db8) return true; // 2001:0db8::/32 Documentation
  if (w0 === 0x2002) return true; // 2002::/16 6to4 (can embed private IPv4)

  return false;
}

/**
 * Synchronous SSRF validation for user-supplied ERP webhook URLs.
 * Enforces HTTPS, forbids embedded credentials, localhost, internal TLDs, metadata hosts, and private IPs.
 */
export function validateWebhookUrlSync(
  rawUrl: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = String(rawUrl ?? "").trim();
  if (!trimmed) return { ok: false, error: "Enter an HTTPS webhook URL." };
  if (trimmed.length > 1000)
    return { ok: false, error: "Webhook URL is too long (max 1,000 characters)." };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Enter a valid HTTPS webhook URL." };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, error: "Webhook URL must start with https://." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "Webhook URL must not include embedded credentials." };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return { ok: false, error: "Webhook URL must include a valid host." };

  const blockedExact = new Set([
    "localhost",
    "metadata",
    "metadata.google.internal",
    "instance-data",
  ]);
  if (
    blockedExact.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return { ok: false, error: "Private or local webhook hosts are not allowed." };
  }

  // Reject IPv4 or IPv6 private/reserved literals (URL parser brackets IPv6 and normalizes integer/hex IPv4).
  const unbracketed = host.replace(/^\[|\]$/g, "");
  if (unbracketed.includes(":") || /^\d+\.\d+\.\d+\.\d+$/.test(unbracketed)) {
    if (isPrivateOrReservedIp(unbracketed)) {
      return { ok: false, error: "Private or reserved IP webhook targets are not allowed." };
    }
  } else if (!host.includes(".")) {
    return { ok: false, error: "Webhook host must be a public domain name." };
  }

  return { ok: true, url: parsed.toString() };
}
