import { z } from 'zod';

export const AGENT_KEYS = ['intake', 'extract', 'followup', 'outreach'] as const;
export const workspaceSettingsSchema = z.object({
  agents: z.object({ intake:z.boolean(), extract:z.boolean(), followup:z.boolean(), outreach:z.boolean() }).strict(),
  retentionDays: z.union([z.literal(0), z.literal(30), z.literal(90), z.literal(365)]),
}).strict();
export const defaultSettings = () => ({agents:{intake:true,extract:true,followup:true,outreach:true},retentionDays:0 as 0|30|90|365});
const avatarDataUrlSchema = z
  .string()
  .max(65000)
  .refine(
    (v) => v === '' || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
    'Upload a PNG, JPEG, or WebP image.',
  );
const journeySchema = z.object({
  step:z.enum(['welcome','role','company','goal','sample','decision','channels','conversation','plan','ready','done']),
  channel:z.enum(['whatsapp','gmail','outlook','hubspot','salesforce','manual']).optional(),
  source:z.string().max(100).optional(),
  focus:z.enum(['owner','manager','rep','finance']).optional(),
  goal:z.enum(['team','deals','review','capture','deal','integrations']).optional(),
  next:z.enum(['team','deals','review','capture','deal','integrations','later']).optional(),
  name:z.string().max(100).optional(),
  size:z.enum(['Just me','2–5','6–20','21+']).optional(),
  industry:z.string().max(60).optional(),
  currency:z.enum(['NGN','USD','GBP','EUR']).optional(),
}).strict();
const practiceEntrySchema = z.object({
  journey: journeySchema.optional(),
  completed: z.number().int().min(0).max(3),
  hidden: z.boolean(),
  seen: z.boolean(),
  live: z.array(z.string().min(1).max(40)).max(20),
}).strict();
export const personalSettingsSchema = z.object({
  notifications:z.object({
    approvals:z.boolean(),
    followups:z.boolean(),
    agentErrors:z.boolean(),
    payments:z.boolean().optional(),
    closures:z.boolean().optional(),
    opsHandover:z.boolean().optional(),
  }).strict(),
  practice:z.record(z.string().min(1).max(120), practiceEntrySchema).optional(),
}).strict();
export const defaultPersonal = (): z.infer<typeof personalSettingsSchema> => ({notifications:{approvals:true,followups:true,agentErrors:true}});
export const settingsCommandSchema = z.discriminatedUnion('action', [
  z.object({action:z.literal('save'),workspaceId:z.uuid(),revision:z.number().int().nonnegative(),name:z.string().trim().min(1).max(100),settings:workspaceSettingsSchema}).strict(),
  z.object({action:z.literal('cleanup'),workspaceId:z.uuid(),revision:z.number().int().nonnegative()}).strict(),
  z.object({action:z.literal('deleteRecords'),workspaceId:z.uuid(),revision:z.number().int().nonnegative(),confirmation:z.literal('DELETE'),password:z.string().min(1).max(256)}).strict(),
]);
export const accountCommandSchema = z.discriminatedUnion('action',[
  z.object({
    action:z.literal('profile'),
    name:z.string().trim().min(1).max(100),
    jobTitle:z.string().trim().max(80).optional(),
    branch:z.string().trim().max(80).optional(),
    phone:z.string().trim().max(40).optional(),
    avatar:avatarDataUrlSchema.optional(),
  }).strict(),
  z.object({action:z.literal('preferences'),preferences:personalSettingsSchema}).strict(),
  z.object({action:z.literal('password'),currentPassword:z.string().min(1).max(256),password:z.string().min(8).max(256)}).strict(),
  z.object({action:z.literal('signOutOthers')}).strict(),
  z.object({action:z.literal('deleteAccount'),confirmation:z.literal('DELETE MY ACCOUNT'),password:z.string().min(1).max(256),deleteOwnedWorkspace:z.literal(true),revision:z.number().int().nonnegative()}).strict(),
]);
export function agentEnabled(settings:unknown,key:typeof AGENT_KEYS[number]) {
  const parsed=workspaceSettingsSchema.safeParse(settings);
  return parsed.success ? parsed.data.agents[key] : true;
}
export function personalOf(value:unknown) { const p=personalSettingsSchema.safeParse(value);return p.success ? p.data : defaultPersonal(); }
export function checkAgentSave(settings:unknown,old:{proposals?:{id?:string;origin?:string}[];outbound?:unknown[]},next:{proposals?:{id?:string;origin?:string}[];outbound?:unknown[]}) {
  if(!agentEnabled(settings,'extract') && (next.proposals || []).some(p=>p.origin==='ai' && !(old.proposals || []).some(o=>o.id===p.id)))return 'Extraction is paused by the workspace owner. Remove AI suggestions or ask the owner to resume it.';
  if(!agentEnabled(settings,'outreach') && (next.outbound || []).length>(old.outbound || []).length)return 'Outreach is paused by the workspace owner.';
  return '';
}
export function notificationItems(state:Record<string,unknown>, pending:Record<string,unknown>[], tasks:Record<string,unknown>[], runs:Record<string,unknown>[]) {
  const prefs=personalOf(state['personalSettings']).notifications;
  return [
    ...(prefs.approvals ? pending.map(p=>({kind:'approval',id:p['id']})) : []),
    ...(prefs.followups ? tasks.filter(t=>t['kind']==='Overdue'||t['kind']==='Next action').map(t=>({kind:'followup',id:t['id']})) : []),
    ...(prefs.agentErrors ? runs.filter(r=>r['status']==='attention' && r['agent']!=='followup').map(r=>({kind:'agent',id:r['id']})) : []),
    ...(prefs.agentErrors && state['ingestError'] ? [{kind:'error',id:'intake'}] : []),
    ...(prefs.agentErrors && state['captureError'] ? [{kind:'error',id:'capture'}] : []),
    ...(prefs.agentErrors && state['agentError'] ? [{kind:'error',id:'agent'}] : []),
    ...(state['saveError'] || state['saveConflict'] ? [{kind:'conflict',id:'save'}] : []),
  ];
}