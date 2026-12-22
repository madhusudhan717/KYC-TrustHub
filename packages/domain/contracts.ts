/** Phase 1 API design; no personal values appear on the shared ledger. */
export type Role = 'CUSTOMER' | 'BANK_OFFICER' | 'ADMIN' | 'AUDITOR';
export type CredentialState = 'ACTIVE' | 'REVOKED' | 'SUPERSEDED' | 'EXPIRED';
export type ConsentState = 'PENDING' | 'GRANTED' | 'DENIED' | 'REVOKED' | 'EXPIRED' | 'SUPERSEDED';
export type Purpose = 'AGE_ELIGIBILITY' | 'ACCOUNT_ONBOARDING' | 'CREDIT_SANDBOX';
export interface AccessRequest {
  id: string; requestingInstitutionId: string; subjectReference: string;
  purpose: Purpose; requestedClaims: string[]; policyVersion: number;
  requestedValiditySeconds: number;
}
export interface ConsentGrant {
  id: string; requestId: string; institutionId: string; credentialReference: string;
  credentialVersion: number; allowedClaims: string[];
  expiresAt: string; maxUses: number; status: ConsentState;
}
export interface LedgerAnchor {
  reference: string; commitment: string; issuerMsp: string;
  type: 'CREDENTIAL_STATUS' | 'CONSENT_STATE' | 'AUDIT_BATCH';
}
export interface DisclosureReceipt {
  id: string; grantReference: string; transactionId: string;
  committed: boolean; issuedAt: string;
}
