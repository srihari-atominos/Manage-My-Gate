import React from 'react';
import { render } from '@testing-library/react-native';
import { isWalkInNotification, WalkInQuickDecisionModal } from '../components/WalkInQuickDecisionModal';

jest.mock('@/src/features/visitor/utils/mapBackendWalkInToApprovalItem', () => ({
  resolveVisitorPhotoUrl: (url?: string | null) => {
    if (!url) return undefined;
    if (/^https?:/i.test(url)) return url;
    return `https://api.example.com${url.startsWith('/') ? '' : '/'}${url}`;
  },
}));

describe('WalkInQuickDecisionModal', () => {
  const baseNotification = {
    _id: 'notif-1',
    title: 'Gate Approval Required',
    body: 'Visitor "Ravi" is waiting at the gate.',
    type: 'WARNING',
    isRead: false,
    createdAt: '2026-11-29T07:00:00.000Z',
    metadata: {
      logId: 'log-123',
      type: 'VISITOR_REQUEST',
      visitorName: 'Ravi',
      phone: '+919876543210',
      gateName: 'North Gate',
      photoUrl: '/uploads/visitors/vis-abc.jpg',
    },
  };

  it('renders the resolved visitor gate photo when metadata.photoUrl is present', async () => {
    const { getByLabelText, getByText } = await render(
      <WalkInQuickDecisionModal
        visible
        notification={baseNotification}
        onClose={jest.fn()}
        onApprove={jest.fn()}
        onReject={jest.fn()}
      />
    );

    expect(getByText('Live Gate Photo')).toBeTruthy();
    const img = getByLabelText('Ravi gate photo');
    expect(img.props.source).toEqual({
      uri: 'https://api.example.com/uploads/visitors/vis-abc.jpg',
    });
  });

  it('omits the gate photo card when metadata.photoUrl is absent', async () => {
    const withoutPhoto = {
      ...baseNotification,
      metadata: {
        ...baseNotification.metadata,
        photoUrl: '',
      },
    };

    const { queryByText, queryByLabelText } = await render(
      <WalkInQuickDecisionModal
        visible
        notification={withoutPhoto}
        onClose={jest.fn()}
        onApprove={jest.fn()}
        onReject={jest.fn()}
      />
    );

    expect(queryByText('Live Gate Photo')).toBeNull();
    expect(queryByLabelText('Ravi gate photo')).toBeNull();
  });

  it('asks for a decision on a new request, not on one already answered', () => {
    const request: any = { type: 'WARNING', title: 'Gate Approval Required', metadata: { type: 'VISITOR_REQUEST' } };
    const answered: any = { type: 'SUCCESS', title: 'Walk-in Entry Approved', metadata: { type: 'VISITOR_RESOLVED' } };
    expect(isWalkInNotification(request)).toBe(true);
    expect(isWalkInNotification(answered)).toBe(false);
  });
});
