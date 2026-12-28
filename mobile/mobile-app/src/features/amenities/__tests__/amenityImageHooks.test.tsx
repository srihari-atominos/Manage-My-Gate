import React from 'react';
import { render } from '@testing-library/react-native';
import { AmenityDetailSheet } from '../components/AmenityDetailSheet';
import { ResidentAmenityDetailView } from '../components/ResidentAmenityDetailView';

const facility: any = {
  _id: 'f1',
  name: 'Pool',
  archetype: 'SHARED_CAPACITY',
  status: 'ACTIVE',
  images: ['/uploads/pool.jpg'],
  pricingConfig: { type: 'FREE', baseRate: 0 },
};

// Both components return early without a facility. A hook placed after that return makes React throw
// "Rendered more hooks than during the previous render" as soon as the facility arrives.
describe('amenity detail components', () => {
  it('AmenityDetailSheet can go from closed to open', async () => {
    const ui = (visible: boolean) => <AmenityDetailSheet visible={visible} onClose={jest.fn()} amenity={visible ? facility : null} />;
    const view = await render(ui(false));
    await view.rerender(ui(true));
    expect(view.getAllByText('Pool').length).toBeGreaterThan(0);
  });

  it('ResidentAmenityDetailView can go from loading to loaded', async () => {
    const view = await render(<ResidentAmenityDetailView facility={null as any} />);
    await view.rerender(<ResidentAmenityDetailView facility={facility} />);
    expect(view.getAllByText('Pool').length).toBeGreaterThan(0);
  });
});
