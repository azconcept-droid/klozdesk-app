import { apiFetch } from "./api";

export type SupportMessage = {
  id: string;
  role: "user" | "assistant";
  parts: Array<
    | { type: "text"; text: string }
    | { type: "tool-human_support"; toolCallId: string; state: "output-available"; input: { reason: string }; output: { status: "draft"; recipient: string } }
  >;
};
export type SupportThreadSummary = { id: string; title: string; status: string; updated_at: string };
export type SupportThread = SupportThreadSummary & { messages: SupportMessage[]; active_run: string | null };
export type SupportHub = { signedIn: boolean; threads: SupportThreadSummary[] };

export async function getSupportHub() {
  return apiFetch<SupportHub>("/api/support/threads");
}
export async function createSupportThread() {
  return apiFetch<{ id: string }>("/api/support/threads", { method: "POST" });
}
export async function getSupportThread(id: string) {
  return apiFetch<SupportThread>(`/api/support/threads/${encodeURIComponent(id)}`);
}
export async function updateSupportThread(id: string, action: "handoff" | "resolve" | "reopen" | "delete") {
  return apiFetch<{ ok: true }>(`/api/support/threads/${encodeURIComponent(id)}/action`, { method: "POST", body: JSON.stringify({ action }) });
}
export function supportText(message: SupportMessage) {
  return message.parts.map((p) => p.type === "text" ? p.text : p.type === "tool-human_support" ? "[Human support escalation draft prepared, not delivered.]" : "").join("\n");
}
export function supportTranscript(messages: SupportMessage[]) {
  return messages.map((m) => `${m.role === "user" ? "You" : "Klozdesk support"}: ${supportText(m)}`).join("\n\n");
}
export function supportMailto(title: string, messages: SupportMessage[]) {
  return `mailto:support@klozdesk.com?subject=${encodeURIComponent(`Klozdesk support: ${title}`)}&body=${encodeURIComponent(supportTranscript(messages).slice(0, 12000))}`;
}
