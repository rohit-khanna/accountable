# AI Native SDLC

## Stages - for any `change`

1. `Planning` -> Create `intent.md`
2. `Design` -> update `docs/spec.md`
3. `Build` -> Create `plan.md`
4. `Test` -> `npm run check`
5. `Deploy` -> Changes in `docs/IMPROVE.md`? 
6. `Maintain`

## Agents
- LLM + Harness
- LLM + (Tools+Loop+Goal)
- Anytime you find an agent makes a mistake- you take time to engineer a solution in such a way that agent never makes the same mistake again 


## Harness Engineering

1. `Context`- The prompts (engineering), memory, tools
2. `Workflow` - The loop that the agent runs
3. `State`- The State carried between states
4. `Sub Agents`- Delegations and teams
5. `Permissions`- Sandboxes, Approvals, Restrictions
6. `Observability`- Traces and Evaluations
7. `Self Improvement`- And recursive self improvement


### Practices (aligning to SDD goal)

1. `Shared Capabilities`
2. `Repo as a memory`
3. `Enforce Standards - Your taste/standards` 
   1. Coding Standards
   2. Code formatter
   3. Linters
   4. Type Checking
   5. Unit Test
   6. E2E frameworks
   7. Secrets - `gitleaks`
4. `Feedback in the loop:add the hooks`
5. `Security Checks:Review`
6. `Harness Discipline`
