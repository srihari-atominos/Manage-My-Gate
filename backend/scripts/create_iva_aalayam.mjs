/**
 * One-off script to create the "IVA Aalayam" community and its Community Admin
 * on the live server via POST /api/v1/organizations/setup.
 *
 * Uses native fetch (Node.js 18+). No external dependencies needed.
 *
 * Usage:
 *   1. Send Email OTP:
 *      node backend/scripts/create_iva_aalayam.mjs --send-otp <platform_admin_email>
 *   2. Verify OTP & create community:
 *      node backend/scripts/create_iva_aalayam.mjs --email <platform_admin_email> --otp <6_digit_code>
 *   3. Or with an existing Platform Admin JWT:
 *      node backend/scripts/create_iva_aalayam.mjs --token <PLATFORM_ADMIN_JWT>
 *
 * Optional flags / env vars:
 *   API_BASE_URL=https://nahom.e3esg.com/api/v1
 *   ADMIN_TOKEN=<PLATFORM_ADMIN_JWT>
 *   COMMUNITY_ADMIN_PASSWORD=<initial_password_min_8_chars> (optional)
 */

const API_BASE = (process.env.API_BASE_URL || 'https://nahom.e3esg.com/api/v1').replace(/\/$/, '');

const ALL_FEATURES = [
  'visitor',
  'amenities',
  'complaints',
  'notices',
  'polls',
  'digital_wallet',
  'billing',
  'villas',
  'users',
  'roles',
  'workspaces',
  'integrations',
  'administration_security',
  'staff',
];

function getArgValue(args, flag) {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
}

async function resolvePlatformToken(args) {
  let token = getArgValue(args, '--token') || process.env.ADMIN_TOKEN;

  const sendOtpEmail = getArgValue(args, '--send-otp');
  if (sendOtpEmail) {
    console.log(`[1/1] Sending Email OTP to ${sendOtpEmail} on ${API_BASE}...`);
    const res = await fetch(`${API_BASE}/auth/login/email-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: sendOtpEmail }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('Failed to send OTP:', data?.message || `HTTP ${res.status}`);
      process.exit(1);
    }
    console.log('OTP sent successfully:', data?.message || 'Check your inbox.');
    process.exit(0);
  }

  if (!token) {
    const email = getArgValue(args, '--email') || process.env.ADMIN_EMAIL;
    const otp = getArgValue(args, '--otp') || process.env.ADMIN_OTP;

    if (!email || !otp) {
      console.error('Usage:');
      console.error('  node backend/scripts/create_iva_aalayam.mjs --send-otp <platform_admin_email>');
      console.error('  node backend/scripts/create_iva_aalayam.mjs --email <platform_admin_email> --otp <6_digit_code>');
      console.error('  node backend/scripts/create_iva_aalayam.mjs --token <PLATFORM_ADMIN_JWT>');
      process.exit(1);
    }

    console.log(`[1/3] Verifying Email OTP for ${email} on ${API_BASE}...`);
    const verifyRes = await fetch(`${API_BASE}/auth/login/email-otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code: String(otp).trim() }),
    });
    const verifyData = await verifyRes.json().catch(() => ({}));
    token = verifyData?.data?.token || verifyData?.token;
    if (!verifyRes.ok || !token) {
      console.error('OTP verification failed:', verifyData?.message || `HTTP ${verifyRes.status}`);
      process.exit(1);
    }
    console.log('Login successful.');
  }

  // Ensure token is in System Platform context (isPlatform: true)
  try {
    const payloadBase64 = token.split('.')[1];
    const decoded = JSON.parse(Buffer.from(payloadBase64, 'base64').toString());
    if (!decoded.isPlatform) {
      console.log('[2/3] Switching context to System Platform...');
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
      if (switchRes.ok && newToken) {
        token = newToken;
        console.log('Switched to System Platform context.');
      }
    }
  } catch (err) {
    console.warn('Could not decode/switch token context:', err.message);
  }

  return token;
}

async function main() {
  const args = process.argv.slice(2);
  const token = await resolvePlatformToken(args);
  const communityAdminPassword =
    getArgValue(args, '--community-password') || process.env.COMMUNITY_ADMIN_PASSWORD || undefined;

  const payload = {
    organization: {
      name: 'IVA Aalayam',
      organizationType: 'Residential',
      contactEmail: 'urmailingdinesh@gmail.com',
      contactPhone: '+916369149939',
      country: 'India',
      state: 'Tamil Nadu',
      city: 'Coimbatore',
      timezone: 'Asia/Kolkata',
    },
    communityAdmin: {
      fullName: 'Dineshkumar K',
      username: 'dineshkumar.k',
      email: 'urmailingdinesh@gmail.com',
      phone: '+916369149939',
      ...(communityAdminPassword ? { password: communityAdminPassword } : {}),
    },
    features: ALL_FEATURES,
  };

  console.log('[3/3] Creating community "IVA Aalayam" with all 14 features...');
  const res = await fetch(`${API_BASE}/organizations/setup`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`Failed (HTTP ${res.status}):`, JSON.stringify(body, null, 2));
    process.exit(1);
  }

  console.log('Community created successfully:');
  console.log(JSON.stringify(body, null, 2));
}

main().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
