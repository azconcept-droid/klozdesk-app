// Pure WhatsApp phone normalization, deal matching, and Meta Cloud API webhook parsing.
// Dependency-free so it bundles cleanly into the browser SPA (as `KdWhatsApp`) and runs on the server.

export interface WhatsAppDealContact {
  name?: string;
  phone?: string;
  email?: string;
}

export interface WhatsAppDealLike {
  id: string;
  company: string;
  hq?: string;
  contact?: string;
  contactName?: string;
  contacts?: WhatsAppDealContact[];
  owner?: string;
  closedStatus?: string;
  sample?: boolean;
}

export interface WhatsAppDealMatch {
  dealId: string;
  company: string;
  score: number;
  reason: string;
}

export interface ParsedWhatsAppMessage {
  id: string;
  from: string;
  senderName: string;
  timestamp: string;
  type: "audio" | "text" | "caption";
  text: string;
  mediaId: string;
  mimeType: string;
  voice: boolean;
  forwarded: boolean;
  phoneNumberId: string;
  displayPhoneNumber: string;
}

const GENERIC_COMPANY_WORDS = new Set([
  "limited",
  "ltd",
  "plc",
  "nigeria",
  "nig",
  "ng",
  "group",
  "holdings",
  "holding",
  "industries",
  "industry",
  "enterprises",
  "enterprise",
  "company",
  "co",
  "inc",
  "llc",
  "corp",
  "corporation",
  "international",
  "intl",
  "services",
  "service",
  "solutions",
  "solution",
  "global",
  "ventures",
  "systems",
  "system",
  "trading",
  "africa",
  "west",
  "lagos",
  "abuja",
  "solar",
  "power",
  "energy",
  "tech",
  "technologies",
  "technology",
  "engineering",
  "logistics",
  "properties",
  "estates",
  "real",
  "estate",
  "the",
  "and",
  "for",
  "with",
]);

const SUFFIX_RE =
  /\b(?:limited|ltd|plc|nigeria|nig|ng|group|holdings|industries|enterprises|company|co|inc|llc|corp|corporation|international|intl|services|solutions|global|ventures)\b\.?/gi;

/**
 * Normalizes Nigerian local/international numbers and general E.164 numbers to digits-only format
 * (e.g., "0803 123 4567", "+234 (0) 803-123-4567", "002348031234567" -> "2348031234567").
 * Returns "" when the input is not a valid 10–15 digit phone number.
 */
