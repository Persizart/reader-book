# Security Specification: Reader Book Database

This document outlines the Security Invariants, the "Dirty Dozen" malicious payload audit scenarios, and the testing validation for the Firestore Security Rules of the Reader Book platform.

## 1. Data Invariants

1. **Global Default Deny**: All read/write access is denied by default unless explicitly allowed.
2. **Book Creation Integrity**: Only authenticated users with verified emails can create a book. A book must always contain a `title`, `genre`, `description`, `createdAt`, and `updatedAt`.
3. **Id Poisoning Prevention**: Document ID path variables (e.g., `bookId`) must be strings matching `^[a-zA-Z0-9_\-]+$` and capped at 128 characters.
4. **Temporal Consistency**: At creation, `createdAt` and `updatedAt` must equal `request.time`. On update, `updatedAt` must equal `request.time`, and `createdAt` must be immutable.
5. **No System Overwrite**: Normal users cannot inject fields that are not part of the standard book schema.

---

## 2. The "Dirty Dozen" Payloads Audit

Here are 12 specific payloads representing state, privilege, or format injection attempts:

1. **Unauthenticated Book Creation**: Attempting to create a book without an auth token.
2. **Email Unverified Book Creation**: Attempting to create a book with an auth token whose email is not verified.
3. **Immortality Field Modification**: Trying to alter the `createdAt` timestamp of a book during an update.
4. **Id Poisoning Injection**: Attempting to create a book with a document ID containing special characters or exceeding 128 bytes (e.g. `../inject`).
5. **Future Timestamps Manipulation**: Specifying a future client-generated date for `createdAt` instead of `request.time`.
6. **Past Timestamps Manipulation**: Specifying a historic date for `updatedAt` to spoof the editing history.
7. **Privated/Ghost Fields Injection**: Injecting arbitrary shadow properties like `isAdmin: true` or `isFeatured: true` inside a book document.
8. **Malicious Chapter Size Attack**: Trying to write a single chapter content of 5MB (exceeding document limits).
9. **Genre Blanking Attack**: Updating a book with an empty/null genre or invalid type.
10. **Book Deletion by Anonymous User**: Attempting to delete a book collection or single document with an anonymous account.
11. **Malicious ID Character Attack**: Using null/junk characters like `\u0000` in the ID to disrupt indexing.
12. **Recursive Array Flooding**: Attempting to inject a list/array with over 1000 items to exhaust reading costs.

---

## 3. Test Cases (TDD Verification)

We define a simulated test runner validating that all "Dirty Dozen" payloads correctly trigger `PERMISSION_DENIED` under our security rules.
All standard tests compile, which will be validated by our `firestore.rules` compiler.
