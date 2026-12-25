# Plan: A read-only role

Builds `intent.md` in this folder. The product detail is in `docs/specs/sign-in.md`, with one "Read-only" section in each area file that has actions.

## Approach

**Backend.** `auth.py` decodes the token once per request, in a new `token_claims` dependency, which `current_user` now uses. A second dependency, `refuse_read_only_changes`, is added to the `/api` router next to `current_user`, so it covers every route, new ones included. It reads the role from `claims["app_metadata"]["role"]` only. For a read-only person it refuses any method other than GET, HEAD and OPTIONS with a 403 and "This account is read-only.", unless the route is in `READ_ONLY_POSTS`. That set names the three POST routes that only read: `/api/money/totals`, `/api/quotes/preview` and `/api/invoices/{invoice_id}/preview`. It is checked against the matched route's path template, so an id in the address can't get around it. Refusing by default means a new write route is closed to a read-only person even if nobody remembers this change.

**Frontend.** `session.ts` keeps the role next to the email, from `session.user.app_metadata.role`, and gives a `useReadOnly()` hook. The shared `RecordPage` and `DataTable` hide Edit, Delete, the row and header actions and the Add button when it is true, which covers most pages at once. The other buttons are hidden in the components that draw them. Forms are never opened, so no form needs a read-only mode, except Settings and a draft quote or invoice, which show their preview or plain values instead.

The screens are only a convenience. The backend refusal is what keeps the data safe.

No new packages and no migration are needed. The role lives in Supabase, not in our database.

## Files

**Backend**

1. `backend/app/auth.py`
   - Split the token check out of `current_user` into `token_claims`, which returns the claims. `current_user` reads the email from it.
   - Add `READ_ONLY_ROLE = "readonly"`, `READ_ONLY_POSTS` and `refuse_read_only_changes(request, claims)`.
2. `backend/app/main.py`
   - Add `Depends(refuse_read_only_changes)` to the `/api` router's dependencies.

**Test stand-ins**

3. `backend/tests/tokens.py`
   - `make_token` already takes extra claims; add `READ_ONLY_EMAIL = "readonly@example.com"` for the tests to share.
4. `backend/tests/fake_supabase.py`
   - For `READ_ONLY_EMAIL`, put `{"role": "readonly"}` in the token's `app_metadata` and in the `user` it returns, as Supabase does.

**Frontend**

5. `frontend/src/lib/session.ts`
   - Keep the role with the email. Add `useReadOnly()`.
