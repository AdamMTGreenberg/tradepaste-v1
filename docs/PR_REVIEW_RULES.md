# TradePaste — Pull Request Review Rules (V1)

## Prime Rule (Non-Negotiable)

Every PR must preserve TradePaste's core promise:
**"Executable trade intent with mandatory human review."**

If a PR weakens that—even accidentally—it must be rejected.

---

## 1. Scope Discipline (First Gate)

### ❌ Immediate Reject if PR:
- Introduces auto-execution without review
- Introduces copy trading / mirroring
- Introduces portfolio awareness
- Adds P/L, win rate, or performance stats
- Adds smart sizing / volatility sizing
- Adds influencer-defined sizing
- Adds background triggers or polling
- Adds equities support
- Adds prediction markets (V2 only)
- Adds social feeds, likes, follows
- Adds analytics beyond execution events

**Reviewer Action:** Close PR with note: "Out of V1 scope."

---

## 2. Intent Model Integrity (Second Gate)

### Review Checklist
- Does the PR use the existing `ExecutableIntent`?
- Are new fields strictly additive and justified?
- Are intent validation rules preserved?
- Does this PR introduce alternate representations of "trade intent"?

### ❌ Reject if:
- The PR creates a second trade schema
- Logic diverges by venue instead of routing through intent
- Intent fields are overloaded to mean different things in different places

**Reason:** The intent model is the platform's moat.

---

## 3. Mandatory Review Step (Hard Stop)

### ❌ Reject if PR:
- Skips the Review & Confirm screen
- Submits trades immediately after auth
- Uses "one-click execute" language without review
- Executes trades in background tasks
- Executes trades on link open

### Required UX invariant
**User must explicitly confirm execution every time.**

---

## 4. Authentication & Credential Safety

### Required
- OAuth preferred over API keys
- API keys must:
  - be encrypted
  - be trade-only scoped
  - require explicit consent

### ❌ Reject if PR:
- Logs credentials
- Exposes credentials to frontend
- Reuses tokens across users
- Auto-enables permissions

---

## 5. Degen Mode Rules (Strict)

### Degen Mode MAY:
- Reduce warnings
- Increase default slippage
- Skip some confirmations

### Degen Mode MAY NOT:
- Bypass review screen
- Change execution logic
- Increase leverage
- Modify order types
- Auto-submit trades

**If degen mode changes behavior beyond UX friction → ❌ reject.**

---

## 6. Execution Safety & Venue Discipline

### Required
- Venue eligibility checks (region, product)
- Explicit handling of:
  - order failure
  - partial fills
  - tx reverts

### ❌ Reject if PR:
- Assumes execution always succeeds
- Suppresses errors
- Retries silently
- Executes perps without gating

---

## 7. Language & Compliance Linting

### Required
Prohibited words must remain blocked:
- guarantee
- sure thing
- risk-free
- easy money
- you should

### ❌ Reject if PR:
- Weakens or removes linting
- Adds promotional language
- Frames trades as advice

---

## 8. Observability Boundaries

### Allowed
- Link opens
- Execution attempts
- Execution success/failure
- Venue error codes

### ❌ Reject if PR:
- Adds P/L tracking
- Adds return calculations
- Adds "top trades" logic
- Adds leaderboards

---

## 9. UI / UX Consistency

### Required
- Trade Mode language remains:
  - Buy / Sell
  - Market / Limit
- Event Mode (V2) must not appear in V1

### ❌ Reject if PR:
- Mixes Event language into Trade Mode
- Introduces Yes/No framing
- Adds betting metaphors

---

## 10. Tests & Validation

### Required for merge
- Intent validation tests updated (if schema touched)
- Execution path tested (happy + failure)
- No skipped tests added
- No TODOs related to execution safety

---

## 11. Documentation & Communication

### Required
PR description must answer:
1. What changed?
2. Why is it needed for V1?
3. What could break?

### ❌ Reject if:
- PR lacks explanation
- "Refactor only" hides behavior change
- Reviewer cannot understand execution impact in <5 minutes

---

## 12. Reviewer Authority & Escalation

### Who can approve:
At least one reviewer who understands:
- execution
- compliance
- product scope

### Escalate to founder if PR:
- Touches execution logic
- Touches auth
- Touches intent model
- Touches review screen

---

## 13. Final Merge Checklist (PR Template)

```
- [ ] Does not introduce automation or copy trading
- [ ] Preserves mandatory review step
- [ ] Uses canonical ExecutableIntent
- [ ] No performance tracking added
- [ ] Degen mode limited to UX only
- [ ] Venue gating enforced
- [ ] Errors handled explicitly
```

---

## 14. One-Line Rejection Responses

Use these liberally:
- "Out of V1 scope — introduces automation."
- "Violates mandatory review requirement."
- "Introduces performance framing."
- "Breaks intent model invariants."
- "Adds implicit advice language."

---

## Closing Principle

**TradePaste is an execution bridge, not an execution brain.**

PRs that try to make it "smarter" too early are almost always wrong.
