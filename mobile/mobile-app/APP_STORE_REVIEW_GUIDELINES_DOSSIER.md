# Nahom — Apple App Store Connect Review Dossier

> **INSTRUCTIONS FOR RELEASE MANAGER / APP PUBLISHER**  
> Copy and paste the sections below directly into **App Store Connect** under:  
> **App Store > Version > App Review Information (Sign-in information & Notes)**.

---

## 1. Sign-In Information (Mandatory for Reviewers)

| Field | Configuration / Value |
| :--- | :--- |
| **Sign-in required** | `[x] Checked` |
| **Option A (Phone OTP)** | **Phone:** `9999999999` (Country: India `+91 9999999999`) <br> **OTP Code:** `1234` *(4-digit OTP)* |
| **Option B (Community Admin Email)** | **Email:** `naveenpv5886@gmail.com` <br> **Password:** `123456` *(or `1234`)* <br> **Community:** Nexus Community (Role: Community Admin) |
| **Option C (Resident Email)** | **Email:** `naveen@atominosconsulting.com` <br> **Password:** `123456` *(or `1234`)* |
| **iOS Build Number** | The build you attach to this version. `app.json` is at version `1.0.12` (build `31`), but the native `ios/Nahom/Info.plist` still says `1.0.8` (build `30`) — align both and use a number higher than the last upload. |
| **Backend Environment** | `https://nahom.e3esg.com` |
| **Notes / Instructions** | *See the "Review Notes for Apple Review Team" section below.* |

---

## 2. Review Notes for Apple Review Team (Copy to App Review Notes)

