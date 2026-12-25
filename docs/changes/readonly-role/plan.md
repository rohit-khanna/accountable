# Plan: A read-only role

Builds `intent.md` in this folder. The product detail is in `docs/specs/sign-in.md`, with one "Read-only" section in each area file that has actions.

## Approach

**Backend.** `auth.py` decodes the token once per request, in a new `token_claims` dependency, which `current_user` now uses. A second dependency, `refuse_read_only_changes`, is added to the `/api` router next to `current_user`, so it covers every route, new ones included. It reads the role from `claims["app_metadata"]["role"]` only. For a read-only person it refuses any method other than GET, HEAD and OPTIONS with a 403 and "This account is read-only.", unless the route is in `READ_ONLY_POSTS`. That set names the three POST routes that only read: `/api/money/totals`, `/api/quotes/preview` and `/api/invoices/{invoice_id}/preview`. Each name in the set is turned into a pattern, where `{name}` matches one part of the path, and the whole address must match it. Refusing by default means a new write route is closed to a read-only person even if nobody remembers this change.

**Frontend.** `session.ts` keeps the role next to the email, from `session.user.app_metadata.role`, and gives a `useReadOnly()` hook. The shared `RecordPage` and `DataTable` hide Edit, Delete, the row and header actions and the Add button when it is true, which covers most pages at once. The other buttons are hidden in the components that draw them. Forms are never opened, so no form needs a read-only mode, except Settings and a draft quote or invoice, which show their preview or plain values instead.

The screens are only a convenience. The backend refusal is what keeps the data safe.

No new packages and no migration are needed. The role lives in Supabase, not in our database.

## Files

**Backend**

1. `backend/app/auth.py`
   - Split the token check out of `current_user` into `token_claims`, which returns the claims. `current_user` reads the email from it.
   - Add `READ_ONLY_ROLE = "readonly"`, `READ_ONLY_POSTS`, `is_read_only(claims)` and `refuse_read_only_changes(request, claims)`.
2. `backend/app/main.py`
   - Add `Depends(refuse_read_only_changes)` to the `/api` router's dependencies.

**Test stand-ins**

3. `backend/tests/tokens.py`
   - `make_token` already takes extra claims; add `READ_ONLY_EMAIL = "readonly@example.com"` and `READ_ONLY_METADATA` for the tests to share.
4. `backend/tests/fake_supabase.py`
   - For `READ_ONLY_EMAIL`, put `{"role": "readonly"}` in the token's `app_metadata` and in the `user` it returns, as Supabase does.

**Frontend**

5. `frontend/src/lib/session.ts` and `frontend/src/test-session.ts`
   - Keep the role with the email. Add `useReadOnly()`.
   - The unit tests' stand-in for Supabase can sign in a person with `app_metadata`.
6. `frontend/src/components/Layout.tsx` and `frontend/src/styles/user-menu.css`
   - Show the "Read-only" note before the initials, in `--muted` on `--bg`. That pair is already in `TEXT_PAIRS`.
7. `frontend/src/components/RecordPage.tsx` and `frontend/src/components/DataTable.tsx`
   - `DataTable` hides Add and every row's buttons for a read-only person, and its empty state no longer says to use Add.
   - `RecordHeader` hides its own Edit and Delete. A page that gives it its own buttons hides those itself, so an invoice keeps Download PDF.
8. CRM
   - `crm/pages/Pipeline.tsx` and `crm/components/StageView.tsx`: no "Add deal" or "Move to", and cards can't be dragged.
   - `crm/pages/DealPage.tsx` and `crm/pages/ContactPage.tsx`: hide "Log activity"; the contact page also hides "Add deal".
   - `crm/pages/OrganizationPage.tsx`: hide "Add contact" and "Add deal".
   - `crm/components/EditableTimeline.tsx`: shows the plain timeline, with no Edit, Delete or done box.
   - `crm/pages/Dashboard.tsx`: follow-ups without the done box.
9. Products
   - `products/pages/ProductPage.tsx`: hide Edit, Archive and Restore. `Products.tsx` needs no change: the table covers it.
