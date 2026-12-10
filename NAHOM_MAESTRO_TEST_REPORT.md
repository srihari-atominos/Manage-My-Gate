# NAHOM Maestro E2E Test Report

**Date:** 2026-12-08  
**Maestro version:** 2.13.0  
**Branch:** `UI-update-Nahom-App`

---

## Status Summary

| Platform | Status | Blocker |
|---|---|---|
| iOS Simulator | ⛔ Blocked | Xcode 26.3.1 / Maestro 2.13.0 SDK mismatch |
| Android Emulator | ✅ Ready | JAVA_HOME must be set (see setup below) |

---

## iOS Blocking Issue

### Root Cause
Maestro 2.13.0 uses `DTServiceHubClient` APIs that changed between iOS 26.2 and iOS 26.3 (released with Xcode 26.3.1). The injected test driver fails to attach to the simulator:

```
ERROR: DTServiceHubClient connection failed
       Expected iOS 26.2 SDK — found Xcode 26.3.1 / 26.3 SDK
```

### Resolution
Upgrade to **Maestro 2.13.1+** when it's released with iOS 26.3.x compatibility.

```bash
# Once 2.13.1 is available:
curl -Ls "https://get.maestro.mobile.dev" | bash
maestro --version  # verify ≥ 2.13.1
```

---

## Android Setup

### Prerequisites
Add to `~/.zshrc` and restart terminal:

```bash
export JAVA_HOME="$HOME/java/jdk-17.0.21.1+2/Contents/Home"
export PATH="$JAVA_HOME/bin:$PATH"
export PATH="$HOME/.maestro/bin:$PATH"
```

Verify:
```bash
java -version   # 17.x
maestro --version  # 2.13.0
```

### Running Tests
```bash
cd /Users/harishdasarathan/Documents/Nahom

# Start Android emulator first, then:
maestro test maestro/flows/auth/login.yaml
maestro test maestro/flows/
```

---

## Test Flow Coverage Plan

The following flows are defined in `maestro/flows/`:

### Auth
| Flow | File | Status |
|---|---|---|
| Login with phone OTP | `auth/login.yaml` | Defined |
| Login with email/password | `auth/login_email.yaml` | Defined |

### Dashboard
| Flow | File | Status |
|---|---|---|
| Dashboard loads & quick actions visible | `dashboard/dashboard.yaml` | Defined |
| Navigate all-features grid | `dashboard/all_features.yaml` | Defined |

### Visitor Management
| Flow | File | Status |
|---|---|---|
| Create new resident invite | `visitor/create_invite.yaml` | Planned |
| View active passes | `visitor/active_passes.yaml` | Planned |

### Billing
| Flow | File | Status |
|---|---|---|
| View my dues | `billing/my_dues.yaml` | Planned |
| Wallet balance visible | `billing/wallet.yaml` | Planned |

### Navigation
| Flow | File | Status |
|---|---|---|
| Tab navigation smoke test | `navigation/tabs.yaml` | Defined |
| Settings screen accessible | `navigation/settings.yaml` | Defined |

---

## Running a Specific Flow

```bash
# Single flow:
maestro test maestro/flows/auth/login.yaml

# All flows:
maestro test maestro/flows/

# With device selection (Android):
maestro --device emulator-5554 test maestro/flows/
```

---

## Retry Schedule

Once Maestro 2.13.1+ is released:
1. Upgrade Maestro: `curl -Ls "https://get.maestro.mobile.dev" | bash`
2. Build iOS app: `cd mobile/mobile-app && npx expo run:ios`
3. Run all flows: `maestro test maestro/flows/`
4. Update this report with results
