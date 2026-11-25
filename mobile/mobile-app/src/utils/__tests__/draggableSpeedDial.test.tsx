import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { View, BackHandler } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DraggableSpeedDial, SpeedDialAction } from '../../../components/ui/DraggableSpeedDial';

const renderWithGestureRoot = (ui: React.ReactElement) => {
  return render(
    <GestureHandlerRootView style={{ flex: 1 }}>
      {ui}
    </GestureHandlerRootView>
  );
};

// Mock Lucide Icons
const MockIconComponent: React.FC<{ size?: number; className?: string; color?: string }> = () => (
  <View testID="mock-icon-component" />
);

describe('DraggableSpeedDial Component', () => {
  it('renders without error when actions provide JSX elements as icon (e.g., <UserPlus />)', async () => {
    const actionsWithJsx: SpeedDialAction[] = [
      {
        id: 'invite_user',
        label: 'Invite User',
        icon: <View testID="jsx-icon-element" />,
        onPress: jest.fn(),
      },
      {
        id: 'bulk_create',
        label: 'Bulk Create',
        icon: <View testID="jsx-icon-bulk" />,
        onPress: jest.fn(),
      },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={actionsWithJsx} accessibilityLabel="User Actions" />
    );

    expect(screen.getByLabelText('User Actions')).toBeTruthy();
    expect(screen.getByTestId('jsx-icon-element')).toBeTruthy();
    expect(screen.getByTestId('jsx-icon-bulk')).toBeTruthy();
  });

  it('renders without error when actions provide Component functions as icon (e.g., UserPlus)', async () => {
    const actionsWithComponent: SpeedDialAction[] = [
      {
        id: 'action_func',
        label: 'Function Action',
        icon: MockIconComponent,
        onPress: jest.fn(),
      },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={actionsWithComponent} />
    );

    expect(screen.getByTestId('mock-icon-component')).toBeTruthy();
    expect(screen.getByText('Function Action')).toBeTruthy();
  });

  it('toggles open/close state on click', async () => {
    const handleOpenChange = jest.fn();
    const actions: SpeedDialAction[] = [
      { id: '1', label: 'Item 1', icon: <View />, onPress: jest.fn() },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={actions} onOpenChange={handleOpenChange} />
    );

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Quick action menu'));
    });

    expect(handleOpenChange).toHaveBeenCalledWith(true);
  });

  it('triggers action onPress when sub-action button is pressed', async () => {
    const handlePress = jest.fn();
    const actions: SpeedDialAction[] = [
      {
        id: 'test_press',
        label: 'Test Action',
        icon: <View testID="test-icon" />,
        onPress: handlePress,
      },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={actions} />
    );

    // Open dial first
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Quick action menu'));
    });

    // Press action button
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Test Action'));
    });

    expect(handlePress).toHaveBeenCalledTimes(1);
  });

  it('exposes expanded accessibilityState and updates it on toggle', async () => {
    const actions: SpeedDialAction[] = [
      { id: '1', label: 'Item 1', icon: <View />, onPress: jest.fn() },
    ];

    await renderWithGestureRoot(<DraggableSpeedDial actions={actions} />);
    const toggleButton = screen.getByLabelText('Quick action menu');

    expect(toggleButton.props.accessibilityState).toEqual({ expanded: false });

    await act(async () => {
      fireEvent.press(toggleButton);
    });

    expect(toggleButton.props.accessibilityState).toEqual({ expanded: true });
  });

  it('closes open speed dial and consumes Android hardware back press', async () => {
    let backPressHandler: (() => boolean) | null = null;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((event, handler) => {
      if (event === 'hardwareBackPress') {
        backPressHandler = handler as () => boolean;
      }
      return { remove: jest.fn() } as any;
    });

    const handleOpenChange = jest.fn();
    const actions: SpeedDialAction[] = [
      { id: '1', label: 'Item 1', icon: <View />, onPress: jest.fn() },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={actions} onOpenChange={handleOpenChange} />
    );

    // Initially closed: backPressHandler should not be registered
    expect(backPressHandler).toBeNull();

    // Open the dial
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Quick action menu'));
    });

    expect(handleOpenChange).toHaveBeenCalledWith(true);
    expect(backPressHandler).toBeDefined();

    // Simulate Android hardware back press
    let consumed = false;
    await act(async () => {
      if (backPressHandler) {
        consumed = backPressHandler();
      }
    });

    expect(consumed).toBe(true);
    expect(handleOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByLabelText('Quick action menu').props.accessibilityState).toEqual({ expanded: false });
  });

  it('triggers distinct actions for Invite User, Bulk Invite, and Email Template', async () => {
    const handleInvite = jest.fn();
    const handleBulk = jest.fn();
    const handleTemplate = jest.fn();
    const handleOpenChange = jest.fn();

    const actions: SpeedDialAction[] = [
      { id: 'invite_user', label: 'Invite User', icon: <View />, onPress: handleInvite },
      { id: 'bulk_create', label: 'Bulk Invite', icon: <View />, onPress: handleBulk },
      { id: 'email_template', label: 'Email Template', icon: <View />, onPress: handleTemplate },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={actions} onOpenChange={handleOpenChange} />
    );

    // Open dial
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Quick action menu'));
    });
    expect(handleOpenChange).toHaveBeenCalledWith(true);

    // Tap Bulk Invite
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Bulk Invite'));
    });

    expect(handleBulk).toHaveBeenCalledTimes(1);
    expect(handleInvite).not.toHaveBeenCalled();
    expect(handleTemplate).not.toHaveBeenCalled();
    expect(handleOpenChange).toHaveBeenCalledWith(false);
  });

  it('triggers unit management actions (Create Unit, Bulk Upload, Batch Generate)', async () => {
    const handleCreate = jest.fn();
    const handleUpload = jest.fn();
    const handleBatch = jest.fn();

    const unitActions: SpeedDialAction[] = [
      { id: 'create_unit', label: 'Create Unit', icon: <View />, onPress: handleCreate },
      { id: 'bulk_upload', label: 'Bulk Upload', icon: <View />, onPress: handleUpload },
      { id: 'batch_generate', label: 'Batch Generate', icon: <View />, onPress: handleBatch },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={unitActions} accessibilityLabel="Unit Actions" />
    );

    // Open dial
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Unit Actions'));
    });

    // Press Create Unit
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Create Unit'));
    });
    expect(handleCreate).toHaveBeenCalledTimes(1);

    // Reopen dial
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Unit Actions'));
    });

    // Press Bulk Upload
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Bulk Upload'));
    });
    expect(handleUpload).toHaveBeenCalledTimes(1);

    // Reopen dial
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Unit Actions'));
    });

    // Press Batch Generate
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Batch Generate'));
    });
    expect(handleBatch).toHaveBeenCalledTimes(1);
  });

  it('ensures action buttons have pointerEvents="auto" for phone responsiveness when open', async () => {
    const actions: SpeedDialAction[] = [
      { id: 'invite_user', label: 'Invite User', icon: <View />, onPress: jest.fn() },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={actions} />
    );

    // Open dial
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Quick action menu'));
    });

    const button = screen.getByLabelText('Invite User');
    expect(button.props.style).toEqual(
      expect.objectContaining({
        pointerEvents: 'auto',
      })
    );
  });

  it('triggers action when clicking the circular logo button or the name pill', async () => {
    const handleInvite = jest.fn();
    const actions: SpeedDialAction[] = [
      { id: 'invite_user', label: 'Invite User', icon: <View />, onPress: handleInvite },
    ];

    await renderWithGestureRoot(
      <DraggableSpeedDial actions={actions} />
    );

    // Open dial
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Quick action menu'));
    });

    // 1. Press via the Logo button
    const logoButton = screen.getByTestId('speed-dial-action-invite_user-logo');
    expect(logoButton).toBeTruthy();
    await act(async () => {
      fireEvent.press(logoButton);
    });
    expect(handleInvite).toHaveBeenCalledTimes(1);

    // Reopen dial
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Quick action menu'));
    });

    // 2. Press via the Name pill label
    const labelButton = screen.getByTestId('speed-dial-action-invite_user-label');
    expect(labelButton).toBeTruthy();
    await act(async () => {
      fireEvent.press(labelButton);
    });
    expect(handleInvite).toHaveBeenCalledTimes(2);
  });
});
