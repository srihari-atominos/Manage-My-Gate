# Nahom — Azure Storage Account Setup Guide

Complete step-by-step guide to creating an Azure Storage Account, setting up containers for **uploads (`nahom-uploads`)** and **automated MongoDB backups (`nahom-backups`)**, and configuring your live server `.env`.

---

## Part 1: Create the Azure Storage Account

1. Open **[https://portal.azure.com](https://portal.azure.com)** and sign in.
2. In the top search bar, type **`Storage accounts`** and click it (or open the [Storage accounts blade](https://portal.azure.com/#view/HubsExtension/BrowseResource/resourceType/Microsoft.Storage%2FStorageAccounts)).
3. Click **`+ Create`** (top-left).

### Tab 1: Basics
* **Subscription:** Select your active Azure subscription.
* **Resource group:** Select an existing group, or click **Create new** → enter `nahom-prod-rg` → **OK**.
* **Storage account name:** `3–24` characters, **lowercase letters and numbers only**, globally unique (e.g., `nahomprodstorage2026`).
* **Region:** Pick the region closest to your server/users (e.g., **`(Asia Pacific) Central India`** or **`South India`**).
* **Primary service:** **`Azure Blob Storage or Azure Data Lake Storage Gen 2`**.
* **Performance:** **`Standard`**.
* **Redundancy:** **`Locally-redundant storage (LRS)`** *(lowest cost; choose `GRS` only if you want cross-region replication)*.

### Tab 2: Advanced
* **Require secure transfer for REST API operations:** **Checked** (HTTPS only).
* **Allow enabling anonymous access on individual containers:** **Unchecked** (keeps all files private).
* **Enable storage account key access:** **Checked** (required for Connection String & SAS tokens).
* **Minimum TLS version:** **`Version 1.2`**.
* **Access tier:** **`Hot`**.

### Tab 3: Networking
* **Network access:** **`Enable public access from all networks`** (allows your Docker containers and mobile app to reach Azure over HTTPS).

### Tab 4: Data protection
* **Enable soft delete for blobs:** Checked (`7` days).
* **Enable soft delete for containers:** Checked (`7` days).

### Tab 5: Encryption
* **Encryption type:** **`Microsoft-managed keys (MMK)`** (default).

### Tab 6: Tags *(Optional)*
* Leave empty, or add `Project = Nahom`.

### Tab 7: Review + create
1. Click **`Review`** (or **`Review + create`**) at the bottom.
2. Wait for **`Validation passed`**, then click **`Create`**.
3. Wait ~30 seconds for deployment to finish, then click **`Go to resource`**.

---

## Part 2: Get `AZURE_STORAGE_CONNECTION_STRING`

1. Inside your new Storage Account, go to the **left menu** → **`Security + networking`** → **`Access keys`**.
2. Under **`key1`**, find **`Connection string`**.
3. Click **`Show`** → click the **Copy** icon.
4. Save this value for `AZURE_STORAGE_CONNECTION_STRING` in your `.env`.

---

## Part 3: Create the Two Containers

1. In the **left menu**, click **`Data storage`** → **`Containers`**.
2. Click **`+ Container`** at the top:
   * **Name:** `nahom-uploads`
   * **Anonymous access level:** `Private (no anonymous access)`
   * Click **`Create`**.
3. Click **`+ Container`** again:
   * **Name:** `nahom-backups`
   * **Anonymous access level:** `Private (no anonymous access)`
   * Click **`Create`**.

---

## Part 4: Generate `AZURE_BLOB_CONTAINER_URL` & `AZURE_BLOB_SAS_TOKEN`

1. In **Containers**, click **`nahom-backups`**.
2. In the **left menu** of that container, click **`Settings`** → **`Shared access tokens`**.
3. Set the following fields:
   * **Signing method:** `Account key`
   * **Signing key:** `key1`
   * **Permissions:** Check **`Read`**, **`Add`**, **`Create`**, **`Write`**, **`Delete`**, **`List`**.
   * **Start:** Leave as current date/time.
   * **Expiry:** Set **1–2 years** in the future (e.g., `2028-12-21`).
   * **Allowed protocols:** `HTTPS only`.
4. Click **`Generate SAS token and URL`**.
5. Copy both outputs:
   * **Blob SAS token** → `AZURE_BLOB_SAS_TOKEN`
   * **Blob SAS URL** (everything **before `?`**, e.g. `https://nahomprodstorage2026.blob.core.windows.net/nahom-backups`) → `AZURE_BLOB_CONTAINER_URL`

---

## Part 5: Update Live Server `.env` & Deploy

Add these values to the `.env` file alongside `docker-compose.nahom.yml` on your server:

```env
# Azure Blob Storage (Uploads)
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;AccountName=nahomprodstorage2026;AccountKey=...;EndpointSuffix=core.windows.net
AZURE_STORAGE_CONTAINER=nahom-uploads
AZURE_CDN_BASE_URL=
AZURE_BLOB_DELETE_LOCAL=false

# Automated Off-Site MongoDB Backups (Azure Blob)
AZURE_BLOB_CONTAINER_URL=https://nahomprodstorage2026.blob.core.windows.net/nahom-backups
AZURE_BLOB_SAS_TOKEN=sp=racwdl&st=...
BACKUP_RETENTION_DAYS=14
BACKUP_ENCRYPTION_KEY=<run: openssl rand -base64 32>
```

### Deploy, Migrate Old Files & Verify
```bash
# 1. Start/update containers
docker compose -f docker-compose.nahom.yml up -d --build

# 2. One-time migration of existing local uploads to Azure Blob
docker exec -it nahom-backend npm run migrate:azure-blob

# 3. Verify worker and backup logs
docker logs --tail 20 nahom-worker
docker logs --tail 20 nahom-mongodb-backup
```
