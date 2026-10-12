# UniConnect - Legal & Privacy Technical Audit

**Date:** 13 October 2026 · **Scope:** `SRM_SocialNetwork/` (Expo 57 app) and `Backend/` (Express + Prisma API) at the
state of the "legal, deletion and push" work (Progress.md phase 17).

> **This is a technical and compliance review, not legal advice.** It checks what the code actually does
> against what the in-app legal documents say, and lists what a store submission needs. The texts in
> `SRM_SocialNetwork/content/legal/` were written to match the app's real behaviour, but they must be
> reviewed and approved by a **qualified lawyer** (Indian data-protection / IT law, plus EU and US counsel
> if you serve users there) before release.

Laws and policies checked against: India DPDP Act 2023 (and draft DPDP Rules), IT Act 2000 and the IT
(Intermediary Guidelines) Rules 2021, GDPR / UK GDPR, CCPA/CPRA, Google Play Data safety + User Data +
account-deletion policy, Apple App Store Review Guidelines 5.1.1 (incl. account deletion) and App Privacy
details, COPPA.

---

## 1. Data collected vs. disclosed

Method: every Prisma model and column (`Backend/prisma/schema.prisma`), every service that writes data,
the server logs, the app's storage (`lib/storage.ts`, `expo-image` cache), permissions and SDKs were
compared with `content/legal/dataInventory.ts`, which drives both the **Data We Collect & Why** screen and
the Privacy Policy summary (so those two cannot drift apart).

| Data (where in code) | Disclosed | Notes |
|---|---|---|
| Email, role, university, verification status (`users`) | Yes | Never serialized to other members (`serializers.ts`) - verified by suites |
| OTP codes (`otp_codes`, bcrypt hash) | Yes | **Fixed:** codes were kept forever; now deleted after 24 h (`retention.service.ts`) |
| Refresh tokens + IP + user-agent (`refresh_tokens`, SHA-256 hash) | Yes | **Fixed:** rows were kept forever; now deleted 30 days after expiry |
| Google `googleSub`, name, picture (`auth.service.ts`) | Yes (conditional) | Google sign-in is feature-flagged off |
| Consent records (`user_consents`, IP, UA) | Yes | New; append-only (trigger) |
| Name, photo (Cloudinary), department, branch, prefix, designation, bio | Yes | Photo picker: `exif: false`, re-encoded on device |
| Date of birth, gender | Yes | Private to the account (verified by suites) |
| Posts, photos, confessions (author stored), comments, likes, up-ranks, votes, quiz answers, participation, join requests | Yes | Confession authorship storage is disclosed |
| Connections, message requests, messages, read markers | Yes | Messages are **not** E2E encrypted - disclosed |
| Notifications (`notifications`) | Yes | |
| Push token, platform, app version (`push_tokens`), preferences (`notification_preferences`) | Yes | New |
| Deletion requests (`deletion_requests`) | Yes | Kept after erasure as evidence - disclosed |
| Server request logs (morgan `combined`: IP, UA, URL incl. search terms; logger: email recipients) | Yes | Retention is a placeholder (`[LOG_RETENTION_PERIOD]`) |
| On-device: tokens (SecureStore; **localStorage on web**), theme / last tab / primer flag, image cache | Yes | |
| Location, contacts, camera, mic, advertising ID, analytics, crash reports | Not collected | Confirmed: no such SDKs or permissions |

**Discrepancies found and fixed in this pass**

- `app/about.tsx` claimed "campus-wide peer moderation" (no reporting exists), that PostgreSQL RLS guards
  private discussions (Express is the real authorization boundary), and listed `.edu` / `srmist.edu.in`
  domains. Rewritten to accurate statements.
