import { canDecide, checkSave, policyOf, releaseChecks, releasePolicyOf, type Role } from './klozdesk-rules';
import { accountCommandSchema, defaultPersonal, personalSettingsSchema } from './klozdesk-settings';
import { planHandover } from './klozdesk-pillars';

type AnyObj = Record<string, unknown>;

describe('Dec 21+ domain sync', () => {
  it('exposes release policy and receipt guardrail in policyOf', () => {
    const p = policyOf({ policy: { signoffAmount: 10_000_000, releasePolicy: 'invoice-on-credit', requireReceiptForVerification: true } });
    expect(p.releasePolicy).toBe('invoice-on-credit');
    expect(p.requireReceiptForVerification).toBe(true);
    expect(policyOf({ policy: { signoffAmount: 10_000_000, releasePolicy: 'invalid' } }).releasePolicy).toBeUndefined();
  });

  it('enforces deposit-before-work release checks and checklist', () => {
    const state = { policy: { releasePolicy: 'deposit-before-work' } } as unknown as AnyObj;
    const deal = { id: 'd1', closedStatus: 'open', paymentMilestones: [] } as unknown as AnyObj;
    const reasons = releaseChecks(state as never, deal as never);
    expect(reasons).toContain('Commercial win pending');
    expect(reasons.some((r: string) => r.includes('deposit-before-work'))).toBe(true);
    expect(releasePolicyOf(state as never)).toBe('deposit-before-work');
    expect(releasePolicyOf(state as never, { releasePolicy: 'no-payment-required' } as never)).toBe('no-payment-required');
  });

  it('blocks milestone verification without a receipt when requireReceiptForVerification is enabled', () => {
    const milestone = { id: 'm1', label: 'Deposit', amount: 500000, status: 'claimed', bankRef: 'BNK-1', note: 'INV-1' };
    const oldData = { policy: { requireReceiptForVerification: true }, workspaceDeals: [{ id: 'd1', company: 'Acme', paymentMilestones: [milestone] }] };
    const withoutReceipt = {
      ...oldData,
      workspaceDeals: [{ id: 'd1', company: 'Acme', paymentMilestones: [{ ...milestone, status: 'verified' }] }],
    };
    expect(checkSave('finance', oldData as never, withoutReceipt as never)).toBe('Attach a payment receipt before verifying this milestone.');
    const withReceipt = {
      ...withoutReceipt,
      workspaceDeals: [{ id: 'd1', company: 'Acme', paymentMilestones: [{ ...milestone, status: 'verified', receiptData: 'data:application/pdf;base64,AAAA', receiptName: 'receipt.pdf' }] }],
    };
    expect(checkSave('finance', oldData as never, withReceipt as never)).toBe('');
  });

  it('restricts unallocated property holds to managers/owners and validates hold fields', () => {
    const until = new Date(Date.now() + 3600_000).toISOString();
    const res = { estate: 'Estate A', block: 'B1', unit: 'U1', until, deposit: 50000, clearance: 'Title verified' };
    const oldData = { workspaceDeals: [{ id: 'd1', company: 'Acme' }] };
    const next = { workspaceDeals: [{ id: 'd1', company: 'Acme', reservation: res }] };
    expect(checkSave('sales_rep' as Role, oldData as never, next as never)).toBe('Only a manager can change an unallocated hold.');
    expect(checkSave('manager' as Role, oldData as never, next as never)).toBe('');
  });

  it('validates practice progress in personal settings', () => {
    const ok = personalSettingsSchema.safeParse({ notifications: { approvals: true, followups: true, agentErrors: true }, practice: { 'ws1:rep': { completed: 2, hidden: false, seen: true, live: ['capture'] } } });
    expect(ok.success).toBe(true);
    const bad = personalSettingsSchema.safeParse({ notifications: { approvals: true, followups: true, agentErrors: true }, practice: { 'ws1:rep': { completed: 5, hidden: false, seen: true, live: [] } } });
    expect(bad.success).toBe(false);
  });

  it('only reassigns next action owner on handover when it matches the deal owner', () => {
    const res = planHandover({
      workspaceDeals: [{ id: 'd1', owner: 'Old Owner' }, { id: 'd2', owner: 'Someone Else' }],
      reviewedFields: { 'd1:next action owner': 'Old Owner', 'd2:next action owner': 'Task Assignee' },
    } as never, {
      dealIds: ['d1', 'd2'],
      toOwner: 'New Owner',
      actor: 'Manager',
      role: 'manager',
      now: '2026-12-22T10:00:00.000Z',
    }) as unknown as { reviewedFields: Record<string, string> };
    expect(res.reviewedFields['d1:next action owner']).toBe('New Owner');
    expect(res.reviewedFields['d2:next action owner']).toBe('Task Assignee');
  });

  it('round-trips first-run journey preferences and rejects unsupported steps or role changes', () => {
    const command = (journey: unknown) => ({
      action: 'preferences',
      preferences: {
        ...defaultPersonal(),
        practice: { 'workspace:finance': { completed: 0, seen: false, hidden: false, live: [], journey } },
      },
    });
    const draft = { step: 'plan', focus: 'finance', goal: 'review', next: 'later' };
    expect(accountCommandSchema.parse(command(draft))).toEqual(command(draft));
    expect(accountCommandSchema.safeParse(command({ step: 'unknown' })).success).toBe(false);
    expect(accountCommandSchema.safeParse(command({ step: 'goal', role: 'owner' })).success).toBe(false);
  });

  it('enforces FX-aware sign-off guardrails and owner-only FX rate edits', () => {
    const ctx = { policy: policyOf({}), fieldDefs: [] };
    const accept = (value: string, currency?: string) => ({ field: 'amount', decision: 'accepted', value, currency });
    expect(canDecide('sales_rep' as Role, accept('$65,000'), ctx)).toContain('need manager sign-off');
    expect(canDecide('manager', accept('$65,000'), ctx)).toBe('');
    const reason = canDecide('sales_rep' as Role, accept('$25,000,000'), ctx);
    expect(reason).toContain('NGN 50,000,000');
    expect(reason).toContain('approx. $31,250 at ₦1,600/USD');
    const fxCtx = { policy: policyOf({ policy: { signoffAmount: 50_000_000, fxRates: { USD: 2000 } } }) };
    expect(canDecide('sales_rep' as Role, accept('$25,000'), fxCtx)).toContain('need manager sign-off');
    expect(canDecide('manager', accept('$25,000'), fxCtx)).toBe('');
    expect(checkSave('manager', { policy: { signoffAmount: 50_000_000 } }, { policy: { signoffAmount: 50_000_000, fxRates: { USD: 2000 } } })).not.toBe('');
    expect(checkSave('owner', { policy: { signoffAmount: 50_000_000 } }, { policy: { signoffAmount: 50_000_000, fxRates: { USD: 2000 } } })).toBe('');
  });

  it('blocks rep roles from reviewing another teammate’s owned deal or task', () => {
    const base = {
      workspaceDeals: [{ id: 'd-rep-b', ownerId: 'user-rep-b', owner: 'Tunde' }],
      reviewedFields: {},
      reviewHistory: [],
    };
    const rejectAttempt = {
      ...base,
      reviewHistory: [{ id: 'h1', dealId: 'd-rep-b', field: 'next action', decision: 'rejected', value: 'Call buyer' }],
    };
    for (const role of ['sales_rep', 'field_rep', 'tech_lead'] as Role[]) {
      expect(checkSave(role, base, rejectAttempt, 'user-rep-a')).toContain("another teammate's deal");
      expect(checkSave(role, base, rejectAttempt, 'user-rep-b')).toBe('');
    }
    expect(checkSave('manager', base, rejectAttempt, 'user-mgr')).toBe('');
    const taskAttempt = {
      ...base,
      workspaceDeals: [{ id: 'd-rep-b', taskOwners: { h1: { ownerId: 'user-rep-b' } } }],
      reviewHistory: [{ id: 'h1', dealId: 'd-rep-b', field: 'next action', decision: 'rejected', value: 'Call buyer' }],
    };
    expect(checkSave('sales_rep', base, taskAttempt, 'user-rep-a')).toContain("another teammate's deal");
  });

  it('restricts Finance to money fields and payment verification', () => {
    const base = { workspaceDeals: [{ id: 'd1', currency: 'NGN' }], reviewedFields: {}, reviewHistory: [] };
    const rejectSalesField = {
      ...base,
      reviewHistory: [{ id: 'h-sales', dealId: 'd1', field: 'next action', decision: 'rejected', value: 'Call buyer' }],
    };
    const rejectMoneyField = {
      ...base,
      reviewHistory: [{ id: 'h-money', dealId: 'd1', field: 'amount', decision: 'rejected', value: '10000000' }],
    };
    expect(checkSave('finance', base, rejectSalesField, 'user-fin')).toContain('money fields');
    expect(checkSave('finance', base, rejectMoneyField, 'user-fin')).toBe('');
  });
});