6. `frontend/src/components/Layout.tsx` and `frontend/src/styles/` (the top bar's stylesheet)
   - Show the "Read-only" note before the initials. Text in `--muted` on the top bar's background; add the pair to `TEXT_PAIRS` in `frontend/src/styles/tokens.test.ts` if it isn't there.
7. `frontend/src/components/RecordPage.tsx` and `frontend/src/components/DataTable.tsx`
   - Hide the actions, Edit, Delete and Add for a read-only person.
8. CRM
   - `crm/pages/Pipeline.tsx`, `crm/components/StageView.tsx`, `crm/components/DealCard.tsx`: hide "Add deal" and "Move to", and turn off dragging.
   - `crm/pages/DealPage.tsx`: hide "Reopen", "New quote" and "New invoice" (passed to the panels).
   - `crm/components/EditableTimeline.tsx` and `crm/components/Timeline.tsx`: hide "Log activity", Edit, Delete and the done box.
   - `crm/pages/Dashboard.tsx`: follow-ups without the done box.
   - `crm/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `Organizations.tsx`, `Contacts.tsx`, `Deals.tsx`: only where they draw buttons outside `RecordPage` or `DataTable`.
9. Products
   - `products/pages/ProductPage.tsx`, `products/pages/Products.tsx`: hide Archive and Restore.
10. Money
    - `money/quotes/pages/QuotePage.tsx`, `money/quotes/components/StatusButtons.tsx`, `money/quotes/components/QuotePanel.tsx`: hide Edit, Copy, Send, Accept, Decline and "New quote"; a draft shows its preview only.
    - `money/quotes/pages/NewQuotePage.tsx`: show "This account is read-only." instead of the form.
    - `money/invoices/pages/InvoicePage.tsx`, `money/invoices/components/DealInvoicesPanel.tsx`, `money/invoices/components/PaymentsTable.tsx`: hide "New invoice", Delete, Issue, Void, "Record payment" and deleting a payment; a draft shows its preview only.
    - `money/bills/components/BillButtons.tsx`, `money/bills/components/SupplierBills.tsx`, `money/bills/pages/BillPage.tsx`, `money/bills/pages/Bills.tsx`: hide "Add bill", Edit, "Mark paid" and "Mark unpaid".
    - `money/components/DocumentsPanel.tsx`: show the design, accent color and logo without the controls.
11. Company
    - `company/pages/SettingsPage.tsx` and `company/forms/SettingsForm.tsx`: plain values, with no fields and no Save.

**Docs**

12. `README.md`: under Setup, the SQL to make a person read-only, run in Supabase's SQL editor:
    `update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role": "readonly"}' where email = '...';`
    and the line to undo it.
13. `docs/STATUS.md`, at Finish.

## Tests

- `backend/tests/test_auth.py`
  - A token with `app_metadata.role = "readonly"` can GET.
  - The same role in `user_metadata` only does not make a person read-only.
  - A token with no role, or another role, can still change data.
- `backend/tests/test_read_only.py` (new)
  - Lists every route on the app with a method other than GET. Each one not in `READ_ONLY_POSTS` gives 403 and "This account is read-only." for a read-only person, and changes nothing. So a new write route is covered without changing the test, and a new POST that only reads has to be added to the set on purpose.
  - The quote preview, the invoice preview and the totals still work for a read-only person, and so do both PDFs.
- `frontend/src/lib/session.test.ts`: `useReadOnly()` is true only for `app_metadata.role = "readonly"`.
- `frontend/src/components/DataTable.test.tsx` and `RecordPage.test.tsx`: no Add, Edit, Delete or actions for a read-only person.
- `frontend/src/styles/tokens.test.ts`: the note's colors, if the pair is new.
- `e2e/read-only.spec.ts` (new), signed in as `readonly@example.com`, waiting for each page's data before checking:
  - the "Read-only" note shows, on a desktop and a phone;
  - Organizations, Contacts, Deals, Products and Bills have no Add, Edit or Delete, in the table and on a record page;
  - a deal page has no Reopen, "New quote", "New invoice" or "Log activity", and its timeline has no Edit, Delete or done box;
  - the dashboard's follow-ups have no done box;
  - the pipeline has no "Add deal" or "Move to", and dragging a card doesn't move it;
  - a draft quote and a draft invoice show their preview with no form or buttons, and "Download PDF" works;
  - the new-quote address says "This account is read-only.";
  - Settings shows plain values and no Save;
  - search in the top bar finds a record and opens it.
- The other e2e tests keep the normal test person, so they show nothing changed for everyone else.
- By eye, in a real browser, in light and dark mode, signed in as both people, with no console errors.

## Finish

Update `docs/STATUS.md`, run `npm run check`, ask the `reviewer` agent to review the branch, and follow `docs/IMPROVE.md`.

## Corrections

- Intent: the first draft would have refused every POST, which breaks the document previews and totals that only read. The reviewer caught this. The intent now keeps them allowed.
- Intent: the first draft missed copying a quote, starting a quote or invoice from a deal, deleting a payment or a draft invoice, marking a bill unpaid, and the document style and logo. The reviewer caught them.
- Intent: the first draft did not say where in Supabase the role is kept. `user_metadata` would have let anyone make themselves a normal user again, or the reverse. It is now `app_metadata`.
- Intent: the first draft did not name `company-settings.md`, which says "There are no roles".
- Design: Supabase's dashboard has no field for `app_metadata`, so the role is set with SQL, given in the README.
