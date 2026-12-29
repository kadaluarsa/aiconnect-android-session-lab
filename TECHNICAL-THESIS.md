# Technical thesis

**For Android applications that delegate AI Connect to an external browser session, reliable UX reconciliation and actual wallet authorization are distinct concerns. Persist only the navigation attempt in the native host, and let the SDK in the browser decide whether its AI session is connected.**

## Invariants

1. Native state is absent, pending, returned or expired. No browser or deep-link data can turn it into an authorized native state.
2. The browser can send a correlation ID, not a provider name, token, approval proof, answer or credential. A matching ID means only that a corresponding navigation was observed.
3. Persistence precedes launch; an unknown persistence result prevents launch. A returned attempt is consumed, replacement invalidates an older attempt, and wall-clock rollback fails closed.
4. A missing or malformed attempt never constructs a return URI. The route is fixed; no supplied redirect is followed.
5. Chat is manually initiated only while the actual SDK reports connected. In-flight results are ignored after an observed link/session change or explicit cancel, including a late response from a non-cooperative test transport.
6. A new page builds a new SDK client and asks for status rather than reading previously persisted app authorization.
7. Native host does not receive account identifiers or inference responses. This demonstration never opens provider credentials.

## What would falsify the design?

- Any code path in which a native screen claims an AI account is authorized purely from a callback.
- A malformed, mismatched, expired or replayed link changes the active attempt to returned.
- After browser cancellation or a detected connection change, a delayed chat response overwrites the cancellation message.
- A real-device test cannot return to the host from the Custom Tab, or a device-specific flow makes the pending attempt unrecoverable: document it and revise navigation or support rather than misrepresent it.
- An official native approval/attestation contract appears in future SDK releases; reevaluate the architecture against that supported mechanism.

## Scope of the thesis

The shipped code verifies several model/consumer invariants with repeatable tests. A real Android process-death experiment is still necessary for claims about on-device handoff reliability. Even a visually connected browser is not durable proof that a later provider call will succeed. Native authorization is deliberately out of scope.

The reference lab trades convenience for correctness and minimizes product-specific integration surface. It is not a transactional security protocol, authentication scheme, credential bridge, replacement wallet, or production release.
