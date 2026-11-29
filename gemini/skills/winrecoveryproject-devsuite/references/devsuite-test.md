# Skill: devsuite-test

- Plugin: `winrecoveryproject-devsuite` (0.10.0)
- Source: `plugins/winrecoveryproject-devsuite/skills/devsuite-test/SKILL.md`

> Use for feature testing, broad QA, user journeys, regression checks and evidence-based verification; when implementing features and bug fixes test-first with red-green-refactor cycles, adding regression tests or designing behavior through test assertions (even if the user says "write tests for this"); or when a feature, bug fix or behavior change should run as a recorded red-green-refactor cycle. Do NOT use for throwaway exploratory prototypes.

## Instructions

### Test behavior and state

<a id="policy"></a>
Read [the policy](_plugin-references-part02.md#file-referencespolicymd) and [platform guidance](_plugin-references-part02.md#file-referencesplatformsmd). Avoid production purchases, account changes, messages and destructive tests without authority.

Pick one mode and read only its file. A green unit suite does not establish full QA.

| Mode | Use when | Read |
|---|---|---|
| <a id="mode-qa"></a>qa | Test a change or a whole product: acceptance criteria to checks, edge and failure cases, journeys, state, accessibility, and a PASS/PARTIAL/FAIL/INCONCLUSIVE verdict | [modes/qa.md](devsuite-test.md#file-modesqamd) |
| <a id="mode-tdd"></a>tdd | Build a feature or fix test-first through a public seam: red, minimal green, verify, one vertical slice at a time | [modes/tdd.md](devsuite-test.md#file-modestddmd) |
| <a id="mode-cycle"></a>cycle | Run a recorded red-green-refactor cycle for a feature, bug fix or behavior change, with the evidence of each step | [modes/cycle.md](devsuite-test.md#file-modescyclemd) |

Mode resources: `modes/tdd/` holds the mocking guidelines and test examples, and `modes/cycle/` holds the guide to writing good tests.

<a id="src-devsuite-test-environment"></a>
Visible flows use the named actual browser or session. [Environment](devsuite-environment.md) handles desktop and handoffs.

In this package, authorized implementation is [devsuite-implement](devsuite-implement.md), review is [devsuite-review](devsuite-review.md), and defects without a demonstrated cause go to [devsuite-debug](devsuite-debug.md). DevSuite has no dedicated module-design workflow: where a mode points to the package's module-design guidance, use the platform guidance instead.

The mode files and everything under `modes/` are shared byte-for-byte with Plugin-Skill-Studio `studio-test`. Change them only together with Studio, and update `references/consolidation/shared-test-modes.json` in both packages.

## Bundled files

### File: `agents/openai.yaml`

```yaml
interface:
  display_name: "DevSuite · Tests"
  short_description: "Test funktionerne og dokumentér faktiske resultater."
  icon_small: "./assets/wrp-icon-128.png"
  icon_large: "./assets/wrp-icon-256.png"
  brand_color: "#00BDA5"
  default_prompt: "Brug $devsuite-test til denne opgave, og bevar de eksisterende forbindelser og budgettet på 0 kr."
```

### File: `assets/icon.png`

_Binary asset, not embedded._

### File: `assets/wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/wrp-icon-256.png`

_Binary asset, not embedded._

### File: `modes/cycle/writing-good-tests.md`

#### Writing Good Tests

Load this reference when writing or changing non-trivial tests, mocks, fixtures,
or test-only helpers.

##### Name the break

Before the test body, state the realistic production defect that should make
the test fail. A test earns its cost by catching a wrong branch, result,
argument, side effect, boundary case, or public contract.

- Derive expected values independently with literals or hand-checked fixtures.
  Do not call the production builder or repeat its algorithm on both sides.
- Test behavior that depends on a constant or message, not the private value or
  exact wording itself.
- Run scripts and assert outputs, exit codes, or side effects. Do not grep their
  source. Pressure-test agent instructions through representative behavior.
- Test the boundary your code owns, not documented framework mechanics.
- Skip trivial getters, constructors, forwarding, and constants unless they
  validate, normalize, default, derive, enforce, or cause a side effect.

Gate before writing:

```text
Name the production defect this test catches.
Cannot name one              -> redesign around observable behavior
Only source text changes     -> execute the artifact and assert effects
Only intentional redesigns  -> test the behavior that depends on the decision
Expectation reuses code logic -> replace with a literal or hand-checked fixture
```

##### Exercise the real thing

Assert the real component's observable result. A mock assertion often proves
only that the mock exists.

- Run once against the real dependency to learn its side effects. Mock the
  slow, nondeterministic, privileged, or external operation below the behavior
  the test needs.
- Keep configuration writes, transformations, validation, and state changes
  real when they are part of the contract.
- Make doubles branch-specific and mirror the complete documented response
  shape. Assert arguments, ordering, or call count only when they are public
  behavior.
- Put cleanup used only by tests in test utilities, never production classes.
- Prefer an integration test with real components when mock setup is larger or
  harder to understand than the behavior under test.

Gate before adding a mock or helper:

```text
List the real dependency's side effects.
Keep contract-relevant effects real; mock only the unsafe/slow boundary.
Mirror the real response structure for success, error, and malformed cases.
If the assertion targets the mock itself, unmock it or test the real boundary.
If only tests call a helper, keep it in test code.
```

##### Mutation check

Before finishing, mentally apply realistic mutations. At least one test should
fail for each applicable mutation:

- wrong argument, constant, or branch;
- missing side effect or state change;
- empty/default return;
- missing zero, empty, nil, malformed, or authorization handling;
- dependency error swallowed or mapped incorrectly.

A mutation nothing catches marks behavior as unprotected or the test as
tautological.

##### Warning signs

- Setup and assertion share the same computed object.
- The test can fail only through a crash or missing selector.
- Expected values hide behind loops, builders, or production helpers.
- A removed symbol is asserted to remain absent.
- Partial mocks omit fields real consumers use.
- Test-only cleanup appears in production code.
- Mock setup dominates the test or no one can explain why the mock is needed.

Ship only tests that protect required behavior. A test written merely for
coverage or process adds maintenance without evidence.

### File: `modes/cycle.md`

#### Cycle mode

Follow the package policy linked from this skill's router before acting.

<a id="src-test-driven-development-intro"></a>

<a id="src-test-driven-development-test-driven-development"></a>
##### Test-Driven Development

Write one behavioral test, observe the expected failure, write the minimum code
to pass, and refactor only while green.

<a id="src-test-driven-development-scope"></a>
###### Scope

Use TDD for features, bug fixes, and externally observable behavior changes.
For a pure behavior-preserving refactor, preserve existing green tests and add
coverage only for an uncovered contract the refactor could break. Ask before
skipping TDD for throwaway prototypes, generated code, or configuration-only
changes.

Production code written before its failing test is not a red-green cycle. Do
not keep it as a reference: revert that implementation, establish red, and
implement from the test.

<a id="src-test-driven-development-cycle"></a>
###### Cycle

<a id="src-test-driven-development-1-red"></a>
###### 1. Red

Write the smallest test that expresses one required behavior through the
highest practical public seam.

- Name the behavior precisely.
- Exercise real production code; mock only an external boundary that cannot be
  used safely or deterministically.
- Cover the requested example first, then one meaningful edge or error case.
- Run only the focused test while iterating.

Record the command, non-zero exit, and decisive assertion output. Confirm that
the test failed because the behavior is missing, not because of syntax, setup,
imports, or the wrong command. A passing test or a test that errors does not
establish red; correct it and rerun.

<a id="src-test-driven-development-2-green"></a>
###### 2. Green

Implement only enough production behavior to satisfy the red test. Do not add
options, abstractions, validation, or adjacent cleanup that no current test or
requirement demands.

Rerun the identical focused command. Fix production code rather than weakening
the assertion. Record the zero exit and passing output. If existing focused
tests now fail, resolve the regression before continuing.

<a id="src-test-driven-development-3-refactor"></a>
###### 3. Refactor

Only after green, remove duplication, improve names, or simplify structure
without adding behavior. Keep the focused tests green after every structural
change. If the next requirement needs new behavior, start another red cycle.

<a id="src-test-driven-development-test-integrity"></a>
###### Test integrity

Before writing or changing a non-trivial test, read
[cycle/writing-good-tests.md](devsuite-test.md#file-modescyclewriting-good-testsmd). In particular:

- Name the production defect that would make the test fail.
- Assert externally visible results, state, or calls at a real boundary rather
  than reimplementing the production algorithm in the test.
- Avoid tests that prove only a mock was configured.
- Keep test-only helpers out of production classes.
- Understand dependency side effects before replacing them.

Hard-to-test behavior is design feedback: simplify the public interface or
move dependencies behind an explicit seam. Huge setup should be reduced with a
small test helper before adding production abstraction.

<a id="src-test-driven-development-completion"></a>
###### Completion

Before reporting success, verify and report:

- Every changed behavior has a test that was observed failing first for the
  expected reason.
- The implementation is the smallest one supported by the requirements and
  tests.
- Main examples plus proportionate edge and failure cases pass.
- The relevant test command passes with no hidden errors or warnings.
- No assertion was deleted or weakened merely to obtain green.

If red was not observed, say so explicitly; do not relabel tests-after as TDD.

### File: `modes/qa.md`

#### QA mode

Follow the package policy linked from this skill's router before acting.

<a id="src-devsuite-test-intro"></a>

<a id="src-devsuite-test-test-behavior-and-state"></a>
##### Test behavior and state

Read project requirements/testing docs and the package's platform guidance. Choose feature scope for one change or broad QA for a product/service/game. Discover configured formatter check, lint, type, unit/integration/build/browser commands and inspect side effects. Use check modes for review-only work. Report excluded unsafe tests.

Map acceptance criteria and risks to independent observable checks. Exercise normal, boundary, invalid, empty/missing data, repeated/rapid actions, errors, cancellation, retry, offline/degraded dependencies, authorization and restart/reset where applicable. Trace critical journeys, navigation, persistence and terminal states. Compare UI, API response, stored state, logs and notifications. Check accessibility, supported devices/layouts, localization, resources/performance and shared-component regressions where relevant. Games additionally need rules/modes, scores/lives/timers, progression, win/loss, saves and consecutive sessions.

Inspect whether assertions detect plausible regressions: avoid tautologies, excessive mocking and expected values calculated by the implementation under test. Run narrow checks before broad gates. Isolate shared databases, devices, ports, snapshots and generated files. A green unit suite does not establish full QA.

Use the named actual browser/session for visible flows and the project's runner for a suite. Avoid production purchases, account changes, messages and destructive tests without authority.

Fix confirmed defects only if authorized; use regression/fix/recheck. Report scenarios actually performed, defects/fixes, failures, skipped/manual checks, revision/environment and PASS/PARTIAL/FAIL/INCONCLUSIVE. Keep specification and engineering-quality verdicts distinct.

### File: `modes/tdd/mocking.md`

#### When to Mock

Mock at **system boundaries** only:

- External APIs (payment, email, etc.)
- Databases (sometimes - prefer test DB)
- Time/randomness
- File system (sometimes)

Don't mock:

- Your own classes/modules
- Internal collaborators
- Anything you control

##### Designing for Mockability

At system boundaries, design interfaces that are easy to mock:

**1. Use dependency injection**

Pass external dependencies in rather than creating them internally:

```typescript
// Easy to mock
function processPayment(order, paymentClient) {
  return paymentClient.charge(order.total);
}

// Hard to mock
function processPayment(order) {
  const client = new StripeClient(process.env.STRIPE_KEY);
  return client.charge(order.total);
}
```

**2. Prefer SDK-style interfaces over generic fetchers**

Create specific functions for each external operation instead of one generic function with conditional logic:

```typescript
// GOOD: Each function is independently mockable
const api = {
  getUser: (id) => fetch(`/users/${id}`),
  getOrders: (userId) => fetch(`/users/${userId}/orders`),
  createOrder: (data) => fetch('/orders', { method: 'POST', body: data }),
};

// BAD: Mocking requires conditional logic inside the mock
const api = {
  fetch: (endpoint, options) => fetch(endpoint, options),
};
```

The SDK approach means:
- Each mock returns one specific shape
- No conditional logic in test setup
- Easier to see which endpoints a test exercises
- Type safety per endpoint

### File: `modes/tdd/tests.md`

#### Good and Bad Tests

##### Good Tests

**Integration-style**: Test through real interfaces, not mocks of internal parts.

```typescript
// GOOD: Tests observable behavior
test("user can checkout with valid cart", async () => {
  const cart = createCart();
  cart.add(product);
  const result = await checkout(cart, paymentMethod);
  expect(result.status).toBe("confirmed");
});
```

Characteristics:

- Tests behavior users/callers care about
- Uses public API only
- Survives internal refactors
- Describes WHAT, not HOW
- One logical assertion per test

##### Bad Tests

**Implementation-detail tests**: Coupled to internal structure.

```typescript
// BAD: Tests implementation details
test("checkout calls paymentService.process", async () => {
  const mockPayment = jest.mock(paymentService);
  await checkout(cart, payment);
  expect(mockPayment.process).toHaveBeenCalledWith(cart.total);
});
```

Red flags:

- Mocking internal collaborators
- Testing private methods
- Asserting on call counts/order
- Test breaks when refactoring without behavior change
- Test name describes HOW not WHAT
- Verifying through external means instead of interface

```typescript
// BAD: Bypasses interface to verify
test("createUser saves to database", async () => {
  await createUser({ name: "Alice" });
  const row = await db.query("SELECT * FROM users WHERE name = ?", ["Alice"]);
  expect(row).toBeDefined();
});

// GOOD: Verifies through interface
test("createUser makes user retrievable", async () => {
  const user = await createUser({ name: "Alice" });
  const retrieved = await getUser(user.id);
  expect(retrieved.name).toBe("Alice");
});
```

**Tautological tests**: Expected value restates the implementation, so the test passes by construction.

```typescript
// BAD: Expected value is recomputed the way the code computes it
test("calculateTotal sums line items", () => {
  const items = [{ price: 10 }, { price: 5 }];
  const expected = items.reduce((sum, i) => sum + i.price, 0);
  expect(calculateTotal(items)).toBe(expected);
});

// GOOD: Expected value is an independent, known literal
test("calculateTotal sums line items", () => {
  expect(calculateTotal([{ price: 10 }, { price: 5 }])).toBe(15);
});
```

### File: `modes/tdd.md`

#### TDD mode

Follow the package policy linked from this skill's router before acting.

<a id="src-tdd-intro"></a>

<a id="src-tdd-test-driven-development-tdd"></a>
##### Test-Driven Development (TDD)

Implement robust, maintainable functionality through disciplined red → green → verify cycles. Verify behavior through public seams rather than private implementation details.

<a id="src-tdd-core-principle"></a>
###### Core Principle

> **Write the failing test first, witness it fail for the right reason, and write only the minimal code needed to make it green.**

---

<a id="src-tdd-core-invariants"></a>
###### Core Invariants

1. **Strict Red-First Execution**: Never write production implementation code before seeing an automated test fail against a pre-agreed seam.
2. **Behavioral Testing Over Implementation Inspection**: Tests must assert observable input/output behavior and public contracts, never private variables or internal call chains.
3. **Independent Expected Values**: Assertions must compare against independent ground truth (fixtures, domain specs, known literals), never recomputed mirror logic.
4. **Vertical Tracer Slicing**: Deliver one vertical slice at a time (one test → minimal code → green) rather than batching horizontal test suites upfront.
5. **Deterministic & Isolated Fixtures**: Tests must execute in milliseconds without cross-test state leakage, unseeded random seeds, or unpinned clocks.

---

<a id="src-tdd-architecture--map-of-content-moc"></a>
###### Architecture & Map of Content (MOC)

```
[ Agree Public Seam ] ──► [ Red: Write Failing Test ] ──► [ Green: Minimal Code ] ──► [ Refactor & Verify ]
```

| Component | Responsibility | Reference |
|---|---|---|
| **Public Seams** | Identify module boundaries and observable behaviors | The package's module-design guidance, where available |
| **Test Examples** | Concrete patterns for unit and integration assertions | `tdd/tests.md` |
| **Mocking Guidelines** | Safe boundary isolation rules without over-mocking | `tdd/mocking.md` |
| **Review & Refactor** | Clean code review after reaching green | The package's review skill (code mode) |

---

<a id="src-tdd-step-by-step-procedure-twi"></a>
###### Step-by-Step Procedure (TWI)

<a id="src-tdd-step-1-identify--confirm-the-public-seam"></a>
###### Step 1: Identify & Confirm the Public Seam
- **Action**: State the public interface and observable contract you intend to test, and confirm alignment with domain conventions.
- **Key Point**: Anchor assertions at public boundaries; do not reach into internal private state.
- **Why**: Testing through private internals creates brittle tests that break during harmless refactoring.

<a id="src-tdd-step-2-write-the-failing-test-red"></a>
###### Step 2: Write the Failing Test (RED)
- **Action**: Author a single focused test specifying the expected behavior and run the test runner to observe failure.
- **Key Point**: Verify the test fails specifically because the new behavior is absent, not due to syntax or setup errors.
- **Inline Checklist**:
  - [ ] Test names the exact business capability (e.g. `returns_discounted_total_for_premium_member`)
  - [ ] Test fails with expected assertion error
  - [ ] Expected values derived from independent domain constants
- **Why**: A test that doesn't fail properly cannot be trusted to protect against regressions.

<a id="src-tdd-step-3-implement-minimal-code-green"></a>
###### Step 3: Implement Minimal Code (GREEN)
- **Action**: Write the simplest, most direct code that makes the failing test pass.
- **Key Point**: Do not anticipate speculative requirements or write unexercised branches.
- **Why**: Minimal code keeps the change set tight and prevents unverified dead logic.

<a id="src-tdd-step-4-verify-suite--cycle"></a>
###### Step 4: Verify Suite & Cycle
- **Action**: Run the full test suite to guarantee zero regressions.
- **Key Point**: All tests must be green before proceeding to the next vertical tracer slice.
- **Why**: Catching regressions immediately keeps debugging costs near zero.

---

<a id="src-tdd-anti-rationalization-guardrails"></a>
###### Anti-Rationalization Guardrails

| Tempting Rationalization | Binding Rule | Engineering Rationale |
|---|---|---|
| *"I'll write the implementation first, then add tests."* | **Forbidden: test must be written and observed failing first.** | Tests written after code tend to mirror implementation bias and miss edge-case failures. |
| *"I can mock this internal helper to test the private method."* | **Test only through public seams.** | Mocks on private internals cement architectural rigidity and hide real integration bugs. |
| *"I will write all 15 test cases before writing any code."* | **Vertical tracer slicing: one test at a time.** | Bulk tests lock in premature interface assumptions before real implementation learnings. |
| *"The test passed on the first run without changes."* | **Investigate immediately: tautological or wrong test.** | A test that passes without implementation changes is asserting something already true. |