```text
Dear Apple Review Team,

Thank you for reviewing the Nahom app (com.atominosconsulting.nahom). Nahom is a private community and resident management system designed for physical gated residential communities and apartment societies.

To facilitate your evaluation of all app functionality, we have provided active demo credentials with full Community Admin and Resident access in the "Nexus Community", pre-populated with realistic community data (residence unit, active passes, notices, amenity slots, and maintenance statements).

---
DEMO ACCOUNT CREDENTIALS (TWO CONVENIENT SIGN-IN OPTIONS):

OPTION 1 — PHONE NUMBER + OTP:
- Select Phone tab on Sign In screen
- Mobile Number: 9999999999 (Country: India +91)
- Static OTP: 1234 (4 digits)
- Role: Community Admin (Nexus Community)

OPTION 2 — COMMUNITY ADMIN EMAIL:
- Email: naveenpv5886@gmail.com
- Password: 123456 (or 1234)
- Email OTP: 123456
- Role: Community Admin (Nexus Community)

OPTION 3 — RESIDENT DEMO ACCOUNT:
- Email: naveen@atominosconsulting.com
- Password: 123456 (or 1234)
- Email OTP: 123456

Backend Server Environment: https://nahom.e3esg.com (Dedicated live Nahom backend)

DEVICE COMPATIBILITY NOTE:
Nahom is a native Universal iOS Application (supportsTablet: true). It runs natively full-screen on iPad in portrait and landscape; on large screens the content is centred at a readable maximum width on the app background.

STEP-BY-STEP REVIEW WALKTHROUGH:

1. LOGIN & AUTHENTICATION (Guideline 4.8 & 2.1):
   - Launch the app.
   - You may log in using Phone + OTP (Phone: 9999999999, OTP: 1234) OR Community Admin Email (Email: naveenpv5886@gmail.com, Password: 123456).
   - "Sign in with Apple" is also natively available on this screen.
   - Upon sign-in, you will land directly on the Dashboard for Nexus Community.

2. VISITOR MANAGEMENT & ACCESS CONTROL:
   - From the Dashboard, tap "Visitor Passes" -> "+ Invite Visitor".
   - Fill in a sample visitor name (e.g. "John Delivery") and select an entry time.
   - Tap "Generate Pass" to generate a secure, scannable QR pass with entry validation code.

3. COMMUNITY NOTES & UGC SAFETY (Guideline 1.2 Compliance):
   - Tap the bottom navigation bar or menu -> "Community Notes".
   - Under the "All Notes" tab, view 24-hour neighbor updates.
   - Tap the Flag icon on any neighbor's note to test the in-app "Report Note" modal (provides clear categorization of violations).
   - Tap the UserX icon to test "Block Neighbor", which immediately filters out and hides all content from that resident.
   - Switch to "+ Publish Note" to view our prominent zero-tolerance Community Conduct & EULA standards notice.
   - Reports are delivered to the Nahom moderation team (support report queue) with the content ID, author, excerpt and reason; the user sees a failure message if delivery fails.
   - Direct messages: open any resident chat from the Directory. The header has a Flag (Report conversation) and a UserX (Block resident) button; a blocked resident's messages are hidden and the composer is replaced by an Unblock bar.
   - Notice Board: open any notice -> Comments. Each comment from another resident has a Flag (Report) and a UserX (Block) button; blocked users' comments are hidden immediately.

4. REAL-WORLD SERVICES & BILLING (Guideline 3.1.3(e) Compliance):
   - Navigate to "Billing" -> "Community Maintenance Wallet".
   - Online top-up is offered only when the community has set up its payment account. If it has not, "Add Money" is shown disabled with a short notice asking the resident to contact their community management; nothing in the app is broken or hidden behind payment.
   - In accordance with App Store Review Guideline 3.1.3(e) (Goods and Services Outside of the App), all payments within Nahom (such as maintenance assessments, utility dues, clubhouse rental deposits, and society maintenance wallet recharges) are strictly for physical property services consumed in the real world outside of the app. The app sells NO digital goods, digital tokens, or virtual unlocking of features.

5. AI ASSISTANT ("NEXA"):
   - Tap "AI" in the bottom navigation bar (or swipe the bar to it). On first use a consent sheet discloses that requests are sent to Google Gemini (a third-party AI service) and asks for explicit permission ("Agree & Continue" / "Not Now"). The rest of the app works without it. Consent can be withdrawn any time in Settings -> AI Assistant data sharing.
   - Type a question, tap the microphone to dictate it, or tap the waveform button for a live voice conversation. Try: "How do I book the tennis court?" or "Show my maintenance bills".
   - Speech is transcribed by iOS speech recognition only while the microphone is active. The voice list (sparkle icon in the Nexa header) offers generic voices such as "Atlas" and "Aria".

6. ACCOUNT DELETION (Guideline 5.1.1(v) Compliance):
   - Tap "Settings" in the bottom navigation bar -> scroll to "Account Management" -> red "Delete Account".
   - Confirming permanently purges the user's profile, device tokens, and session data from our backend servers via DELETE /api/v1/users/me.

7. PERMISSIONS (Guideline 5.1.1):
   Every permission is requested only at the moment a feature needs it, and the app keeps working if it is declined.
   - Camera: scanning a visitor QR pass, or taking a photo for a complaint, receipt or profile picture.
   - Photo library: choosing a photo to attach.
   - Microphone & speech recognition: only while dictating to, or talking with, Nexa.
   - Location (while in use only): only when tapping "Current Location" in Profile to suggest a city. No background location.
   - Contacts: only when picking a contact to fill a visitor's or staff member's name and phone; contacts are never uploaded.
   - Calendar: only when adding a community event to the calendar.
   - Motion: only when "Shake for SOS" is turned on.

If you have any questions or require additional test configurations during your review, please do not hesitate to contact us at:
Support Email: support@nahom.com
Website: https://nahom.e3esg.com

Thank you for your assistance.
```

---

## 2a. App Privacy Labels (App Store Connect → App Privacy)

These match `NSPrivacyCollectedDataTypes` in `ios/Nahom/PrivacyInfo.xcprivacy` and `app.json`. Tracking: **No** for everything; no third-party advertising or analytics SDKs are included.

| Data type | Collected for | Linked to user | Notes |
|---|---|---|---|
| Name | App Functionality | Yes | Resident / staff profile |
| Email Address | App Functionality | Yes | Sign-in with OTP, account |
| Phone Number | App Functionality | Yes | Sign-in with OTP, visitor and staff contact |
| User ID | App Functionality | Yes | Account identifier |
| Photos or Videos | App Functionality | Yes | Profile photo, complaint and notice attachments |
| Other User Content | App Functionality | Yes | Complaints, notes, visitor entries |
| Customer Support | App Functionality | Yes | Report-an-issue / help requests |
| Purchase History | App Functionality | Yes | Wallet top-ups and dues payments (processed by Razorpay; card data is never stored by Nahom) |
| Audio Data | App Functionality | No | Nexa voice: streamed for live transcription and replies, not stored |
| Precise Location | App Functionality | No | Only while in use, only when the user taps "use my location" on Profile to fill in hometown |
| Crash Data | App Functionality | No | Client error reports sent to the Nahom backend |

