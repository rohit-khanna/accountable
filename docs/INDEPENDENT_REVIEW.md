# Independent review: multi-user

Reviewed against `docs/REVIEW.md`. Style findings are left out.

- Branch `multi-user` at `82b9e91`, base `master` at `b61a20c`. `origin/main` was not used, because it is the course's own history.
- The review was done by reading the code. The tests and checks were not run.

## Important

None found.

## Nits

### 1. The setup steps don't say to turn off sign-ups

- Passes: Security, Settings outside the repo
- Where: `README.md:30`

The README says "People can't sign up by themselves", but no step tells the person to turn sign-ups off in Supabase. The backend accepts anyone with an account in the project, and the publishable key is visible in the browser. So in a new Supabase project with sign-ups left on, a stranger could create an account and then read and change every record.

`docs/STATUS.md` says sign-ups are off in the current project, so this affects only a new or changed project.

Suggested fix: add "turn off new user sign-ups" to the README setup steps.

### 2. The app needs ES256 signing keys, and the setup steps don't say so

- Pass: Settings outside the repo
- Where: `backend/app/auth.py:14-15`

The backend accepts only ES256 tokens. A Supabase project that still signs with the older shared secret would let a person sign in, then refuse the first API call and send them back to the sign-in screen with no message. Neither `README.md` nor `docs/STATUS.md` mentions this setting. Only `plan.md` does.

Suggested fix: add it to the README setup steps.

### 3. The Render region claim is not recorded as checked

- Pass: Settings outside the repo
- Where: `render.yaml:8`

The file says `virginia` is the same place as the Supabase project. `docs/STATUS.md` says an earlier region value was wrong, but not that the new one was checked. The README doesn't ask the person to check it. A wrong value would make every query slower.

In the same way, the build command relies on Node being present in Render's Python service. `plan.md` asked to confirm this in Render's docs, and there is no record that it was done.

Suggested fix: check both, and record the result in `docs/STATUS.md`.

### 4. A personal editor setting is committed

- Passes: Matches the spec and plan.md, Security
- Where: `.vscode/settings.json`

The file holds a path in one person's home folder, which includes the local user name. It also points to Python 3.15, while `.python-version` pins 3.12. It is not in `plan.md`, and the path won't work on another computer.

Suggested fix: remove the file from the branch.

### 5. The user menu shows the email, which the spec doesn't describe

- Pass: Described by the spec
- Where: `frontend/src/components/UserMenu.tsx:25`, `docs/specs/layout.md` ("User menu")

The spec says the menu holds the theme and "Sign out". The code also shows the person's full email at the top of the menu.

Suggested fix: add the email to the "User menu" section of `docs/specs/layout.md`.
