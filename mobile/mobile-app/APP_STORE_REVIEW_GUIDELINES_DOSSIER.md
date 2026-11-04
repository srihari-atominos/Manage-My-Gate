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
| **iOS Build Number** | `24` |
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
This app is designed and targeted as an iPhone-only application (supportsTablet: false). 
If evaluating on an iPad, please review under standard iPhone Compatibility (1x/2x letterboxed) mode.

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

4. REAL-WORLD SERVICES & BILLING (Guideline 3.1.3(e) Compliance):
   - Navigate to "Billing" -> "Community Maintenance Wallet".
   - In accordance with App Store Review Guideline 3.1.3(e) (Goods and Services Outside of the App), all payments within Nahom (such as maintenance assessments, utility dues, clubhouse rental deposits, and society maintenance wallet recharges) are strictly for physical property services consumed in the real world outside of the app. The app sells NO digital goods, digital tokens, or virtual unlocking of features.

5. AI VOICE ASSISTANT:
   - Tap the Floating Microphone button or Voice Assistant icon on the dashboard.
   - Say: "How do I book the tennis court?" or "Show my maintenance bills".
   - The assistant transcribes in real-time via iOS speech recognition and responds with community recommendations.

6. ACCOUNT DELETION (Guideline 5.1.1(v) Compliance):
   - Tap "Account" -> scroll down to the red "Delete Account" button.
   - Confirming permanently purges the user's profile, device tokens, and session data from our backend servers via DELETE /api/v1/users/me.

If you have any questions or require additional test configurations during your review, please do not hesitate to contact us at:
Support Email: support@managemygate.com
Website: https://nahom.e3esg.com

Thank you for your assistance.
```

---

## 3. Guideline Policy Justification Matrix

### Guideline 1.2 — User-Generated Content (Safety)
- **Content Filtering & EULA**: Published community guidelines state zero tolerance for harassment, hate speech, vulgarity, or defamation.
- **Reporting Mechanism**: Real-time `<ReportNoteModal>` allows residents to flag notes with categorized reasons directly into the administration review queue.
- **Blocking Mechanism**: The `blockResident` storage utility allows users to block abusive authors, removing their notes immediately from local feeds.

### Guideline 2.1 — App Completeness
- **Zero Placeholder Data**: All placeholder texts ("Lorem Ipsum", "Coming Soon") have been audited and eliminated.
- **Full ATS Compliance**: All production network traffic is routed via strict TLS 1.2+ HTTPS (`https://nahom.e3esg.com`).
- **Gated Access Resolution**: Pre-configured demo Community Admin and Resident accounts provided in App Review Information.

### Guideline 3.1.3(e) — Goods and Services Outside of the App
- All payments collected through Razorpay/UPI in Nahom are strictly for real-world physical property services (common area electricity, landscaping, security personnel fees, physical facility reservations).
- No digital content, in-app features, or virtual consumable coins are sold.

### Guideline 4.8 — Sign in with Apple
- Native `AppleAuthentication.AppleAuthenticationButton` is displayed with equal prominence alongside Google Sign-In on the iOS authentication screen.

### Guideline 5.1.1 — Privacy & Info.plist
- All permissions requested (`NSCameraUsageDescription`, `NSLocationWhenInUseUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`, `NSContactsUsageDescription`) feature specific, contextual purpose explanations.
- Permissions are requested only when the user taps corresponding features (contextual prompt timing).

### Guideline 5.1.1(v) — Account Deletion
- In-app Account Deletion is provided on `AccountScreen`, `SettingsScreen`, and `NoCommunityScreen`.
- Triggers immediate backend permanent purge via `DELETE /api/v1/users/me`.

### Guideline 5.1.2 — Privacy Manifest
- `privacyManifests` in `app.json` declares required reason APIs (`UserDefaults`: `CA92.1`, `FileTimestamp`: `C617.1`, `SystemBootTime`: `35F9.1`, `DiskSpace`: `E174.1`).
- `NSPrivacyTracking`: false.