10. Money
    - `money/quotes/pages/QuotePage.tsx`, `money/quotes/components/StatusButtons.tsx`, `money/quotes/components/QuotePanel.tsx`: hide Copy, the status buttons and "New quote"; a draft shows as its document, like a sent quote.
    - `money/quotes/pages/NewQuotePage.tsx`: show "This account is read-only." instead of the form.
    - `money/invoices/pages/InvoicePage.tsx`, `money/invoices/components/DealInvoicesPanel.tsx`, `money/invoices/components/PaymentsTable.tsx`: hide "New invoice", Delete, Issue, Void, "Record payment" and deleting a payment; a draft shows its preview only.
    - `money/bills/components/BillButtons.tsx` and `money/bills/components/SupplierBills.tsx`: hide Edit, "Mark paid", "Mark unpaid" and "Add bill". `Bills.tsx` and `BillPage.tsx` need no change: the table and `BillButtons` cover them.
    - `money/components/DocumentsPanel.tsx`: show the design, accent color and logo without the controls.
11. Company
    - `company/pages/SettingsPage.tsx` and `company/forms/SettingsForm.tsx`: a new `SettingsDetails` shows plain values, with no fields and no Save.

**Docs**

12. `README.md`: under Setup, the SQL to make a person read-only, run in Supabase's SQL editor:
    `update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role": "readonly"}' where email = '...';`
    and the line to undo it.
13. `docs/STATUS.md`, at Finish.

## Tests

- `backend/tests/test_auth.py`
  - A token with `app_metadata.role = "readonly"` can GET and can't add.
  - The same role in `user_metadata` only does not make a person read-only.
  - A token with no role, or another role, can still change data.
- `backend/tests/test_read_only.py` (new)
  - Lists every route on the app with a method other than GET. Also checks that each name in `READ_ONLY_POSTS` is a real POST route. Each one not in `READ_ONLY_POSTS` gives 403 and "This account is read-only." for a read-only person, and changes nothing. So a new write route is covered without changing the test, and a new POST that only reads has to be added to the set on purpose.
  - The quote preview, the invoice preview and the totals still work for a read-only person, and so do both PDFs.
- `frontend/src/lib/session.test.ts`: `useReadOnly()` is true only for `app_metadata.role = "readonly"`.
- `frontend/src/components/DataTable.test.tsx` and `RecordPage.test.tsx` (new): no Add, Edit, Delete or actions for a read-only person, and no hint to add in an empty table.
- `frontend/src/components/Layout.test.tsx`: the "Read-only" note shows for a read-only person only.
- `e2e/read-only.spec.ts` (new), signed in as `readonly@example.com`, waiting for each page's data before checking:
  - the "Read-only" note shows, on a desktop and a phone;
  - Organizations, Contacts, Deals, Products and Bills have no Add, Edit or Delete, in the table and on a record page;
  - a deal page has no Edit, Delete, "New quote" or "Log activity", a won deal has no "New invoice", and the timeline has no Edit, Delete or done box;
  - the dashboard's follow-ups have no done box;
  - the pipeline has no "Add deal" or "Move to", and dragging a card doesn't move it;
  - a draft quote and a draft invoice show their preview with no form or buttons, and "Download PDF" works;
  - the new-quote address says "This account is read-only.";
  - Settings shows plain values and no Save;
  - search in the top bar finds a record and opens it;
  - the backend refuses an add from the read-only person with a 403.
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
- Build: the plan checked the matched route's path template. In this FastAPI version the route found in the request did not give the full path, so the check refused the previews too. A test caught it. The address is now matched against patterns made from the templates.
- Build: the spec and plan named a "Reopen" button on deals. There is none: a closed deal is reopened by changing its stage, which the read-only person can't do. The spec line was fixed.
- Build: `RecordHeader` first hid all its buttons for a read-only person, which also hid an invoice's Download PDF. It now hides only its own Edit and Delete, and pages with their own buttons hide those themselves.
- Build: the organization and contact pages have "Add contact" and "Add deal" buttons the plan missed. They are hidden, and the spec says so.
- Build: complexity limits in `Pipeline.tsx` and `DataTable.tsx` were passed, so the pipeline's add and move are grouped under one check, and the table's empty text is a small function.
- Finish: the review found the new "Read-only people" section had split the "People" list in `sign-in.md`, the README and spec promised a role change "within an hour", which depends on a Supabase setting, and the plan still listed `Products.tsx`. All three were fixed.
- Finish: `ui-check` found the "Last changed by" line on the read-only Settings page sat right under the values. It now has space above it.
