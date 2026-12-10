import mongoose from 'mongoose';
import { connectDb, closeDb, clearDb } from './db.setup.js';
import userService from '../../src/features/user/user.services.js';
import User from '../../src/features/user/user.model.js';
import Role from '../../src/features/role/role.model.js';
import OrgMembership from '../../src/features/orgMembership/orgMembership.model.js';
import Villa from '../../src/features/villa/villa.model.js';
import Organization from '../../src/features/organization/organization.model.js';
import Technician from '../../src/features/technician/technician.model.js';

describe('User Role Update — Villa Association Cleanup', () => {
  beforeAll(async () => {
    await connectDb();
  }, 30000);

  afterAll(async () => {
    await closeDb();
  }, 30000);

  beforeEach(async () => {
    await clearDb();
  });

  it('unlinks villa from OrgMembership and Villa.residents when Family Member is changed to Security Guard', async () => {
    const org = await Organization.create({
      name: 'Palm Meadows',
      code: 'PALM1',
      organizationType: 'Residential',
      status: 'Active',
    });

    const familyRole = await Role.create({
      name: 'Family Member',
      orgId: org._id,
      roleScope: 'UNIT',
      isTenantRole: true,
    });

    const guardRole = await Role.create({
      name: 'Security Guard',
      orgId: org._id,
      roleScope: 'COMMUNITY_STAFF',
      isTenantRole: false,
      communityOnly: true,
    });

    const ownerUser = await User.create({
      username: 'owner_one',
      name: 'Owner One',
      email: 'owner@example.com',
      password: 'Password123!',
      status: 'Active',
      emailVerified: true,
    });

    const familyUser = await User.create({
      username: 'family_user',
      name: 'Family User',
      email: 'family@example.com',
      phone: '+919876543210',
      password: 'Password123!',
      status: 'Active',
      emailVerified: true,
    });

    const villa = await Villa.create({
      orgId: org._id,
      unitNumber: 'V-101',
      blockOrBuilding: 'A',
      primaryResidentId: ownerUser._id,
      status: 'Occupied',
      residents: [
        { userId: ownerUser._id, residencyType: 'Owner', isPrimary: true },
        { userId: familyUser._id, residencyType: 'Family', isPrimary: false },
      ],
    });

    await OrgMembership.create({
      userId: familyUser._id,
      orgId: org._id,
      roleId: familyRole._id,
      roleIds: [familyRole._id],
      villaId: villa._id,
      residentType: 'Family',
      units: [{ villaId: villa._id, residentType: 'Family' }],
      status: 'Active',
    });

    const result = await userService.updateUserRoles(
      familyUser._id.toString(),
      org._id.toString(),
      ['Security Guard']
    );

    expect(result.roles).toEqual(['Security Guard']);

    const updatedMembership = await OrgMembership.findOne({
      userId: familyUser._id,
      orgId: org._id,
    }).lean();
    expect(updatedMembership.villaId).toBeNull();
    expect(updatedMembership.units).toEqual([]);
    expect(String(updatedMembership.roleId)).toBe(String(guardRole._id));

    const updatedVilla = await Villa.findById(villa._id).lean();
    expect(updatedVilla.residents).toHaveLength(1);
    expect(String(updatedVilla.residents[0].userId)).toBe(String(ownerUser._id));
    expect(updatedVilla.status).toBe('Occupied');

    const tech = await Technician.findOne({ userId: familyUser._id, orgId: org._id }).lean();
    expect(tech).not.toBeNull();
    expect(tech.staffCategory).toBe('COMMUNITY');
  });

  it('keeps villa association when role remains UNIT-scoped (e.g., Family Member to Resident Tenant)', async () => {
    const org = await Organization.create({
      name: 'Oak Ridge',
      code: 'OAK01',
      organizationType: 'Residential',
      status: 'Active',
    });

    const familyRole = await Role.create({
      name: 'Family Member',
      orgId: org._id,
      roleScope: 'UNIT',
      isTenantRole: true,
    });

    const tenantRole = await Role.create({
      name: 'Resident Tenant',
      orgId: org._id,
      roleScope: 'UNIT',
      isTenantRole: true,
    });

    const user = await User.create({
      username: 'member_user',
      name: 'Member User',
      email: 'member@example.com',
      password: 'Password123!',
      status: 'Active',
      emailVerified: true,
    });

    const villa = await Villa.create({
      orgId: org._id,
      unitNumber: 'V-202',
      primaryResidentId: user._id,
      status: 'Occupied',
      residents: [{ userId: user._id, residencyType: 'Family', isPrimary: true }],
    });

    await OrgMembership.create({
      userId: user._id,
      orgId: org._id,
      roleId: familyRole._id,
      roleIds: [familyRole._id],
      villaId: villa._id,
      residentType: 'Family',
      units: [{ villaId: villa._id, residentType: 'Family' }],
      status: 'Active',
    });

    await userService.updateUserRoles(user._id.toString(), org._id.toString(), ['Resident Tenant']);

    const updatedMembership = await OrgMembership.findOne({
      userId: user._id,
      orgId: org._id,
    }).lean();
    expect(String(updatedMembership.villaId)).toBe(String(villa._id));
    expect(updatedMembership.units).toHaveLength(1);
    expect(updatedMembership.units[0].residentType).toBe('Tenant');
    expect(String(updatedMembership.roleId)).toBe(String(tenantRole._id));
  });
});
