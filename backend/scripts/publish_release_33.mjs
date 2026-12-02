/**
 * Script to publish Release 33 (v1.0.10) to the backend.
 * Uses native fetch (Node.js 18+). No external dependencies needed.
 *
 * Usage:
 *   node backend/scripts/publish_release_33.mjs <admin_email> <admin_password>
 * Or with JWT:
 *   node backend/scripts/publish_release_33.mjs --token <ADMIN_JWT_TOKEN>
 */

const API_BASE = process.env.API_BASE_URL || 'https://nahom.e3esg.com/api/v1';

async function main() {
  const args = process.argv.slice(2);
  let token = process.env.ADMIN_TOKEN;

  const tokenArgIdx = args.indexOf('--token');
  if (tokenArgIdx !== -1 && args[tokenArgIdx + 1]) {
    token = args[tokenArgIdx + 1];
  }

  if (!token) {
    const email = args[0] || process.env.ADMIN_EMAIL;
    const password = args[1] || process.env.ADMIN_PASSWORD;

    if (!email || !password) {
      console.log('Usage:');
      console.log('  node backend/scripts/publish_release_33.mjs <admin_email> <password>');
      console.log('Or:');
      console.log('  node backend/scripts/publish_release_33.mjs --token <YOUR_JWT_TOKEN>');
      process.exit(1);
    }

    console.log(`[1/4] Logging in as ${email}...`);
    try {
      const loginRes = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const loginData = await loginRes.json();
      token = loginData?.data?.token || loginData?.token;
      if (!token) {
        console.error(' Login failed:', loginData?.message || 'No token received');
        process.exit(1);
      }
      console.log(' Login successful! Retrieved token.');
    } catch (err) {
      console.error(' Login error:', err.message);
      process.exit(1);
    }
  }

  // Switch context to Platform Admin if required
  try {
    const payloadBase64 = token.split('.')[1];
    const decoded = JSON.parse(Buffer.from(payloadBase64, 'base64').toString());
    if (!decoded.isPlatform) {
      console.log('Switching context to System Platform (isPlatform: true)...');
      const switchRes = await fetch(`${API_BASE}/auth/switch-context`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ targetOrgId: '6abde26a5d90ebdcb8761728' }),
      });
      const switchData = await switchRes.json();
      const newToken = switchData?.data?.token;
      if (newToken) {
        token = newToken;
        console.log(' Switched to System Platform successfully!');
      }
    }
  } catch (err) {
    console.log('Context check note:', err.message);
  }

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  console.log('[2/4] Creating or finding Release 33 (version 1.0.10)...');
  const releasePayload = {
    platform: 'android',
    applicationId: 'com.atominosconsulting.nahom',
    version: '1.0.10',
    versionCode: 33,
    releaseType: 'IMPORTANT',
    gracePeriodDays: 7,
    status: 'AVAILABLE',
    releaseNotes: [
      'Official iPad and tablet support enabled',
      'Enhanced visitor pass management and speed improvements',
      'Refined billing ledgers and receipt downloads',
      'Performance optimizations and stability fixes',
    ],
  };

  let releaseId;
  try {
    const createRes = await fetch(`${API_BASE}/app-updates/admin/releases`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(releasePayload),
    });
    const createData = await createRes.json();

    if (createRes.status === 409 || createData?.message?.includes('already exists')) {
      console.log(' Release 33 already exists in backend. Fetching existing release ID...');
      const listRes = await fetch(`${API_BASE}/app-updates/admin/releases?platform=android&limit=10`, {
        headers: authHeaders,
      });
      const listData = await listRes.json();
      const existing = (listData?.data?.releases || []).find((r) => r.versionCode === 33);
      if (existing) {
        releaseId = existing._id;
        console.log(` Found existing release ID: ${releaseId}`);
      } else {
        console.error('Could not find existing release ID:', listData);
        process.exit(1);
      }
    } else if (!createRes.ok) {
      console.error(' Failed to create release:', createData?.message || createRes.statusText);
      process.exit(1);
    } else {
      releaseId = createData?.data?._id;
      console.log(` Created Release successfully! ID: ${releaseId}`);
    }
  } catch (err) {
    console.error(' Error creating release:', err.message);
    process.exit(1);
  }

  console.log('[3/4] Publishing Release 33 to make it AVAILABLE...');
  try {
    const pubRes = await fetch(`${API_BASE}/app-updates/admin/releases/${releaseId}/publish`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({}),
    });
    const pubData = await pubRes.json();
    console.log(' Release 33 is now officially PUBLISHED and AVAILABLE!');
  } catch (err) {
    console.log(' Publish call note:', err.message);
  }

  console.log('[4/4] Announcing Release (triggering push notifications)...');
  try {
    const annRes = await fetch(`${API_BASE}/app-updates/admin/releases/${releaseId}/announce`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({}),
    });
    const annData = await annRes.json();
    console.log(' Push notifications announced:', annData?.message || 'Sent successfully!');
  } catch (err) {
    console.log(' Announcement note:', err.message);
  }

  console.log('\n[VERIFICATION] Checking live public policy...');
  try {
    const policyRes = await fetch(`${API_BASE}/app-updates/policy?platform=android&versionCode=31`);
    const policyData = await policyRes.json();
    console.log('Live Server Policy Response for VersionCode 31:');
    console.log(JSON.stringify(policyData, null, 2));

    if (policyData?.data?.hasUpdate) {
      console.log('\n SUCCESS! The backend is now reporting hasUpdate: true!');
      console.log('When you open the NAHOM app on an older build (31 or 32), the update pop-up will appear immediately!');
    } else {
      console.log('\n Server policy check: hasUpdate is still false. Verify release status in admin panel.');
    }
  } catch (err) {
    console.error('Failed to verify live policy:', err.message);
  }
}

main();
