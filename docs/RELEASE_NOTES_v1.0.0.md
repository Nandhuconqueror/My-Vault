# MyVault v1.0.0 — Release Notes

**Release Date:** 21 December 2026  
**Platform:** Android (`com.myvault.app`, `minSdkVersion` 24, `targetSdkVersion` 37)  
**Version:** `1.0.0` (`versionCode` 1)

---

## Summary

MyVault v1.0.0 is an offline-first personal digital vault for Android built with React Native CLI (TypeScript), SQLCipher, AES-256-GCM application-layer encryption, and Android Keystore.

## Included Features (Phases 0–10)

1. **Secure Vault & Authentication:**
   - First-launch onboarding, PBKDF2WithHmacSHA256 passcode setup, and rate-limited unlock with exponential backoff.
   - Android Keystore key wrapping for the vault Data Encryption Key (DEK) and SQLCipher database key.
   - Biometric unlock (`BiometricPrompt`) when supported by hardware.
   - Inactivity auto-lock, immediate background lock, and `FLAG_SECURE` screen/snapshot protection.
2. **Payment Cards:**
   - Credit and debit card management with masked numbers by default (`•••• •••• •••• 1234`).
   - Re-authentication required to reveal full card number (15-second auto-hide).
   - Never stores CVV/CVC, PIN, OTP, or banking passwords.
3. **Government & Personal Documents:**
   - Categories: Driving Licence, PAN, Aadhaar (with explicit sensitivity notice), Passport, Voter ID, Other.
   - Encrypted metadata and encrypted image/PDF attachments in app-private storage (`vault_attachments/`).
4. **Payments & Due Tracking:**
   - Payment obligations with integer minor currency units (`INR` default), categories, card linking, and recurrence (one-time, monthly, quarterly, half-yearly, yearly).
   - Dynamic `Upcoming`, `Due Today`, `Overdue`, `Paid`, and `Skipped` status tracking with automatic next-occurrence generation.
5. **Local Reminders:**
   - Offline Android local notifications (`AlarmManager`) with privacy-safe generic lock-screen text (`"You have a MyVault reminder."`).
   - Configurable offsets (`7 days`, `3 days`, `1 day`, `On due date`), snooze, dismiss, and unlock reconciliation.
6. **Calendar & Special Occasions:**
   - Month grid and Agenda views combining birthdays, anniversaries, special days, renewals, and payment due dates.
   - Yearly recurrence with leap-day handling.
7. **Encrypted Backup & Restore (`.mvault`):**
   - Password-protected `.mvault` export and restore using `PBKDF2WithHmacSHA256` + `AES-256-GCM` without exporting Android Keystore keys.

## Signing & Security Notes

- Release APK built at `android/app/build/outputs/apk/release/app-release.apk`.
- Release keystore stored outside the repository at `%USERPROFILE%\.myvault-signing\myvault-release.keystore`. Back up the keystore and passwords securely outside version control.
