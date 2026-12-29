# Verification record — 2026-12-29

## Executed locally

| Gate | Result | Evidence |
|---|---|---|
| SDK dependency install | PASS | npm package @tensorpass/aiconnect 0.1.30, lockfile integrity in environment.txt |
| Web return-link unit tests | 3/3 PASS | web-check.log |
| Vite production bundle | PASS | web-check.log, 319 transformed modules |
| Chromium integration tests | 8/8 PASS | web-check.log, real SDK + injected deterministic wallet fixture |
| Kotlin navigation core | 11/11 PASS | kotlin-jvm-tests.log, Kotlin 2.0.20 embedded compiler and JUnit 4.13.2 |
| Android Kotlin source compilation | PASS, limited | android-source-compile.log; platform 35 android.jar, AndroidX Browser 1.8.0 classes.jar and equivalent temporary BuildConfig; no resources, dex or APK packaged |
| npm production dependency audit | 0 reported vulnerabilities | npm-audit.json; point-in-time, does not attest build or native dependencies |
| Full Android Gradle build | PASS | Gradle 8.11.1 / AGP 8.9.2 / Kotlin 2.1.20; :app:testDebugUnitTest and :app:assembleDebug succeeded, 11/11 JUnit tests passed again |
| Debug APK verification | PASS | ZIP integrity, package metadata and APK signature v1/v2 verified; see android-gradle-build.log |
| Physical Android wallet test | NOT RUN | ADB reported no attached devices; no physical device or wallet account accessible |
| GitHub Actions | PENDING | Local Gradle and browser checks verified; remote CI must be verified separately |

**22 actual passing test cases**: 3 browser utility tests + 8 real SDK consumer integration tests in Chromium with a wallet fixture + 11 Kotlin/JVM tests. This is not proof of native runtime or real-wallet behavior. The follow-up additionally produced and cryptographically verified an installable-format debug APK; it has not been installed on a real device here.

## Conditions

- Node 24.24.0, JDK runtime 21.0.13.1, SDK package v0.1.30, Vite 8.4.6, Playwright 1.66.1.
- The default Chromium binary was missing; the Playwright CDN download also failed. A Chromium headless shell from the npm @sparticuz/chromium package was available and executed the tests with `CHROMIUM_PATH` pointing to its executable. The test suite has no dependency on this fallback package; normal CI uses Playwright's browser.
- Chromium requests to non-local hosts were blocked during tests. The deterministic WalletProvider test double exposes status, connect, link event, disconnect, and chat. Reload persistence is from fixture storage only, not a real wallet test.
- Initial Gradle dependency resolution failed. On the follow-up run, official Gradle distribution, Android platform/build tools and Corretto JDK 21 were downloaded. The Gradle distribution checksum matched its published SHA-256. A loopback-only relay fetched Maven artifacts over HTTPS from official Google Maven, Maven Central and Gradle Plugin Portal repositories. A temporary copy changed only repository URLs to the local relay; the version-controlled project retains normal HTTPS repositories. The actual Gradle application build and unit tests succeeded in 16m 15s. The temporary relay is not part of the application, repo, or CI. No Android device was attached.
- The initial Android core and source checks used the Kotlin compiler from the Gradle distribution and the official API 35 and AndroidX Browser jars. The follow-up ran the actual Gradle app build, including all 11 Android JVM tests. These are the same cases, not 11 additional unique tests. See android-gradle-build.log and android-gradle-junit.xml.
- Screenshots below are from actual Chromium running the production bundle with the labeled fixture wallet (not the proprietary TensorPass wallet or an Android device).

## Fixture screenshots

| Before approval | After approval + fixture chat |
|---|---|
| ![Not connected](browser-before-approval-fixture.png) | ![Connected in browser, fixture answer](browser-after-approval-fixture.png) |

## Submission gate

The source repository is ready for owner review and CI execution. **Not yet ready to claim end-to-end Android success or submit as a validated contribution.** Run the [physical device test matrix](DEVICE-TEST-PLAN.md) with the verified debug APK, verify remote CI, then share the reviewed independent repository. The third-party device observations are credited in POSTMORTEM.md.

A private repository was created under the applicant's authenticated GitHub account as part of this iteration. No public release, upstream issue/PR or recruiter communication has been made.
