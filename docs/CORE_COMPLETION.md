# Core completion: synthetic academic prototype

This upgrade targets five remaining roadmap gates: KYC document vault, reusable credential holder binding, Privacy Firewall rule versions, credential synchronization notices, and OCR correction. Advanced fraud rules, privacy overhead benchmarking, true predicate ZKP and AI analyst/model evaluation are explicitly unchanged.

## Browser workflow

1. Customer opens Document vault, uploads a synthetic PNG/JPEG with Tesseract OCR or adds a sample. Extracted text can be corrected (max 4,000 characters, explicit synthetic confirmation); original OCR remains until retention purge. Pending submitted evidence cannot be corrected.
2. Customer controls retention (default 30 days, range 1?365 days from creation), downloads only their own unexpired documents, or expressly confirms irreversible purge. Expired contents and extracted/corrected text are removed on startup, authenticated requests and the 15-minute sweep; tombstone and audit event remain. Expired evidence cannot be approved. This is logical deletion of current encrypted state, not guaranteed erasure from WAL/backups/old snapshots.
3. Click Submit KYC application. Browser generates/stores a non-exportable P-256 private signing CryptoKey in IndexedDB and sends only sanitized public JWK. Issuer reviews and approves. Credential includes issuer-signed cnf.jwk.
4. Bank creates a purpose-limited request; customer approves subset. Bank creates two-minute QR challenge. Customer opens Permissions in original holder browser, refreshes challenges, opens Sign presentation, reviews exact permitted claims, then selects Sign on this device. Browser signs an ES256 KB-JWT with non-exportable key. Verifier reopens the same challenge and redeems it once. This can be demonstrated by alternating accounts in the same browser without clearing site data, or using separate authenticated sessions and the original holder browser.
5. Admin edits purpose policies. Each new audited immutable revision checks expected current version. Requests bind a version into the salted Fabric scope commitment; grant/challenge/disclosure enforce intersection of requested revision and currently permitted claims. Removed claims fail closed; expanded policy does not silently broaden old permissions.
6. Issuance/replacement creates customer notice. Replacement also creates notices for banks with a current/previously consumed grant of the superseded credential; only recipient sees/marks it read. No claim values or new credential reference go to banks through notices. Ledger status rejects old grants on replacement.

This is an RFC 9901-oriented application profile using JOSE and WebCrypto, not certified SD-JWT VC interoperability. It includes issuer signature, salted SHA-256 digest disclosures, cnf.jwk, compact SD-JWT+KB, ES256 signature, nonce, audience, iat freshness, sd_hash of exact selected SD-JWT, role, grant, active credential and one-time challenge checks. All newly issued API credentials require a public device key. Issuer-generated demo claims and centralized issuer/trust policy remain. Educational server-held Schnorr proof is a separate teaching artifact and still not a private predicate proof.

Device signing key is not exportable by WebCrypto and never uploaded. Browser profile/site-data loss loses device key (no wallet recovery). Reissue on an authorized holder device. Existing credentials issued before upgrade display LEGACY. Existing legacy granted requests remain usable with explicitly labeled LEGACY proof until expiry/use/revocation; new requests require device-key reissue. Old pending applications can be safely superseded during resubmission. Legacy compatibility does not constitute independent holder binding.

## Live API changes (prefix /api/v1)

Existing cookie session; POST requires CSRF; server resolves role and organization, IDs must be owned/scoped.

| Method | Route | Actor / payload |
|---|---|---|
| POST | /applications | customer; {holderJwk: public EC P-256 JWK}; required for new credentials |
| GET | /documents/:id/download | owner only; bounded base64 data and MIME |
| POST | /documents/:id/retention | owner; {days: 1..365, confirm: true only when immediate expiry intended} |
| POST | /documents/:id/purge | owner; {confirm:true}; delete current contents |
| POST | /documents/:id/correct | owner; {text,synthetic:true}; OCR image, not pending review |
| GET | /policies/history | admin/auditor |
| POST | /policies | admin; {expectedVersion,purpose,claims}; immutable revision |
| GET | /requests/:id/presentation-input | customer subject; exact permitted SD-JWT, nonce, audience, expiry, public JWK |
| POST | /requests/:id/present | customer subject; {nonce,kb}; validate/hold signed KB-JWT for challenge |
| POST | /requests/:id/disclose | bank org; {nonce}; fail closed without valid KB-JWT on device-bound credential |
| POST | /notifications/:id/read | recipient only; idempotent read receipt |
| GET | /state | scoped records/notifications and current policy; no raw document bytes or private signing keys |

## Upgrade and verification

No smart-contract source change, Fabric network reset, chaincode sequence upgrade, external service or paid dependency required. Existing v1-grant scope commitment calculation is unchanged; new grants use v2 scope including policy revision. State migrations initialize missing policy history (v1), notifications (on issuance), and expiry for legacy unexpired documents (30 days from first migration). Existing credentials, grants, keys, audit hashes and Fabric ledger remain intact. Never overwrite deployed STORE_KEY.

Run npm run build and npm test; tests/core-completion.test.mjs covers positive/negative checks, legacy state, retention, cross-customer isolation, wrong holder key/nonce/hash/audience, policy versions and scoped notice reads. With Tesseract available it tests real OCR correction. tests/live_browser.py exercises the UI including independent browser-held proof. Updated Fabric and Docker acceptance scripts use ephemeral independent synthetic holder keys; run against fresh isolated designated test deployments only. Verify deployed upgraded code separately before claiming live upgrade.

### Observed feature-branch tests

- Windows Node 24.19.0: npm run build succeeded for domain, API, web. npm test: 10/10 passed. Native Windows OCR test emitted a Tesseract-unavailable diagnostic.
- Actual headless Chrome via Playwright: passed UI login, encrypted sample download, retention settings, customer notification mark-read, admin policy revision/history, issuer approval, customer consent and browser-held KB-JWT, QR challenge, disclosure and use exhaustion, and mobile overview layout.
- Disposable read-only, network-none Linux Docker container with the trusted prebuilt application runtime image and Tesseract, mounting only updated compiled API and source tests: tests/core-completion.test.mjs 3/3 passed including real Tesseract synthetic OCR, correction, expiry, and encrypted legacy-state migration. Existing Fabric containers did not change.
- No updated Fabric deployment executed from this feature branch; existing earlier verified cloud and laptop deployments remain unchanged. Updated acceptance scripts are ready for a fresh isolated Fabric deployment.

References: IETF [RFC 9901](https://www.rfc-editor.org/rfc/rfc9901.html), especially 4.1.2, 4.3 and 7.3; [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html); W3C [Web Cryptography API](https://www.w3.org/TR/WebCryptoAPI/).

Never upload real KYC records. Academic prototype only; not production banking, formal interoperability or security certification.


### Observed online update (22 December 2026)

- Reviewed feature commit 948aad1 and backup/upgrade helper published to main.
- On the existing free Codespace, created and verified encrypted PostgreSQL dump before replacing only the API container. Existing environment, identities, database volume and Fabric network were preserved.
- Updated Docker API image built successfully. Private HTTPS /ready independently returned FABRIC, postgres-encrypted-state, connected, syntheticOnly=true; /health returned status=ok. Deployed live.js SHA-256 matched source.
- No new mutating Fabric acceptance run against the populated demo; fresh isolated acceptance fixture is included. Earlier Fabric receipt acceptance remains verified by the existing report.
- GitHub spending cap remains zero; only application port 4111 forwarded, no public access change.
