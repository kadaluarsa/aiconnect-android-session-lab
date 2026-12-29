# Research postmortem: the callback that does not exist

Date: 2026-12-29. Research sources below are public external reports; no access to TensorPass's private Android app source or telemetry.

## Incident class

An Android host sends a user to a Custom Tab, then a wallet approval flow. The browser can return from the wallet and remain connected while the native host process is killed or no longer observes navigation events. The native app cannot infer successful approval from its own resume or the tab becoming visible.

### Evidence

1. [Issue #1708, initial sample report](https://github.com/tensorpass/aiconnect/issues/1708#issuecomment-8141279598): a third-party experiment compared embedded WebView, Custom Tab and browser. It found that Custom Tabs could preserve browser state when the host was killed after connection; the native host no longer received tab events. It also reported a crash on one older combination.
2. [Maintainer follow-up](https://github.com/tensorpass/aiconnect/issues/1708#issuecomment-8160416293): explicitly asked what happens when Android kills the host during approval and how return-to-host behaves.
3. [Third-party physical-device experiment](https://github.com/tensorpass/aiconnect/issues/1708#issuecomment-8177010340) / [results](https://github.com/KhubaibKhan4/aiconnect-android-host-sample/blob/main/RESULTS.md): Xiaomi / Android 13 / Chrome 159 / TensorPass 0.2.8 / SDK 0.1.27. One killed-host and one live-host run; browser state persisted, no native approval signal, return to original browser tab rather than the native app. No crash in those two runs. Choosing the wallet's own browser instead created another context.
4. [SDK README](https://github.com/tensorpass/aiconnect/blob/main/README.md) and installed npm `@tensorpass/aiconnect@0.1.30` declarations: SDK manages browser connection, origin binding, Android handover and recheck after reload. It exposes current state/subscriptions and a browser chat session; it does not document a native host authorization receipt.

## Hypothesis -> falsification -> refined thesis

| Hypothesis | Finding |
|---|---|
| Killing the host tears down the browser's wallet session | Contradicted by one external physical-device test; cannot generalize to all devices. |
| The host's resume event or a Custom Tab event proves that approval happened | Contradicted by the external report and by the lack of such an SDK contract. |
| Sending a native callback with “connected=true” solves authorization | Rejected by design: custom-scheme URLs may be invoked by another app, and browser permissions are scoped to origin. |
| A persisted, expiring native UX attempt and explicit return can reduce ambiguous navigation without inventing native authorization | Implemented; local tests cover the data boundary. Real device acceptance remains required. |

## Trade-offs

No attempt to reimplement TensorPass transport, create a native SDK, or compete with the existing sample's WebView comparison. The browser remains authoritative for its own connection; the host's UI avoids “connected” entirely. This sacrifices a native authorization badge but avoids incorrect security assumptions. The product value is a safer reference pattern for Android developers embedding a visitor-funded AI feature, not a claim of proven conversion uplift.

## Measurement plan

On a real device, record browser reload indicator, browser SDK state, native PID and native attempt phase for each manual scenario. Compare baseline (host relying on tab visibility) with this implementation. The success metric is zero false native authorization claims by construction, plus return completion and recoverability for a matching unexpired attempt. Track successful return count / trials, failure categories, and time to recover. Do not infer production impact from a small lab run.
