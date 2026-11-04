import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import User from '../features/user/user.model.js';
import Organization from '../features/organization/organization.model.js';
import Role from '../features/role/role.model.js';
import OrgMembership from '../features/orgMembership/orgMembership.model.js';
import Permission from '../features/permission/permission.model.js';
import RolePermission from '../features/rolePermission/rolePermission.model.js';
import Villa from '../features/villa/villa.model.js';
import { hashPassword } from '../utils/crypto.utils.js';

async function setupNexusCommunityAdmin() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://admin:password@127.0.0.1:27019/manage_my_gate_dev?authSource=admin&directConnection=true';
  console.log(`[SETUP] Connecting to MongoDB at ${mongoUri.replace(/:([^:@]+)@/, ':***@')}...`);
  await mongoose.connect(mongoUri);
  console.log('[SETUP] Connected successfully.');

  try {
    // 1. Find or create Organization 'Nexus Community'
    let org = await Organization.findOne({
      name: { $regex: /^nexus\s*community$/i }
    });
    if (!org) {
      org = await Organization.findOne({ name: { $regex: /nexus/i } });
    }
    if (!org) {
      console.log('[SETUP] Creating Organization "Nexus Community"...');
      org = await Organization.create({
        name: 'Nexus Community',
        organizationType: 'Residential',
        status: 'Active',
        contactEmail: 'naveenpv5886@gmail.com',
        contactPhone: '+919999999999',
        timezone: 'Asia/Kolkata',
        countryCode: 'IN',
        country: 'India',
        state: 'Karnataka',
        city: 'Bangalore',
        expectedMemberCount: 150,
      });
      console.log(`[SETUP] Created Organization: ${org.name} (${org._id})`);
    } else {
      console.log(`[SETUP] Found existing Organization: ${org.name} (${org._id})`);
    }

    // 2. Find or create Role 'Community Admin'
    let adminRole = await Role.findOne({
      orgId: org._id,
      name: { $regex: /^community\s*admin$/i }
    });
    if (!adminRole) {
      adminRole = await Role.findOne({ orgId: org._id, isTenantRole: false });
    }
    if (!adminRole) {
      console.log('[SETUP] Creating Community Admin Role...');
      adminRole = await Role.create({
        name: 'Community Admin',
        orgId: org._id,
        description: 'Full administrative access for Nexus Community',
        isTenantRole: false,
        roleScope: 'GLOBAL',
      });
      console.log(`[SETUP] Created Role: ${adminRole.name} (${adminRole._id})`);
    } else {
      console.log(`[SETUP] Found existing Admin Role: ${adminRole.name} (${adminRole._id})`);
    }

    // 2b. Map all system permissions to Community Admin Role
    const permissions = await Permission.find({}).lean();
    if (permissions.length > 0) {
      console.log(`[SETUP] Ensuring all ${permissions.length} permissions are mapped to Community Admin role...`);
      for (const perm of permissions) {
        await RolePermission.findOneAndUpdate(
          { roleId: adminRole._id, permissionId: perm._id },
          { roleId: adminRole._id, permissionId: perm._id },
          { upsert: true }
        );
      }
    }

    // 3. Find or create User 'naveenpv5886@gmail.com'
    const dummyPasswordHash = await hashPassword('123456');

    // Release phone +919999999999 / 9999999999 from any other user to prevent E11000 duplicate key error
    await User.updateMany(
      {
        email: { $ne: 'naveenpv5886@gmail.com' },
        $or: [{ phone: '+919999999999' }, { phone: '9999999999' }]
      },
      { $unset: { phone: '' } }
    );

    let user = await User.findOne({ email: 'naveenpv5886@gmail.com' });
    if (!user) {
      console.log('[SETUP] Creating User naveenpv5886@gmail.com...');
      user = await User.create({
        email: 'naveenpv5886@gmail.com',
        username: 'naveenpv5886',
        name: 'Naveen Community Admin',
        phone: '+919999999999',
        password: dummyPasswordHash,
        status: 'Active',
        emailVerified: true,
        phoneVerified: true,
        credentialStatus: 'INITIALIZED',
        lastActiveOrgId: org._id,
      });
      console.log(`[SETUP] Created User: ${user.email} (${user._id})`);
    } else {
      user.phone = '+919999999999';
      user.password = dummyPasswordHash;
      user.status = 'Active';
      user.emailVerified = true;
      user.phoneVerified = true;
      user.credentialStatus = 'INITIALIZED';
      user.lastActiveOrgId = org._id;
      await user.save();
      console.log(`[SETUP] Updated User: ${user.email} (${user._id}) with phone +919999999999, password 123456, and status Active.`);
    }

    // 4. Ensure OrgMembership for naveenpv5886@gmail.com in Nexus Community
    let membership = await OrgMembership.findOne({
      userId: user._id,
      orgId: org._id
    });
    if (!membership) {
      membership = await OrgMembership.create({
        userId: user._id,
        orgId: org._id,
        roleId: adminRole._id,
        roleIds: [adminRole._id],
        status: 'Active',
      });
      console.log(`[SETUP] Created OrgMembership for ${user.email} as Community Admin in ${org.name}`);
    } else {
      membership.roleId = adminRole._id;
      if (!membership.roleIds.includes(adminRole._id)) {
        membership.roleIds.push(adminRole._id);
      }
      membership.status = 'Active';
      await membership.save();
      console.log(`[SETUP] Updated OrgMembership for ${user.email} as Community Admin in ${org.name}`);
    }

    // 5. Ensure at least one Villa exists (101) so unit lookups never fail
    let sampleVilla = await Villa.findOne({ orgId: org._id, unitNumber: '101' });
    if (!sampleVilla) {
      sampleVilla = await Villa.create({
        orgId: org._id,
        communityId: org._id,
        unitNumber: '101',
        blockOrBuilding: 'Block A',
        floor: 1,
        status: 'Occupied',
        ownerId: user._id,
      });
      console.log(`[SETUP] Seeded sample Villa 101 in ${org.name}`);
    }

    console.log('\n======================================================');
    console.log('✅ NEXUS COMMUNITY ADMIN SETUP COMPLETE');
    console.log('======================================================');
    console.log(`Organization:  ${org.name} (ID: ${org._id})`);
    console.log(`Admin User:    ${user.email} (ID: ${user._id})`);
    console.log(`Phone:         ${user.phone}`);
    console.log(`Role:          ${adminRole.name} (ID: ${adminRole._id})`);
    console.log(`Email Pass:    123456 (or 1234)`);
    console.log(`Email OTP:     123456`);
    console.log(`Phone Pass:    1234 (or 123456)`);
    console.log(`Phone OTP:     1234`);
    console.log('======================================================\n');
  } catch (err) {
    console.error('[SETUP ERROR]', err);
  } finally {
    await mongoose.disconnect();
    console.log('[SETUP] Disconnected from MongoDB.');
  }
}

setupNexusCommunityAdmin();
