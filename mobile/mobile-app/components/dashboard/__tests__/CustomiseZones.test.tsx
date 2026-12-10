import React from 'react';
import { render } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { CustomiseAvailableZone } from '../CustomiseAvailableZone';
import { CustomiseDeckZone } from '../CustomiseDeckZone';
import { ALL_AVAILABLE_FEATURES } from '../../../src/features/dashboard/dashboardCatalog';

const features = ALL_AVAILABLE_FEATURES.slice(0, 6);

describe('Customise: feature grid', () => {
  it('shows one labelled tile per feature', async () => {
    const { getAllByLabelText } = await render(
      <GestureHandlerRootView>
        <CustomiseAvailableZone features={features} selectedIds={[]} onToggleSelect={jest.fn()} />
      </GestureHandlerRootView>
    );
    expect(getAllByLabelText(/Add to quick actions/)).toHaveLength(features.length);
  });

  it('marks pinned features as selected and says what a tap does', async () => {
    const pinned = features[1];
    const { getByLabelText } = await render(
      <GestureHandlerRootView>
        <CustomiseAvailableZone features={features} selectedIds={[pinned.id]} onToggleSelect={jest.fn()} />
      </GestureHandlerRootView>
    );
    const pinnedTile = getByLabelText(new RegExp(`${pinned.name}, Pinned quick action`));
    expect(pinnedTile.props.accessibilityState).toEqual({ selected: true });
    const other = getByLabelText(new RegExp(`${features[0].name}, Add to quick actions`));
    expect(other.props.accessibilityState).toEqual({ selected: false });
  });

  it('lays tiles out four across', async () => {
    const { toJSON } = await render(
      <GestureHandlerRootView>
        <CustomiseAvailableZone features={features} selectedIds={[]} onToggleSelect={jest.fn()} />
      </GestureHandlerRootView>
    );
    expect(JSON.stringify(toJSON())).toContain('w-1/4');
  });
});

describe('Customise: pinned deck', () => {
  it('shows how many of the seven slots are used', async () => {
    const items = features.slice(0, 3).map((f) => ({
      id: f.id,
      name: f.name,
      iconName: f.iconName,
      colorBg: '#fff',
      colorIcon: '#f90',
    }));
    const { getByText } = await render(
      <CustomiseDeckZone activeItems={items} onRemoveItem={jest.fn()} />
    );
    expect(getByText(/3\/7/)).toBeTruthy();
  });
});