- `app/(tabs)/notifications.tsx` said push notifications were "not built" - updated.
- `app/settings.tsx` had two **fake** notification toggles (local state only, never saved, "Campus Weekly
  Digest" does not exist) and a dead "Campus Domain Verification" row. Replaced by real screens.
- Indefinite retention of OTP codes and session rows (see table) - fixed with a retention sweeper.
- iOS photo-library purpose string mentioned profile pictures only, but post photos use it too - fixed
  in `app.json`.

## 2. Third-party SDKs and services vs. disclosed

| SDK / service | What leaves the device / server | Disclosed in |
|---|---|---|
| Railway (API + Postgres hosting, logs) | All server-side data | Privacy §5, Data screen |
| Cloudinary (signed direct upload) | Photos | Privacy §5, Data screen |
| Brevo (email; Gmail API / Resend are configurable alternatives) | Email address, OTP, deletion acknowledgement | Privacy §5 - **update the provider list if you switch** |
| Expo push service (`expo-notifications`) -> FCM / APNs | Push token, notification title/body (never message text) | Privacy §5, §14 |
| Google Sign-In (`expo-auth-session`, off) | Google ID token | Conditional, disclosed |
| `expo-image`, `expo-secure-store`, `expo-haptics`, gesture/reanimated/etc. | Nothing (on-device) | - |
| Supabase | **Development database only** | Not disclosed - see risk M7 |

No analytics, attribution, advertising or crash-reporting SDK is in `package.json`. `expo-application`
(transitive) adds the Play Install Referrer service permission; the app never reads the referrer.

Open-source attributions: `scripts/generate-licenses.js` -> `content/legal/openSourceLicenses.ts`
(56 direct packages with version / licence / source link; 566 others grouped by licence). Re-run after
every dependency change.

## 3. Permissions vs. justification

**Android** (merged release manifest of the last build + this change's `app.json`):

| Permission | Source | Justification / status |
|---|---|---|
| `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE` | RN / Expo | Normal permissions; haptics use vibrate |
| `POST_NOTIFICATIONS` (Android 13+) | `app.json` (new) | Requested only from the explainer (Activity tab / Settings), never on first launch |
| `RECEIVE_BOOT_COMPLETED` | `expo-notifications` | Added by the library for scheduled notifications (none used) |
| `READ/WRITE_EXTERNAL_STORAGE` (maxSdk 32) | `expo-image-picker` | Legacy photo picking on Android <= 12 |
| `SYSTEM_ALERT_WINDOW` | RN template | **Now blocked** (`blockedPermissions`) - was in the release manifest; only the dev menu needs it |
| `USE_BIOMETRIC`, `USE_FINGERPRINT` | `expo-secure-store` | **Now blocked** - biometric-protected storage is not used |
| `CAMERA`, `RECORD_AUDIO` | - | Blocked (were already removed) |
| `BIND_GET_INSTALL_REFERRER_SERVICE` | `expo-application` | Not used by the app; harmless, but answer "no" for install-referrer data |

**iOS** (`app.json` / config plugins): `NSPhotoLibraryUsageDescription` (fixed text, see §1); push
entitlement `aps-environment` from the `expo-notifications` plugin; no camera / microphone / location /
tracking strings, and none needed. **Action:** confirm Apple's privacy-manifest (required-reason API)
report in the first EAS iOS build; add `ios.privacyManifests` in `app.json` if Xcode reports missing reasons.

## 4. Consent flow

Built:
- Sign-in screen: unticked checkbox "I am 18 or older and agree to the Terms & Conditions and Privacy
  Policy", with both documents readable while signed out. The code cannot be requested without it (also for
  Google sign-in). The server records the accepted versions, time, IP and user-agent when the code is
  verified (`user_consents`, source `SIGNUP`).
- Consent gate (`app/consent.tsx`): any signed-in account whose newest consent is older than the versions
  in `Backend/src/config/legal.ts` (or missing - every account created before this change) is held on the
  consent screen until it accepts (source `REPROMPT`) or signs out. Bumping a version re-prompts everyone.
- Notification permission is separate, explained first, and revocable in Settings and the OS.
- Server rejects consent to any version other than the current one, and without the age confirmation.

Gaps / action items:
- **G1 - age is self-declared** (checkbox + student date of birth). There is no stronger age assurance.
  Acceptable for an 18+ service in most readings, but confirm with counsel.
- **G2 - faculty may skip date of birth**, so their age rests on the checkbox only.
- **G3 - consent withdrawal for the core service = account deletion.** There is no "withdraw consent but
  keep reading" mode; disclosed in Privacy §10.
- **G4 - "consent" vs "contract".** The documents describe both bases (DPDP is consent-centric; GDPR uses
  contract). Counsel should confirm the wording of Privacy §4 for your target markets.

## 5. Account deletion flow

Built (`app/delete-account.tsx`, `Backend/src/services/deletion.service.ts`):
explanation of what is deleted vs. kept (with reasons) -> re-authentication by an emailed code (`REAUTH`
purpose; such codes are refused by the sign-in endpoint) -> optional reason -> final confirmation ->
`deletion_requests` row (`PENDING`). One open request per user is enforced by the database
(`pendingKey` unique + CHECK) and the service, also under races. Pending status is shown in the app and in
Settings, with **Cancel** while pending. An acknowledgement email is sent (all four email providers).
Nothing is hard-deleted.

Admin API for the future dashboard (`Backend/src/routes/admin.routes.ts`, admins = `config/admin.ts`,
others get 404): list / get / `approve` / `reject` (note required, shown to the user) / `complete`.
`complete` deactivates the account, revokes sessions and removes push tokens.

| Requirement | Status |
|---|---|
| Apple 5.1.1(v): deletion can be **initiated in the app** | Yes |
| Google Play: in-app path **and** a web resource to request deletion | **In-app only - web page missing (High, R2)** |
| Users told what is deleted / retained and why | Yes (screen + Privacy §8) |
| Re-authentication | Yes (emailed code) |
| Processed within a stated time | 30 days stated; **processing is manual** (R3) |
| Push tokens removed on deletion and on sign-out | Yes (and on logout-all, and when Expo reports the device unregistered) |

## 6. Store checklists

### Google Play - Data safety form (suggested answers)

*Collected* = sent off the device. *Shared* = transferred to a third party other than a service provider
acting for you (Railway, Cloudinary, Brevo, Expo, Google/FCM are service providers) -> **Shared: No** for all.

| Data type | Collected | Required / optional | Purposes |
|---|---|---|---|
| Personal info - Name | Yes | Required | App functionality, Account management |
| Personal info - Email address | Yes | Required | App functionality, Account management, Fraud prevention / security |
| Personal info - User IDs | Yes | Required | App functionality, Account management |
| Personal info - Other info (date of birth, gender, department, designation, bio) | Yes | Required (bio optional; DOB optional for faculty) | App functionality, Account management |
| Photos and videos - Photos | Yes | Optional* | App functionality |
| Messages - Other in-app messages | Yes | Optional | App functionality |
| App activity - App interactions | Yes | Optional | App functionality |
| App activity - In-app search history | Yes (server logs only) | Optional | Fraud prevention / security, Analytics: **No** |
| App activity - Other user-generated content | Yes | Optional | App functionality |
| Device or other IDs | Yes (push token) | Optional | App functionality |
| App info and performance - Diagnostics | Yes (server request logs) | Required | App functionality, Fraud prevention / security |
| Location, Financial, Health, Contacts, Calendar, Audio, Files, Web browsing | **No** | - | - |

\* Profile photo is required at registration while photo upload is enabled - answer "Required" for Photos if
that rule stays.

Security section: data encrypted in transit **Yes**; users can request deletion **Yes** (provide the web
URL, R2); independent security review **No**; Families policy **N/A** (18+ app - set the target audience
to 18+ in Play Console).

### Apple App Privacy ("nutrition label")

- **Data Used to Track You:** none.
- **Data Linked to You** (purpose for all: *App Functionality*; plus *Other Purposes: security* for email):
  Contact Info - Name, Email Address · User Content - Photos or Videos, Emails or Text Messages (in-app
  messages), Other User Content · Identifiers - User ID, Device ID (push token; conservative) · Usage Data -
  Product Interaction · Other Data - date of birth, gender.
- **Data Not Linked to You:** none.
- Age rating: 17+/18+ with user-generated content and unrestricted messaging; Guideline 1.2 requires a way
  to **report and block** objectionable content and users - **not built** (R5).
- Account deletion in app: yes (5.1.1(v)). Privacy Policy URL: required (R2).

## 7. Open placeholders

All defined once in `SRM_SocialNetwork/content/legal/entity.ts` and highlighted in the app until filled:

| Placeholder | Used for |
|---|---|
| `[COMPANY_LEGAL_NAME]` | Operator / data fiduciary in every document, About screen copyright |
| `[REGISTERED_ADDRESS]` | Operator address |
| `[CONTACT_EMAIL]` | Privacy requests, IP notices, deletion questions |
| `[GRIEVANCE_OFFICER]` | Name + contact of the Grievance Officer (IT Rules 2021 r.3(2), DPDP) |
| `[GOVERNING_LAW/JURISDICTION]` | Terms §14, Legal Notice §8 |
| `[DATA_HOSTING_REGION]` | Railway region of the production API + database (added) |
| `[LOG_RETENTION_PERIOD]` | How long Railway keeps request logs on your plan (added) |

Also review (not placeholders): the INR 5,000 liability cap (Terms §12), the 24 h / 15 day grievance
timelines, the 180-day IT Rules retention statement, and "Brevo" if you switch email provider.

## 8. Risks, ranked

### High
- **R1 - Documents not final.** Placeholders unfilled; no legal review yet. Do not publish before both.
- **R2 - No public URLs.** Play requires a web link where users can request account deletion, and both
  stores require a hosted Privacy Policy URL. Host the Privacy Policy, Terms and a "how to delete your
  account" page (in-app steps + email `[CONTACT_EMAIL]`) on a website you control.
- **R3 - Erasure is manual.** `complete` deactivates the account but does not erase rows or Cloudinary
  assets (by design for this phase: "do not hard-delete anything"). Before launch, write and test an erasure
  runbook / script (delete or anonymise the user row and cascades, destroy Cloudinary assets, keep the
  `deletion_requests` and consent rows) and process requests within the promised 30 days.
- **R4 - Minimum age raised to 18** (was 15) on client and server, because the DPDP Act needs verifiable
  parental consent for under-18s. Product decision to confirm: under-18 students can no longer register.
  The dev database has **0** accounts under 18; **check production** (Railway) and decide what to do with any.
- **R5 - No report / block.** Apple 1.2 (UGC apps) and the IT Rules expect users to be able to report
  content and users; there is a Grievance Officer contact but no in-app reporting or blocking.
- **R6 - `SRM_SocialNetwork/LICENSE` is Expo's MIT template** ("Copyright 650 Industries"). It contradicts
  the proprietary-ownership statements in the Legal Notice. Replace or remove it (not changed here - it is
  your licensing decision).

### Medium
- **M1 - Gender is required but used by nothing** (data minimisation, DPDP s.6 / GDPR art.5(1)(c)). Make it
  optional or drop it; the disclosures already say it is not used.
- **M2 - No self-serve export.** Access / portability requests go by email (disclosed). Consider a
  "Download my data" endpoint.
- **M3 - Push after session expiry.** If a session dies on its own (not sign-out), the app cannot unregister
  the token, so the device may keep receiving that account's pushes until another account signs in on it
  or the app is uninstalled. Fix: tie push tokens to the refresh-token family and drop them when the
  family is revoked / expires.
- **M4 - Expo push "enhanced security" off.** Enable it in the EAS dashboard and set `EXPO_ACCESS_TOKEN` on
  the server, so a leaked push token cannot be used by others to send notifications.
- **M5 - Logs contain email addresses and search terms.** Set and document a short retention on Railway,
  or stop logging recipient emails / query strings.
- **M6 - Attributions list licence ids, not full texts.** Strict MIT/BSD compliance wants the copyright
  notice + licence text; consider generating full texts (e.g. a licence-checker step in CI).
- **M7 - Real people's accounts in the Supabase dev database** (the owner and testers). Keep production
  personal data out of dev, or disclose Supabase as a processor.
- **M8 - Sender domain.** OTP / deletion emails come from a `@gmail.com` address via Brevo (fails DMARC
  alignment); verify a domain.

### Low
- **L1 - Web build keeps tokens in `localStorage`** (disclosed). Fine for testing; avoid shipping the web build
  as a product without moving to httpOnly cookies.
- **L2 - iOS privacy manifest** not yet confirmed in a real iOS build (see §3).
- **L3 - Like pushes:** every new like on a post sends a push (category can be turned off). Consider batching.
- **L4 - Not verified on a device:** push delivery, channels, badge, tap-routing and permission dialogs need a
  development / release build on real Android 13+ and iOS devices (see Progress.md).

## 9. What to submit / do next

1. Fill the placeholders, get the texts reviewed, bump nothing (v1.0 is the first published version).
2. Host Privacy Policy, Terms and the deletion page; put the URLs in Play Console and App Store Connect.
3. Configure FCM (Android) and APNs (iOS) credentials in EAS, enable Expo push enhanced security.
4. Complete the Play Data safety form and Apple App Privacy with the answers above.
5. Build the erasure runbook (R3) and the admin dashboard on top of `/admin/deletion-requests`.
6. Decide on R4 (age), R5 (report/block), M1 (gender).
