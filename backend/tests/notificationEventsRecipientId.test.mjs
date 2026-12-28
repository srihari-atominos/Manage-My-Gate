import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import deviceTokenRepository from '../src/features/deviceToken/deviceToken.repository.js';
import DeviceToken from '../src/features/deviceToken/deviceToken.model.js';
import userService from '../src/features/user/user.services.js';
import { dispatchPushNotification } from '../src/features/notification/notification.push.js';
import notificationEvents from '../src/features/notification/notification.events.js';

describe('Notification recipientId normalization & DeviceToken lookup', () => {
  it('findActiveTokensByUserIds accepts populated user objects and ignores invalid IDs without throwing BSONError', async () => {
    const validId = new mongoose.Types.ObjectId('6b17d7376f7718f560904a93');
    let capturedQuery = null;

    const findMock = mock.method(DeviceToken, 'find', (query) => {
      capturedQuery = query;
      return {
        select: () => ({
          session: () => ({
            lean: async () => [],
          }),
        }),
      };
    });

    try {
      const res = await deviceTokenRepository.findActiveTokensByUserIds([
        { _id: validId, username: 'naveen', name: 'NAVEEN' },
        'not-a-valid-objectid',
      ]);
      assert.deepEqual(res, []);
      assert.equal(capturedQuery.userId.$in.length, 1);
      assert.equal(String(capturedQuery.userId.$in[0]), '6b17d7376f7718f560904a93');
    } finally {
      findMock.mock.restore();
    }
  });

  it('dispatchPushNotification handles populated recipient object cleanly without BSONError', async () => {
    const validId = new mongoose.Types.ObjectId('6b17d7376f7718f560904a93');
    const userMock = mock.method(userService, 'getUserById', async () => ({ _id: validId }));
    const findMock = mock.method(DeviceToken, 'find', () => ({
      select: () => ({
        session: () => ({
          lean: async () => [],
        }),
      }),
    }));

    try {
      const result = await dispatchPushNotification(
        { _id: validId, username: 'naveen', name: 'NAVEEN' },
        { title: 'Test', body: 'Body' }
      );
      assert.deepEqual(result, { sent: 0, failed: 0 });
    } finally {
      findMock.mock.restore();
      userMock.mock.restore();
    }
  });

  it('notificationEvents extracts _id when notification.recipientId is populated', async () => {
    const validId = new mongoose.Types.ObjectId('6b17d7376f7718f560904a93');
    let queriedIds = null;

    const userMock = mock.method(userService, 'getUserById', async () => ({ _id: validId }));
    const findMock = mock.method(DeviceToken, 'find', (query) => {
      queriedIds = query.userId.$in.map(String);
      return {
        select: () => ({
          session: () => ({
            lean: async () => [],
          }),
        }),
      };
    });

    try {
      notificationEvents.emit('notification_created', {
        _id: new mongoose.Types.ObjectId(),
        recipientId: { _id: validId, username: 'naveen', name: 'NAVEEN' },
        orgId: new mongoose.Types.ObjectId(),
        title: 'Test',
        body: 'Body',
        type: 'INFO',
      });
      await new Promise((r) => setTimeout(r, 30));
      assert.deepEqual(queriedIds, ['6b17d7376f7718f560904a93']);
    } finally {
      findMock.mock.restore();
      userMock.mock.restore();
    }
  });
});
