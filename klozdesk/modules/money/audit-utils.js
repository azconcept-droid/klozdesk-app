//@ Shared labels and formatting for server-side /api/audit activity entries.
;const KD_AUDIT_LABELS = {
  LOGIN: 'Signed in', LOGIN_OAUTH: 'Signed in with SSO', LOGOUT: 'Signed out', REGISTER: 'Account created',
  PASSWORD_CHANGED: 'Password changed', PASSWORD_RESET: 'Password reset', PASSWORD_RESET_REQUEST: 'Password reset requested',
  SESSIONS_REVOKED: 'Other sessions signed out', ACCOUNT_DELETED: 'Account closed',
  WORKSPACE_SAVE: 'Workspace saved', WORKSPACE_SAVE_REJECTED: 'Workspace save rejected',
  BILLING_CONTACT_UPDATED: 'Billing contact updated', BILLING_PAYMENT_METHOD_UPDATED: 'Sample card updated',
  BILLING_SUBSCRIPTION_PREVIEWED: 'Demo plan updated', BILLING_SUBSCRIPTION_CANCELLED: 'Demo plan cancelled',
  BILLING_ACCESS_DENIED: 'Billing access denied', BILLING_REVISION_CONFLICT: 'Billing version conflict',
  BILLING_COMMAND_REJECTED: 'Billing change rejected',
  CREATE_USER: 'Team member added', UPDATE_USER: 'Team member updated', DEACTIVATE_USER: 'Team member deactivated',
  UPDATE_PROFILE: 'Profile updated', INVITE_MEMBER: 'Invitation sent', RESEND_INVITE: 'Invitation resent',
  REVOKE_INVITE: 'Invitation revoked', ACCEPT_INVITE: 'Invitation accepted', DECLINE_INVITE: 'Invitation declined',
  ACCEPT_INVITE_SSO: 'SSO invitation accepted', LINK_OAUTH_IDENTITY: 'SSO identity linked',
  INTAKE_KEY_CREATED: 'Intake key created', INTAKE_KEY_REVOKED: 'Intake key revoked',
  INTAKE_EVENT_CREATED: 'Intake item captured', INTAKE_EVENT_MARKED: 'Intake item marked',
  UPDATE_CONVERSATION: 'Conversation updated', UPDATE_CUSTOMER: 'Customer updated',
  AI_SUGGEST: 'AI suggestion generated', AMBIGUOUS_SENDER: 'Ambiguous sender flagged',
};
function KdAuditLabel(action) {
  const key = String(action || '');
  if (KD_AUDIT_LABELS[key]) return KD_AUDIT_LABELS[key];
  const words = key.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Activity recorded';
}
function KdAuditTone(action) {
  const key = String(action || '');
  if (/REJECTED|DENIED|CONFLICT|DEACTIVATE|DELETED|REVOKED|AMBIGUOUS/.test(key)) return 'danger';
  if (/BILLING|SUBSCRIPTION|PAYMENT/.test(key)) return 'violet';
  if (/LOGIN|REGISTER|INVITE|CREATE/.test(key)) return 'ok';
  if (/LOGOUT|SAVE|UPDATE/.test(key)) return 'neutral';
  return 'blue';
}
function KdAuditCategory(action) {
  const key = String(action || '');
  if (/^BILLING|WORKSPACE_SAVE|INVITE|CREATE_USER|UPDATE_USER|DEACTIVATE_USER/.test(key)) return 'approvals';
  if (/INTAKE|CONVERSATION|CUSTOMER|AI_SUGGEST/.test(key)) return 'deals';
  if (/LOGIN|LOGOUT|REGISTER|PASSWORD|ACCOUNT|SESSION/.test(key)) return 'agents';
  return 'all';
}
function KdAuditDetail(item) {
  const meta = item && item.metadata && typeof item.metadata === 'object' && !Array.isArray(item.metadata) ? item.metadata : {};
  const parts = [];
  for (const key of ['plan', 'cycle', 'amount', 'currency', 'status', 'provider', 'reason', 'role', 'revision', 'fields', 'sessionsRevoked', 'revokedCount', 'scope']) {
    const value = meta[key];
    if (value === undefined || value === null || value === '') continue;
    const text = Array.isArray(value) ? value.join(', ') : String(value);
    parts.push(key.replace(/([A-Z])/g, ' $1').toLowerCase() + ': ' + text);
  }
  return parts.join(' · ');
}
