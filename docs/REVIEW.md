# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what those documents say, with nothing missing and nothing extra. The spec is `docs/spec.md` and the area files in `docs/specs/`. Read `docs/spec.md` first, then every area file the change touches.
- **Described by the spec:** flag any code that neither `docs/spec.md` nor its area files describe. Either the spec needs updating or the code shouldn't be there. Also flag any area file the change affects but doesn't update, and a summary or index in `docs/spec.md` that is no longer right.
- **Follows STANDARDS.md:** the code follows the coding standards in `docs/STANDARDS.md`.
- **Settings outside the repo:** flag anything the code or docs say about a setting in Supabase or Render, such as the region or who can sign up, unless the README's setup steps tell the person to set it or `docs/STATUS.md` says it was checked.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
