import { z } from 'zod';
import { validateWebhookUrlSync } from './klozdesk-erp';

const id = z.string().min(1).max(200);
const text = z.string().max(20000);
const capture = z.object({id,dealId:id,text,consent:z.literal(true)}).passthrough();
const proposal = z.object({id,dealId:id,sourceId:id,field:z.string().min(1).max(100),previous:text,edited:text,sourceText:text,status:z.enum(['pending','accepted','rejected','unknown'])}).passthrough();
const history = z.object({id,dealId:id,field:z.string().max(100),decision:z.enum(['accepted','rejected','unknown','completed']),actor:z.string().max(500),when:z.string().max(100)}).passthrough();
const handover = z.object({
  fromName:z.string().max(200),
  toName:z.string().max(200),
  at:z.string().max(100),
  reason:z.string().max(500),
  acknowledgedAt:z.string().max(100).optional(),
}).strict();
export const RECEIPT_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;
export const RECEIPT_MAX_DATA_URL_CHARS = 320_000;
export const RECEIPT_DATA_URL_RE =
  /^data:(image\/(?:png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/;

const paymentMilestone = z
  .object({
    id,
    label: z.string().trim().min(1).max(200),
    amount: z.number().finite().min(0).max(1e12),
    status: z.enum(['scheduled', 'claimed', 'verified']),
    note: z.string().max(1000).optional(),
    bankRef: z.string().trim().min(1).max(200).optional(),
    claimedBy: z.string().max(500).optional(),
    claimedAt: z.string().max(100).optional(),
    verifiedBy: z.string().max(500).optional(),
    verifiedAt: z.string().max(100).optional(),
    receiptName: z.string().trim().min(1).max(180).optional(),
    receiptType: z.enum(RECEIPT_MIME_TYPES).optional(),
    receiptData: z
      .string()
      .max(RECEIPT_MAX_DATA_URL_CHARS, 'Receipt attachment exceeds maximum allowed size.')
      .regex(RECEIPT_DATA_URL_RE, 'Invalid receipt attachment format.')
      .optional(),
    receiptUploadedBy: z.string().max(500).optional(),
    receiptUploadedAt: z.string().max(100).optional(),
  })
  .passthrough()
  .superRefine((ms, ctx) => {
    const hasData = typeof ms.receiptData === 'string' && ms.receiptData.length > 0;
    const hasType = typeof ms.receiptType === 'string' && ms.receiptType.length > 0;
    const hasName = typeof ms.receiptName === 'string' && ms.receiptName.length > 0;
    const hasUploaderMeta =
      (typeof ms.receiptUploadedBy === 'string' && ms.receiptUploadedBy.length > 0) ||
      (typeof ms.receiptUploadedAt === 'string' && ms.receiptUploadedAt.length > 0);
    if (hasData) {
      if (!hasType) {
        ctx.addIssue({
          code: 'custom',
          path: ['receiptType'],
          message: 'Receipt MIME type is required when receipt data is present.',
        });
      } else if (!ms.receiptData!.startsWith(`data:${ms.receiptType};base64,`)) {
        ctx.addIssue({
          code: 'custom',
          path: ['receiptData'],
          message: 'Receipt data URL does not match receiptType.',
        });
      }
      if (!hasName) {
        ctx.addIssue({
          code: 'custom',
          path: ['receiptName'],
          message: 'Receipt file name is required when receipt data is present.',
        });
      }
    } else if (hasType || hasName || hasUploaderMeta) {
      ctx.addIssue({
        code: 'custom',
        path: ['receiptData'],
        message: 'Receipt data is required when receipt metadata is set.',
      });
    }
  });

const deal = z
  .object({
    id,
    company: z.string().trim().min(1).max(200),
    hq: z.string().trim().min(1).max(500),
    sample: z.literal(false),
    stage: z.enum(['Discovery', 'Qualified', 'Evaluation', 'Proposal', 'Committed']),
    value: z.number().finite().min(0).max(1e12),
    currency: z.enum(['NGN', 'USD', 'GBP', 'EUR']).optional(),
    product: z.string().max(2000),
    owner: z.string().max(500),
    handover: handover.optional(),
    reservation: z.object({
      estate: z.string().trim().min(1).max(100),
      block: z.string().trim().min(1).max(60),
      unit: z.string().trim().min(1).max(60),
      deposit: z.number().finite().positive().max(1e12),
      until: z.string().datetime({offset:true}),
      clearance: z.string().max(1000),
      heldBy: id,
    }).strict().nullish(),
    taskOwners: z.record(id,z.object({owner:z.string().min(1).max(500),ownerId:z.string().max(200)}).strict()).optional(),
    taskAcks: z.record(id,id).optional(),
    paymentMilestones: z.array(paymentMilestone).max(50).optional(),
    releasePolicy: z.enum(['deposit-before-work', 'invoice-on-credit', 'no-payment-required']).optional(),
    requiredDeposit: z.number().finite().min(0).max(1e12).optional(),
    creditTerms: z.string().max(500).optional(),
    parentDealId: id.optional(),
    cycleType: z.enum(['renewal', 'repeat_order', 'expansion']).optional(),
  })
  .passthrough();

const riskSnooze = z.object({
  dealId:id,
  signalType:z.enum(['unapproved_high_value','handoff_gap','silent_stall','handover_sla','overdue_commitment','citation_blindspot']),
  until:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason:z.string().trim().min(1).max(500),
  actor:z.string().max(500),
  createdAt:z.string().max(100),
}).strict();

const salesPlaybook = z.object({
  positioning:z.string().max(1500).optional(),
  pricingRules:z.string().max(1500).optional(),
  objections:z.string().max(2500).optional(),
  tone:z.string().max(600).optional(),
}).strict();

const outbound = z.object({id,dealId:id,to:z.string().max(320),subject:z.string().max(500),body:text,facts:z.array(z.object({field:z.string().max(100),value:text}).strict()).max(60),quoteRevision:z.number().int().positive().optional(),status:z.literal('copied'),actor:z.string().max(500),when:z.string().max(100)}).strict();

const fieldDef = z.object({key:z.string().trim().min(1).max(60).regex(/^[a-z0-9][a-z0-9 ()/&.-]*$/),label:z.string().trim().min(1).max(60).refine(v => !v.includes(':')),type:z.enum(['text','number','currency','date']),archived:z.boolean().optional()}).strict();

const workspaceBrand = z.object({
  logo:z.string().max(65000).refine(v => v === '' || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v), 'Invalid logo image.').optional(),
  defaultCurrency:z.enum(['NGN','USD','GBP','EUR']).optional(),
  branches:z.string().trim().max(240).optional(),
}).strict();

const fxRatesSchema = z.object({
  USD:z.number().finite().positive().max(1000000).optional(),
  GBP:z.number().finite().positive().max(1000000).optional(),
  EUR:z.number().finite().positive().max(1000000).optional(),
}).strict();

const erpWebhookDeliverySchema = z
  .object({
    at: z.string().max(100),
    event: z.enum(['milestone.verified', 'deal.won', 'webhook.test']),
    ok: z.boolean(),
    status: z.number().int().min(0).max(999),
    message: z.string().max(300).optional(),
  })
  .strict();

export const erpWebhookSchema = z
  .object({
    enabled: z.boolean(),
    url: z
      .string()
      .trim()
      .max(1000)
      .refine((v) => v === '' || validateWebhookUrlSync(v).ok, 'Webhook URL must be a valid public HTTPS endpoint.'),
    secret: z.string().max(256).optional(),
    events: z
      .object({
        milestoneVerified: z.boolean(),
        dealWon: z.boolean(),
      })
      .strict(),
    lastDelivery: erpWebhookDeliverySchema.optional(),
  })
  .strict();

export const workspaceDataSchema = z.object({
  onboarding:z.object({industry:z.enum(['Other','Software & Agencies','B2B SaaS','Professional services','Real estate','Logistics','Solar & EPC','Equipment supply','Manufacturing']),status:z.enum(['completed','skipped']),teamSize:z.enum(['Just me','2–5','6–20','21+']).optional(),challenge:z.string().trim().max(80).optional(),referralSource:z.string().trim().max(80).optional(),referralDetail:z.string().trim().max(240).optional()}).strict().optional(),
  captures:z.array(capture).max(10000),
  proposals:z.array(proposal).max(30000),
  reviewedFields:z.record(z.string().max(400),z.string().max(20000)),
  reviewHistory:z.array(history).max(30000),
  workspaceDeals:z.array(deal).max(1000).default([]),
  fieldDefs:z.array(fieldDef).max(40).optional(),
  outbound:z.array(outbound).max(5000).optional(),
  riskSnoozes:z.array(riskSnooze).max(2000).optional(),
  playbook:salesPlaybook.optional(),
  brand:workspaceBrand.optional(),
  policy:z.object({signoffAmount:z.number().finite().min(0).max(1e12),fxRates:fxRatesSchema.optional(),releasePolicy:z.enum(['deposit-before-work','invoice-on-credit','no-payment-required']).optional(),requireReceiptForVerification:z.boolean().optional()}).strict().optional(),
  erpWebhook:erpWebhookSchema.optional(),
}).superRefine((data,ctx) => {
  const unique = (rows: {id:string}[],path:string) => {
    if (new Set(rows.map(row => row.id)).size !== rows.length) ctx.addIssue({code:'custom',path:[path],message:'Duplicate record IDs.'});
  };
  unique(data.workspaceDeals,'workspaceDeals');
  data.workspaceDeals.forEach((d, idx) => {
    if (d.paymentMilestones && new Set(d.paymentMilestones.map(m => m.id)).size !== d.paymentMilestones.length) {
      ctx.addIssue({code:'custom',path:['workspaceDeals',idx,'paymentMilestones'],message:'Duplicate payment milestone IDs.'});
    }
  });
  unique(data.captures,'captures');
  unique(data.proposals,'proposals');
  unique(data.reviewHistory,'reviewHistory');
  if (data.outbound) unique(data.outbound,'outbound');
  if (data.fieldDefs && new Set(data.fieldDefs.map(f => f.key)).size !== data.fieldDefs.length) ctx.addIssue({code:'custom',path:['fieldDefs'],message:'Duplicate field keys.'});
});

export const workspaceRequestSchema = z.object({
  workspaceId:z.uuid().optional(),
  revision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),
  data:workspaceDataSchema,
});