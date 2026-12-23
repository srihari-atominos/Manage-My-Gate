# Cloudflare WAF, Automated Off-Site DB Backups & Mobile Sentry Setup

## 1. Cloudflare WAF Setup (Protecting Login, OTP & APIs)
Your backend is now configured to read `CF-Connecting-IP` (`TRUST_CLOUDFLARE=true`) and trust two proxy hops (`TRUST_PROXY_HOPS=2` for Cloudflare -> Nginx -> Node).

### Recommended Cloudflare Dashboard Rules (`nahom.e3esg.com`)
1. **DNS & SSL:**
   - Proxy status: **Proxied (Orange Cloud)** for `nahom.e3esg.com`.
   - SSL/TLS mode: **Full (strict)**.
   - Enable **Authenticated Origin Pulls** or restrict VPS ports `80/443` in your firewall (`ufw`) to **Cloudflare IPv4/IPv6 ranges only** so attackers cannot bypass WAF by hitting the origin IP directly.
2. **Rate Limiting Rule 1 — OTP Endpoint Protection:**
   - **When incoming requests match:** `(http.request.uri.path contains "/api/v1/otp" or http.request.uri.path contains "/api/v1/auth/send-otp")`
   - **Rate:** `5 requests per 1 minute` per IP (`cf.edge.client_ip`) -> **Action:** `Block` for 15 minutes.
3. **Rate Limiting Rule 2 — Login / Auth Brute-Force Protection:**
   - **When incoming requests match:** `(http.request.uri.path contains "/api/v1/auth/login" or http.request.uri.path contains "/api/v1/auth/verify-otp")`
   - **Rate:** `20 requests per 1 minute` per IP -> **Action:** `Managed Challenge` or `Block`.
4. **WAF Custom Rule — Block Non-Browser/Bot Abuse on Auth:**
   - Enable **Cloudflare Managed Ruleset** + **Bot Fight Mode**.

---

## 2. Automated Off-Site MongoDB Backups (Azure Blob Storage or S3 / R2)
`docker-compose.nahom.yml` includes the `nahom-mongodb-backup` service powered by `backend/scripts/backup-mongo.sh`.

### Option A: Azure Blob Storage (Recommended if you use Azure)
1. Create a container (e.g. `nahom-backups`) in your Azure Storage Account and generate a **Container SAS Token** with `Read, Add, Create, Write, Delete, List` (`racwdl`) permissions.
2. Set these variables in your server `.env`:
   ```env
   AZURE_BLOB_CONTAINER_URL=https://<storage-account>.blob.core.windows.net/nahom-backups
   AZURE_BLOB_SAS_TOKEN=sv=...&ss=b&srt=co&sp=racwdl...
   BACKUP_RETENTION_DAYS=14
   BACKUP_ENCRYPTION_KEY=<strong-random-passphrase>
   BACKUP_ALERT_WEBHOOK_URL=https://hooks.slack.com/services/...
   ```

### Option B: AWS S3 / Cloudflare R2
1. Set these variables in your server `.env`:
   ```env
   BACKUP_S3_BUCKET=nahom-prod-backups
   BACKUP_S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com   # omit for AWS S3
   BACKUP_RETENTION_DAYS=14
   BACKUP_ENCRYPTION_KEY=<strong-random-passphrase>
   BACKUP_ALERT_WEBHOOK_URL=https://hooks.slack.com/services/...
   AWS_ACCESS_KEY_ID=<your-key-id>
   AWS_SECRET_ACCESS_KEY=<your-secret-key>
   AWS_DEFAULT_REGION=auto
   ```

### Start & Restore Drill
1. Start/restart the stack: `docker compose -f docker-compose.nahom.yml up -d`.
2. **Test Restore Drill:**
   ```sh
   ./backend/scripts/restore-mongo.sh nahom-backups/nahom-YYYYMMDDTHHMMSSZ.archive.gz.enc
   ```

---

## 3. Mobile Crash Reporting (Sentry)
`@sentry/react-native` is integrated in `mobile/mobile-app/src/services/crashReporter.ts` and `app/_layout.tsx` alongside Nahom's built-in `/public/client-errors` reporting.

1. Create a React Native project in [sentry.io](https://sentry.io) and copy the **DSN**.
2. Add to `mobile/mobile-app/.env` (and EAS build `env` in `eas.json`):
   ```env
   EXPO_PUBLIC_SENTRY_DSN=https://<key>@o<org>.ingest.sentry.io/<project>
   ```
3. Rebuild the mobile app (`eas build`) so the native Sentry plugin is bundled into Android/iOS.
