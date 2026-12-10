# NAHOM Maestro UI Tests

Automated UI tests for the NAHOM iOS app using [Maestro](https://maestro.mobile.dev).

## Prerequisites

- **Maestro CLI 2.13.0** — installed at `~/.maestro/bin/maestro`
- **Java 17** — installed at `~/java/jdk-17.0.21.1+2`
- **iOS Simulator** — iPhone 17 Pro (`B75503E8-6303-4A5C-9C82-940BFF89FD6F`)
- **NAHOM app** — bundle ID `com.atominosconsulting.nahom` installed on simulator

## Add to your shell (add to ~/.zshrc)

```bash
export JAVA_HOME="$HOME/java/jdk-17.0.21.1+2/Contents/Home"
export PATH="$JAVA_HOME/bin:$HOME/.maestro/bin:$PATH"
```

## Run a single flow

```bash
cd maestro/
MAESTRO_DRIVER_STARTUP_TIMEOUT=180000 maestro test flows/10_regression_smoke.yaml
```

## Run all flows

```bash
cd maestro/
MAESTRO_DRIVER_STARTUP_TIMEOUT=180000 maestro test flows/
```

## Run with JUnit report

```bash
cd maestro/
MAESTRO_DRIVER_STARTUP_TIMEOUT=180000 \
  maestro test flows/ --format junit --output reports/results.xml
```

## Run via convenience script

```bash
./run-tests.sh                     # all flows
./run-tests.sh flows/03_dashboard  # single flow
```

## Flow inventory

| File | Coverage |
|------|----------|
| `00_launch.yaml` | App launch & screenshot |
| `01_login.yaml` | Login screen elements |
| `02_bottom_navigation.yaml` | All bottom nav tabs |
| `03_dashboard.yaml` | Dashboard scroll |
| `04_profile.yaml` | Profile & edit |
| `05_settings.yaml` | Settings, notifications, language |
| `06_community_switching.yaml` | Community selector |
| `07_visitor_management.yaml` | Visitor list & add form |
| `08_amenities.yaml` | Amenity list, detail, booking |
| `09_complaints.yaml` | Complaints & maintenance list |
| `10_regression_smoke.yaml` | Quick smoke (CI-ready) |
| `11_theme_switching.yaml` | Dark/light theme toggle |
| `12_feature_navigation.yaml` | Gate, Notices, Payments, Polls |

## Screenshots

Test screenshots are saved to `screenshots/` automatically.

## Maestro Studio (interactive)

```bash
JAVA_HOME="$HOME/java/jdk-17.0.21.1+2/Contents/Home" \
  PATH="$JAVA_HOME/bin:$HOME/.maestro/bin:$PATH" \
  maestro studio
```

## Maestro MCP (Claude Code integration)

The MCP server is registered in `~/.claude/settings.json`.  
Restart Claude Code after any config change for the MCP to take effect.
