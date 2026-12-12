# Google Play checklist (US, checked Dec 2026)

1. Deploy to Firebase Hosting and test on a real phone.
2. Fill in privacy.html; use its public URL in Play Console.
3. Package as a Trusted Web Activity with PWABuilder (pwabuilder.com): AAB, target API 36 or higher. Keep the signing key safe.
4. Put /.well-known/assetlinks.json on the site using the Play App Signing SHA-256.
5. Play Console: one-time account fee; new personal accounts need a closed test with 12 testers for 14 days.
6. Target audience: children. Complete Data safety, content rating, Ads = No. Follow the Families policy.
7. Review before submitting: the name (Reels is associated with Meta), YouTube API Services terms for made-for-kids use (including overlays on the player), COPPA.

The old Capacitor 6 config targets an older Android API; do not use it for the store build.
