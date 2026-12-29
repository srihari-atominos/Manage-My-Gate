import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

import app from '../index.js';
import config from '../src/config/config.js';
import connectToDb from '../src/config/db/mongodbConnectToDb.config.js';
import User from '../src/features/user/user.model.js';
import Organization from '../src/features/organization/organization.model.js';
import OrgMembership from '../src/features/orgMembership/orgMembership.model.js';
import Role from '../src/features/role/role.model.js';
import Villa from '../src/features/villa/villa.model.js';
import directoryRepository from '../src/features/directory/directory.repository.js';

describe('Directory Phone Privacy Suite — Profile Toggle & Redaction', () => {
  let server;
  let baseUrl;

  let testOrg;
  let residentUser;
  let residentRole;
  let testVilla;
  let residentToken;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await connectToDb(2, 500);
    }

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;

    const ts = Date.now();

    testOrg = await Organization.create({
      name: `Privacy Test Org ${ts}`,
      code: `PTO_${ts}`.slice(0, 10),
      organizationType: 'Residential',
      countryCode: 'IN',
    });

    residentRole = await Role.create({
      name: `Resident_${ts}`,
      orgId: testOrg._id,
      permissions: ['directory:read'],
    });

    testVilla = await Villa.create({
      name: 'Villa 101',
      unitNumber: 'V-101',
      orgId: testOrg._id,
      type: 'Villa',
    });

    residentUser = await User.create({
      username: `privacy_user_${ts}`,
      email: `privacy_${ts}@example.com`,
      phone: `+9198765${String(ts).slice(-5)}`,
      name: 'Private Resident',
      status: 'Active',
      showPhoneInDirectory: true,
      orgId: testOrg._id,
      villaId: testVilla._id,
      roles: [residentRole._id],
    });

    await OrgMembership.create({
      userId: residentUser._id,
      orgId: testOrg._id,
      roleId: residentRole._id,
      role: 'resident',
      villaId: testVilla._id,
      status: 'Active',
    });

    const jwtSecret = config.jwtSecret || process.env.JWT_SECRET || 'secret';
    residentToken = jwt.sign(
      {
        id: residentUser._id.toString(),
        userId: residentUser._id.toString(),
        role: 'resident',
        roleId: residentRole._id.toString(),
        orgId: testOrg._id.toString(),
      },
      jwtSecret,
      { expiresIn: '1h' }
    );
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (residentUser) await User.deleteOne({ _id: residentUser._id });
    if (residentRole) await Role.deleteOne({ _id: residentRole._id });
    if (testVilla) await Villa.deleteOne({ _id: testVilla._id });
    if (testOrg) await Organization.deleteOne({ _id: testOrg._id });
    await OrgMembership.deleteMany({ orgId: testOrg?._id });
    await mongoose.disconnect();
  });

  it('1. Initial state: Resident phone is visible in directory query', async () => {
    const directory = await directoryRepository.getPaginatedDirectory({
      orgId: testOrg._id,
      viewerId: residentUser._id,
      page: 1,
      limit: 10,
    });

    const member = directory.items.find(
      (m) => m.userId.toString() === residentUser._id.toString()
    );
    assert.ok(member, 'Resident should be found in directory');
    assert.strictEqual(member.phone, residentUser.phone, 'Phone must be visible initially');
    assert.strictEqual(member.showPhoneInDirectory, true, 'showPhoneInDirectory must be true');
  });

  it('2. Update profile with showPhoneInDirectory: false hides phone', async () => {
    const updateRes = await fetch(`${baseUrl}/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${residentToken}`,
      },
      body: JSON.stringify({
        name: 'Private Resident Updated',
        showPhoneInDirectory: false,
      }),
    });

    const updateBody = await updateRes.json();
    assert.strictEqual(updateRes.status, 200, `Expected 200, got ${updateRes.status}`);
    assert.strictEqual(updateBody.success, true);
    assert.strictEqual(updateBody.data.showPhoneInDirectory, false, 'Returned showPhoneInDirectory must be false');

    // Verify database document directly
    const dbUser = await User.findById(residentUser._id);
    assert.strictEqual(dbUser.showPhoneInDirectory, false, 'DB showPhoneInDirectory must be false');
  });

  it('3. Directory query returns phone: null and showPhoneInDirectory: false when hidden', async () => {
    const directory = await directoryRepository.getPaginatedDirectory({
      orgId: testOrg._id,
      viewerId: residentUser._id,
      page: 1,
      limit: 10,
    });

    const member = directory.items.find(
      (m) => m.userId.toString() === residentUser._id.toString()
    );
    assert.ok(member, 'Resident should be found in directory');
    assert.strictEqual(member.phone, null, 'Phone must be null when hidden from directory');
    assert.strictEqual(member.showPhoneInDirectory, false, 'showPhoneInDirectory must be false');
  });

  it('4. Update profile with showPhoneInDirectory: true restores phone visibility', async () => {
    const updateRes = await fetch(`${baseUrl}/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${residentToken}`,
      },
      body: JSON.stringify({
        name: 'Private Resident Visible',
        showPhoneInDirectory: true,
      }),
    });

    const updateBody = await updateRes.json();
    assert.strictEqual(updateRes.status, 200);
    assert.strictEqual(updateBody.data.showPhoneInDirectory, true, 'Returned showPhoneInDirectory must be true');

    const directory = await directoryRepository.getPaginatedDirectory({
      orgId: testOrg._id,
      viewerId: residentUser._id,
      page: 1,
      limit: 10,
    });

    const member = directory.items.find(
      (m) => m.userId.toString() === residentUser._id.toString()
    );
    assert.ok(member);
    assert.strictEqual(member.phone, residentUser.phone, 'Phone must be restored when showPhoneInDirectory is true');
    assert.strictEqual(member.showPhoneInDirectory, true);
  });
});
