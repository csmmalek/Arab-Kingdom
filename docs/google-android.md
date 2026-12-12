# Google login on Android — repair and verification boundary

## Confirmed cause in previous APK builds
`js/firebase/auth.js` refuses popup OAuth on native Capacitor (correct: Google does not support embedded WebView OAuth), but previously only looked for a FirebaseAuthentication native plugin. The Android workflow did not install that plugin at all. The result was `auth/capacitor-google-native-plugin-required`, before any Google credential could be obtained.

## Repair
- Install/pin `@capgo/capacitor-social-login` 9.0.2 alongside Capacitor9.1.1 during Android CI. Run native sync and assert the plugin appears in native settings and registration before building.
- Include local MIT Capacitor registerPlugin bridge, lazy loaded only for native Google login. No SDK CDN for this new bridge. Other Firebase SDK CDN dependencies are unchanged.
- Keep old FirebaseAuthentication support if already present. Otherwise use installed SocialLogin native Google Credential Manager integration, initialized with existing **public Web OAuth client ID** from firebase-applet-config.json.
- Request only Google sign-in identity (no extra Google API scopes, no browser popup in Android, no access-token authorization requiring custom Activity). ID token is passed to Firebase GoogleAuthProvider then signInWithCredential or linkWithCredential. No Google profile alone is accepted as a session and no wallet is uploaded or changed.
- Prevent repeated login taps, allow retries after failure/cancellation, redact raw native errors and explain missing Android console registration separately. Existing browser popup behavior remains unchanged.
- Supabase account screen is still separate and email-only; this fix is for the existing Google button in the Firebase account screen. No account migration/automatic provider linking added.

## External setup still needs actual device verification
Native plugin installation fixes the confirmed packaging defect, but cannot authorize a signing certificate in Google Cloud by itself. The Google project must have:
1. Google sign-in enabled in Firebase Authentication.
2. A **Web application** OAuth client matching `oAuthClientId` used for ID token audience (the existing ID's type cannot be verified from its string).
3. An **Android** OAuth client for package `com.arabkingdom.game` and exact signing **SHA-1** of the installed APK. Register both debug and production certificates as applicable. Use the public `apk-signature.txt` attached to that release. Never publish/store a private keystore or password.
4. Appropriate OAuth consent/test-user configuration, and a device with current Google Play services and a Google account.

No Google Cloud admin connector/credentials were used to edit external configuration. No real Google account login or physical-device success is claimed. Java native compilation/signature validation in CI, bridge unit tests and browser regressions are distinct from an end-to-end Google login.

171 unit tests pass, including bridge configuration/initialization reuse, native token extraction, missing token rejection, cancellation/config/network failures, duplicate in-flight prevention and workflow registration assertions. Existing web/legacy-native branch tests remain passing. Dependency licenses and source information: `js/vendor/GOOGLE-NATIVE-NOTICE.md`.

## Device screenshot follow-up
The user's device screenshot displayed `auth/popup-closed-by-user`. This proves the app surfaced a closed/cancelled flow, not successful Google login, and does not prove deliberate user cancellation or a specific SHA/OAuth configuration defect.
- Translate cancellation/popup blocking/no-account errors, without asserting the user intentionally dismissed login.
- Standard native chooser remains default. After a native cancellation or no-account response, the NEXT explicit tap offers the alternate bottom chooser, all accounts enabled, auto-select disabled, force prompt enabled. Never automatically reopens login after cancellation.
- Configuration-error detection precedes cancellation text to avoid masking an explicit setup failure that also contains cancellation wording. No raw token/error content is shown.
- Added tests for alternate chooser options, bounded explicit retry and error precedence. 173 unit tests pass. This is a compatibility workaround plus clearer diagnostics, not proof that the underlying device/external-console issue is resolved.
