# Real device verification — required before asserting Android E2E

## Setup

Install the debug host, official TensorPass wallet, and a supported Android Chromium browser. Connect an AI account in the wallet yourself; never record credentials, approval codes, cryptographic bindings, provider tokens or user data. Configure the web origin with the correct site key if required and build the root page. Follow README steps. Record exact SDK, wallet, browser, Android, device and app build versions.

## Test matrix (not yet executed)

| Case | Procedure | Expected evidence |
|---|---|---|
| Happy path | Start in host, Use TensorPass, approve in wallet, return to original tab, check SDK state, optionally send fixed prompt, tap native return | Browser shows connected only if SDK reports it; host records returned, never connected |
| Denial/cancel | Deny or close approval; return | No mistaken browser connected state; host records return only |
| Process death during approval | Record host PID; while wallet visible and host backgrounded use `adb shell am kill io.sessionlab.host`. Verify PID disappeared. Approve. Return from browser. | Record whether tab survived, actual SDK status, restarted host state, accepted attempt; no approval inferred |
| Relaunch without callback | Background or kill host; relaunch via launcher, reopen pending correlation | Same attempt if unexpired; page reevaluates connection |
| Wallet chooses in-app browser | Choose wallet's own browser if offered | Record both browser contexts separately; manual return instructions |
| Browser closes, network off / loopback denied | Block site permission or interrupt connection; reopen | No fake authorization; permission instructions where reported by SDK; safe retry |
| Duplicate or old callback | Save ID from debug-only attempt record or URL; replay a return, then launch a new attempt and replay old ID | Duplicate/mismatch ignored. IDs are not credentials |
| Expired attempt | Wait 15 minutes (or use isolated JVM clock test) then return | Expired ignored; start new attempt permitted |
| Revoke during active chat | Revoke wallet while chat is in progress; observe any status event and late response | If SDK reports a connection change, ongoing response is canceled/suppressed; no automatic retry |
| Real chat | With consent, click fixed test prompt after approval | Record only that a response succeeds/fails, model/provider display if comfortable; no account or token content |

For process death use `am kill`, not `am force-stop` as a substitute. If PID did not disappear, mark that run inconclusive. Repeat at least three times per core case on each available device. Record failures, not only successes.

## Acceptance criteria

- [x] Debug APK builds and signature verifies.
- [ ] APK installs and launches on physical Android.
- [ ] Approval, decline, explicit return and relaunch tested with official wallet.
- [ ] Process-death evidence (before/after PID, browser state, native state).
- [ ] Confirm SDK origin-binding landing behavior in chosen deployment.
- [ ] No authorization assertion in native UI across all scenarios.
- [ ] No leaks in logs/screenshots; record device/browser versions.
- [ ] Publish or share reviewed repository only after owner approval.
