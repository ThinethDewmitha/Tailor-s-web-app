# Sugandhi Tailors — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: No collection or document is readable/writable unless explicitly granted.
2. **PII Isolation**: `profiles/{userId}` (email, phone, address) is readable/writable strictly by `isOwner(userId)` or `isAdmin()`.
3. **RBAC Integrity**: Only verified `sugandhitailors@gmail.com` or trusted `admins/{uid}` documents grant admin privileges. Customers can NEVER self-promote `role` to `'admin'`.
4. **Measurement Ownership**: A customer may only read, create, or update their own `measurements` (`customerId == request.auth.uid`). Archived snapshots in `measurements/{id}/history` are append-only/immutable.
5. **Order Ownership & State Protection**: Customers create orders only with `customerId == request.auth.uid` and initial status `pending_quote`. Customers cannot alter `quotedPrice`, `discountAmount`, `finalPrice`, `paidAmount`, `assignedTailor`, or mark an order `completed`. Terminal orders (`completed`/`cancelled`) reject client edits except by admins.
6. **Immutable Audit & Price History**: `priceHistory` and `auditLogs` are admin-created and strictly immutable (no update/delete).
7. **Query-Enforced Lists**: Every `allow list` on customer-scoped collections enforces `resource.data.customerId == request.auth.uid || isAdmin()`.
8. **Strict Size & Key Validation**: All string fields have `.size()` upper bounds, and document IDs match `^[a-zA-Z0-9_-]+$`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Promotion (create)**: User creates `profiles/uid` with `role: "admin"`.
2. **Shadow Field Injection**: User updates `profiles/uid` adding `isVerifiedAdmin: true`.
3. **Email Spoofing**: Unverified token (`email_verified: false`) matching `sugandhitailors@gmail.com` attempts admin write.
4. **Cross-Customer PII Read**: Customer A reads `profiles/customerB`.
5. **Cross-Customer Measurement Read**: Customer A lists `measurements` without `where('customerId', '==', uid)`.
6. **Tampered Price on Order Create**: Customer submits order with `status: "completed"` or `paidAmount: 99999`.
7. **Customer Quote Manipulation**: Customer updates `orders/id` setting `finalPrice: 0`.
8. **Terminal State Overwrite**: Customer updates `orders/id` after `status == 'completed'`.
9. **Payment Self-Approval**: Customer creates `paymentProofs/id` with `status: "approved"`.
10. **Catalog Sabotage**: Customer deletes `fabrics/fab1` or `designs/des1`.
11. **Audit Log Forgery**: Customer creates or deletes `auditLogs/id`.
12. **ID Poisoning**: Write to `orders/` with 500-char doc ID containing invalid characters.
