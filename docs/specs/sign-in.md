# Spec: Sign-in and people

Part of the spec: see `docs/spec.md` for the summary and the index. The menu with "Sign out" is in `docs/specs/layout.md`.

## Signing in

- People sign in with an email and a password, through Supabase Auth.
- Signed out, every address shows the sign-in screen instead of its page. After signing in, the page at that address opens.
- The sign-in screen has the logo, the Accountable name, an Email field, a Password field and a "Sign in" button. It has no menu bar and no top bar.
- A wrong email or password shows one message, which doesn't say which of the two was wrong: "That email and password don't match. Check them and try again."
- If Supabase can't be reached, the message is: "Could not sign in. Check your internet connection and try again."
- People stay signed in on that browser after a refresh or a restart, until they sign out.
- If a sign-in is no longer valid, the app shows the sign-in screen again.
- **Signing out** returns to the sign-in screen. It signs the person out of that browser only.

## People

- There is no sign-up page, and nobody can create their own account. People are added in Supabase's dashboard.
- Everyone who is signed in can see, add, change and delete everything, except a read-only person.
- People are shown by their full email, for example "jane.doe@acme.com".
- A person's initials come from the part of their email before the @: the first letter of each of its first two parts, split at the dots, in capitals. That gives JD for jane.doe@acme.com and J for jane@acme.com.

## Read-only people

- A read-only person sees every page and every value that other people see, but can't change any data. We give a login like this to people outside the team, such as UX reviewers.
- They can sign in and out, open every page, search, filter and sort the tables, open any record, see quote and invoice previews and download their PDFs.
- Every button, menu and form that changes data is hidden from them. Each area file says which.
- A small "Read-only" note in the top bar says why (see `docs/specs/layout.md`).
- The role is set in the person's `app_metadata` as `{"role": "readonly"}`, with the SQL in the README, run in Supabase's SQL editor. Only an admin can change `app_metadata`. A change takes effect when the person signs in again, or when Supabase next renews their sign-in token. The role is never read from `user_metadata`, which people can change themselves.
- A person with no role, or any other role, has full access.

## Who added and changed a record

- Each organization, contact, deal, activity, product and quote records who added it and who last changed it. The app sets both from the signed-in person. Nobody can enter or edit them.
- Until a record is changed, the person who last changed it is the person who added it.
- A change the app makes because of what someone did counts as that person's change. For example, winning a deal makes its main contact a customer, so the contact was last changed by the person who won the deal. Moving a card within its own pipeline column doesn't count as a change to the deal.
- A reopened deal is added by the person who reopened it. An entry the app adds to a timeline is added by the person whose action caused it.
- "Added by" and the full email show in the details on every organization, contact, deal and product page, and on every timeline entry. For example: "Added by jane.doe@acme.com".
- Who last changed a record is kept, but only a product page shows it, as "Last changed by".
- The company settings record who last changed them and when, and the Settings page shows both (see `docs/specs/company-settings.md`). The defaults, which nobody entered, show "Accountable" instead of a person.
- A record keeps the email of the person who added it, even after that person is removed from Supabase.

## Working at the same time

- Everyone works on the same records, so the dashboard and the pipeline show the whole team's work.
- Other people's changes show the next time the app loads the data, for example after a refresh.
- **Edit forms warn before overwriting someone else's change.** If the record was changed after the form was opened, saving doesn't go through. A message says: "This record has changed since you opened it." The person can choose "Load the latest", which replaces what is in the form, or "Save anyway", which overwrites the other change.
- The backend makes this check as part of the save itself, so a change made at the last moment is caught too.
- Moving a deal on the pipeline, ticking a follow-up as done, and archiving or restoring a product don't show this warning. They apply to the record as it is now, following the usual stage rules.

## Security

- Every API route refuses a request without a valid sign-in. The backend checks the sign-in token on every request and takes the person from it, never from anything else in the request.
- The backend takes the role from the sign-in token too. It refuses every request that changes data from a read-only person, with a 403 and the message "This account is read-only." Requests that only read are allowed even when they use POST: the document previews and their totals.
- The browser holds only Supabase's publishable key. That key gives no access to the records: only the backend can read or change them.
- The tests sign in as a test person, without anyone's real password (see `docs/specs/data.md`). That way of signing in doesn't work in the deployed app.