export function normalizeWhatsAppPhone(input: string): string {
  const raw = String(input ?? "").trim();
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (!digits) return "";

  if (digits.startsWith("00") && digits.length >= 12) {
    digits = digits.slice(2);
  }
  // Handle Nigerian "+234 (0) 803..." where trunk 0 was kept after 234.
  if (digits.startsWith("2340") && digits.length === 14 && /^2340[789][01]\d{8}$/.test(digits)) {
    digits = "234" + digits.slice(4);
  }
  // Handle local 11-digit Nigerian numbers (070, 080, 081, 090, 091, etc.).
  if (digits.length === 11 && /^0[789][01]\d{8}$/.test(digits)) {
    digits = "234" + digits.slice(1);
  }
  if (digits.length < 10 || digits.length > 15) return "";
  return digits;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizePhrase(value: string): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsWholePhrase(haystack: string, needle: string): boolean {
  if (!needle || !haystack) return false;
  const re = new RegExp(`(?:^|\\s)${escapeRegex(needle)}(?:$|\\s)`, "i");
  return re.test(haystack);
}

function extractDistinctiveTokens(company: string): string[] {
  return normalizePhrase(company)
    .split(" ")
    .filter((tok) => tok.length >= 4 && !GENERIC_COMPANY_WORDS.has(tok));
}

function extractPhoneCandidatesFromText(text: string): Set<string> {
  const found = new Set<string>();
  const matches = String(text ?? "").match(/(?:\+?\d[\d\s().-]{8,18}\d)/g) ?? [];
  for (const m of matches) {
    const norm = normalizeWhatsAppPhone(m);
    if (norm) found.add(norm);
  }
  return found;
}

/**
 * Deterministically matches a voice transcript or WhatsApp message to the best deal.
 * Prefers live (non-sample) deals; uses company name, suffix-stripped name, deal contacts,
 * phone numbers, and distinctive tokens with rep-owner and active-deal tiebreakers.
 */
export function matchDealFromText(
  text: string,
  deals: WhatsAppDealLike[],
  opts?: { repEmail?: string; repName?: string; allowSample?: boolean },
): WhatsAppDealMatch | null {
  const rawText = String(text ?? "").trim();
  if (!rawText || !Array.isArray(deals) || deals.length === 0) return null;

  const liveDeals = deals.filter((d) => d && d.id && d.company && !d.sample);
  const candidates =
    liveDeals.length > 0
      ? liveDeals
      : opts?.allowSample
        ? deals.filter((d) => d && d.id && d.company)
        : [];
  if (candidates.length === 0) return null;

  const normalizedText = normalizePhrase(rawText);
  const textTokens = new Set(normalizedText.split(" ").filter(Boolean));
  const textPhones = extractPhoneCandidatesFromText(rawText);

  // Track token frequency across candidates so unique tokens carry higher signal.
  const tokenDocFreq = new Map<string, number>();
  for (const deal of candidates) {
    const uniq = new Set(extractDistinctiveTokens(deal.company));
    for (const tok of uniq) {
      tokenDocFreq.set(tok, (tokenDocFreq.get(tok) ?? 0) + 1);
    }
  }

  const repIds = new Set(
    [opts?.repName, opts?.repEmail, opts?.repEmail?.split("@")[0]]
      .map((v) =>
        String(v ?? "")
          .trim()
          .toLowerCase(),
      )
      .filter(Boolean),
  );

  let best: WhatsAppDealMatch | null = null;

  for (const deal of candidates) {
    const companyNorm = normalizePhrase(deal.company);
    if (!companyNorm) continue;

    let score = 0;
    let reason = "";

    // 1. Exact full company name match.
    if (companyNorm.length >= 3 && containsWholePhrase(normalizedText, companyNorm)) {
      score = 100;
      reason = `Matched company "${deal.company}"`;
    } else {
      // 2. Suffix-stripped company name (e.g., "Ogun Steel" for "Ogun Steel Mills Ltd").
      const stripped = normalizePhrase(deal.company.replace(SUFFIX_RE, " "));
      if (
        stripped.length >= 3 &&
        stripped !== companyNorm &&
        containsWholePhrase(normalizedText, stripped)
      ) {
        score = 88;
        reason = `Matched company "${stripped}"`;
      }
    }

    // 3. Deal contacts (name or phone number).
    if (score < 80) {
      const contactEntries: WhatsAppDealContact[] = [];
      if (Array.isArray(deal.contacts)) contactEntries.push(...deal.contacts);
      if (deal.contactName) contactEntries.push({ name: deal.contactName });
      if (deal.contact) contactEntries.push({ name: deal.contact });

      for (const ct of contactEntries) {
        if (ct.phone) {
          const normPhone = normalizeWhatsAppPhone(ct.phone);
          if (normPhone && textPhones.has(normPhone)) {
            score = Math.max(score, 84);
            reason = `Matched contact phone on "${deal.company}"`;
          }
        }
        const rawName =
          String(ct.name ?? "")
            .split(/[·|,-]/)[0]
            ?.trim() ?? "";
        const normName = normalizePhrase(rawName);
        if (
          normName.length >= 5 &&
          normName.includes(" ") &&
          containsWholePhrase(normalizedText, normName)
        ) {
          if (78 > score) {
            score = 78;
            reason = `Matched contact "${rawName}"`;
          }
        }
      }
    }

    // 4. Distinctive company tokens.
    if (score < 70) {
      const tokens = extractDistinctiveTokens(deal.company);
      const matchedTokens = tokens.filter((t) => textTokens.has(t));
      if (matchedTokens.length >= 2) {
        score = Math.max(score, 72);
        reason = `Matched keywords "${matchedTokens.slice(0, 2).join(" ")}"`;
      } else if (matchedTokens.length === 1) {
        const tok = matchedTokens[0]!;
        if ((tokenDocFreq.get(tok) ?? 0) === 1 && tok.length >= 5) {
          score = Math.max(score, 56);
          reason = `Matched distinctive keyword "${tok}"`;
        }
      }
    }

    if (score < 50) continue;

    // Tiebreakers: rep owns deal (+8), active non-closed deal (+4).
    const ownerLow = String(deal.owner ?? "")
      .trim()
      .toLowerCase();
    if (ownerLow && repIds.has(ownerLow)) score += 8;
    if (!deal.closedStatus) score += 4;

    if (!best || score > best.score) {
      best = { dealId: deal.id, company: deal.company, score, reason };
    }
  }

  return best;
}

/**
 * Validates that a Meta media download URL points to a trusted Meta HTTPS CDN host
 * to prevent SSRF or Bearer token exfiltration.
 */
export function isTrustedMetaMediaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl ?? "").trim());
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== "443") return false;
    const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
    if (!host) return false;
    const allowedBases = ["fbsbx.com", "facebook.com", "whatsapp.net", "fbcdn.net"];
    return allowedBases.some((base) => host === base || host.endsWith("." + base));
  } catch {
    return false;
  }
}

