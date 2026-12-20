# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what those documents say, with nothing missing and nothing extra. The spec is `docs/spec.md` and the area files in `docs/specs/`. Read `docs/spec.md` first, then every area file the change touches.
- **Matches its intent:** the code belongs to an agreed `intent.md` that the branch adds or builds on. Flag code that matches none of them, and any commit with a `No-intent:` line that is not a small change.
- **Described by the spec:** flag any code that neither `docs/spec.md` nor its area files describe. Either the spec needs updating or the code shouldn't be there. Also flag any area file the change affects but doesn't update, and a summary or index in `docs/spec.md` that is no longer right.
- **Repeated mistakes:** flag a mistake that is under "Corrections" in the change's `plan.md` more than once, or that the branch makes again after it was corrected.
- **Follows STANDARDS.md:** the code follows the coding standards in `docs/STANDARDS.md`.
- **Settings outside the repo:** flag anything the code or docs say about a setting in Supabase or Render, such as the region or who can sign up, unless the README's setup steps tell the person to set it or `docs/STATUS.md` says it was checked.

## Reviewing an intent

An `intent.md` is reviewed before the person agrees it, so there is no plan or code yet. Instead of the passes above, check that:

- the problem is clear, and true of the app or the repo today;
- the proposed outcome says what changes, not how it gets built;
- each success criterion can be tested, and together they cover the outcome;
- it says what is not in the change;
- nothing in it conflicts with `docs/spec.md` or the area files it touches, unless it says that it changes them.

The review is advice. Only the person agrees an intent.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
