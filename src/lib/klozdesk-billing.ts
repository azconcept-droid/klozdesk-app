import { z } from 'zod';

// Illustrative investor-demo catalog only. Never grants paid entitlements.
export const demoPlans = [
  {id:'free',name:'Free demo',monthly:0,annual:0,features:['Core deal workflow','Evidence review & history','Team collaboration']},
  {id:'starter',name:'Starter',monthly:45000,annual:450000,features:['Core deal workflow','AI-assisted capture','Team collaboration']},
  {id:'growth',name:'Growth',monthly:120000,annual:1200000,features:['Everything in Starter','Advanced agent workflows','CRM connection options']},
] as const;
const plan = z.enum(['free','starter','growth']);
const cycle = z.enum(['monthly','annual']);
export const demoInvoiceSchema = z.object({id:z.uuid(),createdAt:z.iso.datetime(),plan,cycle,amount:z.number().nonnegative(),currency:z.literal('NGN'),kind:z.literal('demo')}).strict();
export const subscriptionDemoSchema = z.object({mode:z.literal('demo'),plan,cycle,status:z.enum(['active','cancelled']),paymentMethod:z.enum(['none','demo_card']),invoices:z.array(demoInvoiceSchema).max(100)}).strict();
export const defaultSubscriptionDemo = () => subscriptionDemoSchema.parse({mode:'demo',plan:'free',cycle:'monthly',status:'active',paymentMethod:'none',invoices:[]});
export const billingCommandSchema = z.discriminatedUnion('action',[
  z.object({action:z.literal('contact'),workspaceId:z.uuid(),revision:z.number().int().nonnegative(),name:z.string().trim().min(1).max(100),email:z.email().max(254)}).strict(),
  z.object({action:z.literal('subscribe'),workspaceId:z.uuid(),revision:z.number().int().nonnegative(),plan,cycle}).strict(),
  z.object({action:z.literal('cancel'),workspaceId:z.uuid(),revision:z.number().int().nonnegative()}).strict(),
  z.object({action:z.literal('paymentMethod'),workspaceId:z.uuid(),revision:z.number().int().nonnegative(),method:z.enum(['none','demo_card'])}).strict(),
]);
export function demoAmount(planId:z.infer<typeof plan>,period:z.infer<typeof cycle>) {
  const item=demoPlans.find(item=>item.id===planId);
  return item?.[period] ?? 0;
}
// Re-price historical demo invoices only; never FX-convert real payments.
export function normalizeSubscriptionDemo(value:unknown) {
  const legacy=subscriptionDemoSchema.extend({invoices:z.array(demoInvoiceSchema.extend({currency:z.enum(['USD','NGN'])})).max(100)}).parse(value);
  return subscriptionDemoSchema.parse({...legacy,invoices:legacy.invoices.map(invoice=>invoice.currency==='USD'?{...invoice,currency:'NGN',amount:demoAmount(invoice.plan,invoice.cycle)}:invoice)});
}
export function changeSubscriptionDemo(value:unknown,command:z.infer<typeof billingCommandSchema>,id:string,now:string) {
  const current=normalizeSubscriptionDemo(value);
  if(command.action==='contact')return current;
  if(command.action==='cancel')return {...current,status:'cancelled' as const};
  if(command.action==='paymentMethod')return {...current,paymentMethod:command.method};
  if(current.plan===command.plan && current.cycle===command.cycle && current.status==='active')throw new Error('This demo subscription is already active.');
  if(command.plan!=='free' && current.paymentMethod!=='demo_card')throw new Error('Add the sample payment method before simulating a subscription.');
  if(command.plan!=='free' && current.invoices.length>=100)throw new Error('The demo invoice history is full.');
  return subscriptionDemoSchema.parse({...current,plan:command.plan,cycle:command.cycle,status:'active',invoices:command.plan==='free'?current.invoices:[{id,createdAt:now,plan:command.plan,cycle:command.cycle,amount:demoAmount(command.plan,command.cycle),currency:'NGN',kind:'demo'},...current.invoices]});
}