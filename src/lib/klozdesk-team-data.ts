import { z } from 'zod';

export const workspaceIdSchema = z.uuid();
export function parseInviteEmails(value: string) {
  const tokens = [...new Set(value.toLowerCase().split(/[\s,;]+/).map(s => s.trim()).filter(Boolean))];
  return { emails: tokens.filter(s => z.email().max(254).safeParse(s).success), invalid: tokens.filter(s => !z.email().max(254).safeParse(s).success) };
}
export const teamCommandSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('invite_batch'), workspaceId: workspaceIdSchema, emails: z.array(z.email().max(254).transform(value => value.toLowerCase())).min(1).max(25).refine(values => new Set(values).size === values.length, 'Remove duplicate emails'), role: z.enum(['sales_rep', 'manager', 'finance', 'field_rep', 'tech_lead', 'rep']) }),
  z.object({ action: z.literal('accept_inbox'), invitationId: z.uuid() }),
  z.object({ action: z.literal('decline_inbox'), invitationId: z.uuid() }),
  z.object({ action: z.literal('invite'), workspaceId: workspaceIdSchema, email: z.email().max(254).transform(value => value.trim().toLowerCase()), role: z.enum(['sales_rep', 'manager', 'finance', 'field_rep', 'tech_lead', 'rep']) }),
  z.object({ action: z.literal('accept'), code: z.string().regex(/^[a-f0-9]{64}$/) }),
  z.object({ action: z.literal('remove'), workspaceId: workspaceIdSchema, userId: z.uuid() }),
  z.object({ action: z.literal('revoke'), workspaceId: workspaceIdSchema, invitationId: z.uuid() }),
]);