Not collected: Contacts (a picked contact only fills a form field on the device), Health, Financial Info (card numbers), Browsing/Search History, Device ID for tracking, Advertising Data.

---

## 3. Guideline Policy Justification Matrix

### Guideline 1.2 — User-Generated Content (Safety)
- **Content Filtering & EULA**: Published community guidelines state zero tolerance for harassment, hate speech, vulgarity, or defamation.
- **Reporting Mechanism**: `<ReportNoteModal>` (community notes and notice comments) submits categorized reports through `submitContentReport` to the `/support/reports` queue monitored by the Nahom team. Delivery failures are surfaced to the user and the sheet stays open for retry.
- **Blocking Mechanism**: The `blockResident` storage utility lets users block abusive authors; their notes and notice comments are hidden immediately from the user's feeds.
- **Published contact**: support@nahom.com.

### Guideline 2.1 — App Completeness
- **Zero Placeholder Data**: All placeholder texts ("Lorem Ipsum", "Coming Soon") have been audited and eliminated.
- **Full ATS Compliance**: All production network traffic is routed via strict TLS 1.2+ HTTPS (`https://nahom.e3esg.com`).
- **Gated Access Resolution**: Pre-configured demo Community Admin and Resident accounts provided in App Review Information.

### Guideline 2.3.10 — Accurate Metadata & Platform Neutrality
- No mentions of competing mobile platforms (Android, Google Play) inside iOS UI.
- Update dialogs dynamically render "Open App Store" on iOS and route directly to the official Apple App Store ID (`https://apps.apple.com/app/id6809765747`).

### Guideline 3.1.3(e) — Goods and Services Outside of the App
- All payments collected through Razorpay/UPI in Nahom are strictly for real-world physical property services (common area electricity, landscaping, security personnel fees, physical facility reservations).
- No digital content, in-app features, or virtual consumable coins are sold.

### Guideline 4.0 — Design & Device Layout (iPad & Compact Viewport)
- Continuous scrolling enabled across all form factors (`scrollEnabled={true}`).
- Adaptive layout scaling based on screen height (`useWindowDimensions`) ensures all controls, buttons, and legal links remain visible and accessible on both iPhone and iPad in compatibility mode.

### Guideline 4.8 — Sign in with Apple
- Native `AppleAuthentication.AppleAuthenticationButton` is displayed with equal prominence alongside Google Sign-In on the iOS authentication screen.

### Guideline 5.1.1 — Privacy & Info.plist
- All permissions requested (`NSCameraUsageDescription`, `NSLocationWhenInUseUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`, `NSContactsUsageDescription`) feature specific, contextual purpose explanations.
- Permissions are requested only when the user taps corresponding features (contextual prompt timing).
- All custom pre-permission dialogs strictly use neutral wording ("Continue" or "Next"), completely avoiding coercive terms ("Allow Camera" or "Enable Camera").

### Guideline 5.1.1(v) — Account Deletion
- In-app Account Deletion is provided on `AccountScreen`, `SettingsScreen`, and `NoCommunityScreen`.
- Triggers immediate backend permanent purge via `DELETE /api/v1/users/me`.

### Guideline 5.1.2(i) — Third-Party AI Data Sharing
- `AiDataConsentModal` is shown before first use of the AI Assistant. It names Google Gemini, lists what is shared (voice/text requests and the community context needed to answer), states the purpose, links the Privacy Policy, and requires explicit agreement. Declining leaves all other app features available.

### Guideline 5.1.2 — Privacy Manifest
- `privacyManifests` in `app.json` declares required reason APIs (`UserDefaults`: `CA92.1`, `FileTimestamp`: `C617.1`, `SystemBootTime`: `35F9.1`, `DiskSpace`: `E174.1`).
- `NSPrivacyTracking`: false.