/**
 * Parses incoming Meta WhatsApp Cloud API webhook payloads into normalized message items.
 * Extracts audio/voice notes, text notes, and media captions; ignores status receipts.
 */
export function parseMetaWebhookPayload(payload: unknown): ParsedWhatsAppMessage[] {
  if (!payload || typeof payload !== "object") return [];
  const root = payload as Record<string, unknown>;
  const entries = Array.isArray(root["entry"]) ? root["entry"] : [];
  const messages: ParsedWhatsAppMessage[] = [];

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const changes = Array.isArray((entry as Record<string, unknown>)["changes"])
      ? ((entry as Record<string, unknown>)["changes"] as unknown[])
      : [];

    for (const change of changes) {
      if (!change || typeof change !== "object") continue;
      const changeObj = change as Record<string, unknown>;
      const value = changeObj["value"];
      if (!value || typeof value !== "object") continue;
      const valObj = value as Record<string, unknown>;
      const rawMessages = Array.isArray(valObj["messages"]) ? valObj["messages"] : [];
      if (rawMessages.length === 0) continue;

      const metaObj =
        valObj["metadata"] && typeof valObj["metadata"] === "object"
          ? (valObj["metadata"] as Record<string, unknown>)
          : {};
      const phoneNumberId = String(metaObj["phone_number_id"] ?? "").trim();
      const displayPhoneNumber = String(metaObj["display_phone_number"] ?? "").trim();

      const contactNames = new Map<string, string>();
      const rawContacts = Array.isArray(valObj["contacts"]) ? valObj["contacts"] : [];
      for (const ct of rawContacts) {
        if (!ct || typeof ct !== "object") continue;
        const ctObj = ct as Record<string, unknown>;
        const waId = normalizeWhatsAppPhone(String(ctObj["wa_id"] ?? ""));
        const profile =
          ctObj["profile"] && typeof ctObj["profile"] === "object"
            ? (ctObj["profile"] as Record<string, unknown>)
            : null;
        const name = String(profile?.["name"] ?? "").trim();
        if (waId && name) contactNames.set(waId, name);
      }

      for (const rawMsg of rawMessages) {
        if (!rawMsg || typeof rawMsg !== "object") continue;
        const msg = rawMsg as Record<string, unknown>;
        const id = String(msg["id"] ?? "").trim();
        const from = String(msg["from"] ?? "").trim();
        const msgType = String(msg["type"] ?? "")
          .trim()
          .toLowerCase();
        const timestamp = String(msg["timestamp"] ?? "").trim();
        if (!id || !from) continue;

        const normFrom = normalizeWhatsAppPhone(from);
        const senderName = (normFrom && contactNames.get(normFrom)) || "";
        const ctx =
          msg["context"] && typeof msg["context"] === "object"
            ? (msg["context"] as Record<string, unknown>)
            : null;
        const forwarded = Boolean(ctx?.["forwarded"] || ctx?.["frequently_forwarded"]);

        if (msgType === "audio") {
          const audioObj =
            msg["audio"] && typeof msg["audio"] === "object"
              ? (msg["audio"] as Record<string, unknown>)
              : null;
          const mediaId = String(audioObj?.["id"] ?? "").trim();
          const mimeType = String(audioObj?.["mime_type"] ?? "audio/ogg").trim();
          if (!mediaId) continue;
          messages.push({
            id,
            from,
            senderName,
            timestamp,
            type: "audio",
            text: "",
            mediaId,
            mimeType,
            voice: Boolean(audioObj?.["voice"]),
            forwarded,
            phoneNumberId,
            displayPhoneNumber,
          });
        } else if (msgType === "text") {
          const textObj =
            msg["text"] && typeof msg["text"] === "object"
              ? (msg["text"] as Record<string, unknown>)
              : null;
          const body = String(textObj?.["body"] ?? "").trim();
          if (!body) continue;
          messages.push({
            id,
            from,
            senderName,
            timestamp,
            type: "text",
            text: body,
            mediaId: "",
            mimeType: "",
            voice: false,
            forwarded,
            phoneNumberId,
            displayPhoneNumber,
          });
        } else if (msgType === "document" || msgType === "image" || msgType === "video") {
          const mediaObj =
            msg[msgType] && typeof msg[msgType] === "object"
              ? (msg[msgType] as Record<string, unknown>)
              : null;
          const caption = String(mediaObj?.["caption"] ?? "").trim();
          if (!caption) continue;
          messages.push({
            id,
            from,
            senderName,
            timestamp,
            type: "caption",
            text: caption,
            mediaId: String(mediaObj?.["id"] ?? "").trim(),
            mimeType: String(mediaObj?.["mime_type"] ?? "").trim(),
            voice: false,
            forwarded,
            phoneNumberId,
            displayPhoneNumber,
          });
        }
      }
    }
  }

  return messages;
}
