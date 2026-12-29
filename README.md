# Session Relay — Android AI Connect lifecycle lab

An independent Kotlin Android host and a small browser app that integrates the published [AI Connect SDK](https://github.com/tensorpass/aiconnect) v0.1.30. It addresses the missing native completion signal highlighted in [issue #1708](https://github.com/tensorpass/aiconnect/issues/1708), without claiming that a browser callback authorizes anything in the Android process.

**Status:** research prototype; full debug APK assembled and signed, Android JVM tests and browser integration tests passed. Real-wallet device validation remains pending. See [evidence/RESULTS.md](evidence/RESULTS.md) for executed checks and outstanding real-device validation. This is not an official TensorPass feature or a patch to its wallet.

## What it does

- Starts an AI Connect page in an AndroidX Custom Tab. A short-lived attempt ID persists before navigation so the host can recover after process recreation.
- Uses the real SDK's `AiConnect.state`, `subscribe`, `connect`, `handOverToApp` and `disconnect` APIs. The browser, not the host, displays connection state. A user-triggered, fixed harmless prompt optionally calls the connected SDK session.
- Offers an explicit return link for approved, declined, canceled or missing-wallet journeys. It records only that the user returned; it never transports wallet credentials or approval status.
- Rejects malformed, unrelated, stale and replayed attempts. Reopening a pending attempt checks the current browser connection anew rather than assuming the old one survived. An in-flight chat ignores stale streamed results after cancellation or connection change.

```mermaid
sequenceDiagram
    participant Host as Kotlin Android host
    participant Tab as Custom Tab / AI Connect
    participant Wallet as TensorPass wallet
    Host->>Host: Persist pending correlation ID
    Host->>Tab: Open configured site + attempt ID
    Tab->>Wallet: SDK status / user-initiated approval
    Wallet-->>Tab: Browser connection state
    Note over Host,Tab: Host may be killed; no reliable native approval event
    Tab-->>Host: User taps return (ID only)
    Host->>Host: Match, expire, consume; mark returned
    Note over Host: Wallet status UNKNOWN
```

## Quickstart: browser

Prerequisites: Node.js 24+, npm, Chromium (for tests).

```sh
npm ci
npm run build
npm run preview -- --port 4173 --strictPort
```

Open http://localhost:4173/ in a supported browser with AI Wallet, or open it from the Android host described below. With no wallet, the page correctly reports that no wallet is connected. For optional key-gated TensorPass features, copy `.env.example` to `.env.local`, set your own public site key and rebuild. See [the upstream site-key documentation](https://github.com/tensorpass/aiconnect#the-site-key). This prototype does not rely on the free-answer or web-sign-in flows. No provider credential or backend is required by this project.

## Quickstart: Android host

Prerequisites: JDK 17 or 21, Gradle 8.11.1, Android SDK platform 35 and build-tools 35.0.0, Android device with a supported browser and optionally the TensorPass app from its official store. The application targets API 35 and has minSdk 23; real TensorPass compatibility must be checked separately.

1. Keep the browser preview running on the development machine.
2. Build, test and install the Android app:
   ```sh
   cd android
   gradle :app:testDebugUnitTest :app:assembleDebug
   adb reverse tcp:4173 tcp:4173
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```
3. Open Session Relay on the device. Tap **Start new browser attempt**. In a supported Android Chromium browser, use **Use TensorPass** and complete approval inside the official TensorPass app. Return to the original browser tab before tapping **Return to app**. The host shows *Returned · browser status unknown*. The browser may remain connected.
4. To target a deployed site, build the web app with a site key for that HTTPS origin, deploy the generated `dist/` to its root, then use `gradle -PlabUrl=https://your-lab.example/ :app:assembleDebug`. The page must build the SDK at the root because the SDK's origin-binding landing can return there. A native build's URL is fixed at build time.

The localhost/ADB workflow is a proposed device test path, not a claim that TensorPass's real Android loopback approval has been run here. If the wallet chooses its own browser rather than the original Custom Tab, the page is a separate context; switch back or start/reopen explicitly. No invisible retry or automatic chat is performed.

## Test commands

```sh
npm ci
npx playwright install --with-deps chromium --only-shell
npm run check
cd android
gradle :app:testDebugUnitTest :app:assembleDebug
```

Optional: set `CHROMIUM_PATH` to a compatible local Chromium executable. Playwright integrates the **real npm SDK** with a deterministic **injected wallet test double** using the public wallet provider boundary. It does not emulate the proprietary app, its cryptography, or actual provider inference. External network access is blocked in those tests. Follow [evidence/DEVICE-TEST-PLAN.md](evidence/DEVICE-TEST-PLAN.md) for the real-wallet device gate.

## Review

- [Postmortem and falsification](POSTMORTEM.md)
- [Technical thesis and acceptance criteria](TECHNICAL-THESIS.md)
- [Threat model and limitations](SECURITY.md)
- [Results and commands](evidence/RESULTS.md)
- [AI assistance disclosure](AI-DISCLOSURE.md)

This original demonstration is independent of TensorPass. No upstream contribution, maintainer endorsement, or native authorization API is claimed. License selection is left to the repository owner before public release.
