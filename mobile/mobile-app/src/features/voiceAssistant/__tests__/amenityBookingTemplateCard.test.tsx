import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { AIAmenityBookingTemplateCard } from '../components/AIAmenityBookingTemplateCard';

describe('AIAmenityBookingTemplateCard', () => {
  const mockTemplate = {
    amenityId: '507f191e810c19729de86001',
    amenityName: 'Badminton Court 1',
    archetype: 'exclusive_hourly',
    ratePerHour: 200,
    pricingDisplay: '₹200/hr',
    capacity: 4,
    maxUsersPerSlot: 4,
    operatingHours: '06:00 - 22:00',
    date: '2026-11-04',
    datePresets: ['Today', 'Tomorrow', 'This Saturday', 'This Sunday'],
    availableSlots: [
      {
        id: 'slot_07_00',
        startTime: '07:00',
        endTime: '08:00',
        label: '07:00 AM - 08:00 AM',
        remainingCapacity: 2,
        badge: '2 spots left',
        price: 200,
      },
      {
        id: 'slot_19_00',
        startTime: '19:00',
        endTime: '20:00',
        label: '07:00 PM - 08:00 PM',
        remainingCapacity: 4,
        badge: '4 spots left',
        price: 200,
      },
    ],
    headcountPresets: [1, 2, 4],
    allowCustomDate: true,
    allowCustomTime: true,
    allowCustomHeadcount: true,
    allowCustomNotes: true,
  };

  it('renders the facility name, archetype, rate, and operating hours', async () => {
    const { getByText, getAllByText } = await render(
      <AIAmenityBookingTemplateCard template={mockTemplate} />
    );

    expect(getByText('Badminton Court 1')).toBeTruthy();
    expect(getByText(/exclusive hourly/i)).toBeTruthy();
    expect(getAllByText('₹200/hr').length).toBeGreaterThanOrEqual(1);
    expect(getByText(/06:00 - 22:00 • Max 4 users/)).toBeTruthy();
  });

  it('renders open slots with remaining spot badges (fully booked slots omitted)', async () => {
    const { getByText, queryByText } = await render(
      <AIAmenityBookingTemplateCard template={mockTemplate} />
    );

    // Open slots must be present
    expect(getByText('07:00 AM - 08:00 AM')).toBeTruthy();
    expect(getByText('2 spots left')).toBeTruthy();
    expect(getByText('07:00 PM - 08:00 PM')).toBeTruthy();
    expect(getByText('4 spots left')).toBeTruthy();

    // 08:00 AM was full and not in availableSlots -> must not exist
    expect(queryByText('08:00 AM - 09:00 AM')).toBeNull();
  });

  it('does NOT render in-chat payment method buttons per user requirements', async () => {
    const { queryByText, getByText } = await render(
      <AIAmenityBookingTemplateCard template={mockTemplate} />
    );

    // In-chat payment method radio buttons must be absent
    expect(queryByText('🪙 Resident Wallet')).toBeNull();
    expect(queryByText('💳 Pay Online Instant')).toBeNull();

    // Notice that payment is handled on final page must be present
    expect(getByText(/Digital Wallet.*Pay Online/i)).toBeTruthy();
  });

  it('navigates cleanly to the final payment page on Confirm with filled data', async () => {
    const handleNavigate = jest.fn();

    const { getByText } = await render(
      <AIAmenityBookingTemplateCard
        template={mockTemplate}
        onNavigate={handleNavigate}
      />
    );

    const confirmBtn = getByText('Confirm & Proceed to Payment');
    await act(async () => {
      fireEvent.press(confirmBtn);
    });

    expect(handleNavigate).toHaveBeenCalledTimes(1);
    expect(handleNavigate).toHaveBeenCalledWith(
      expect.stringContaining('/(resident)/amenities/booking/507f191e810c19729de86001?date=2026-11-04&slot=07%3A00&headcount=1&payOnline=1&step=payment')
    );
  });

  it('allows custom data filling (date, time, headcount stepper, notes) and passes them to payment navigation', async () => {
    const handleNavigate = jest.fn();

    const { getByText, getByPlaceholderText, getByLabelText } = await render(
      <AIAmenityBookingTemplateCard
        template={mockTemplate}
        onNavigate={handleNavigate}
      />
    );

    // The custom fields are folded away until asked for.
    await act(async () => { fireEvent.press(getByLabelText('Toggle custom edit inputs')); });

    const dateInput = getByPlaceholderText('YYYY-MM-DD (e.g. 2026-11-15)');
    const timeInput = getByPlaceholderText('HH:mm (e.g. 18:30)');
    const notesInput = getByPlaceholderText('e.g. Practice match, please keep lights on');
    const increaseBtn = getByLabelText('Increase headcount');

    await act(async () => {
      fireEvent.changeText(dateInput, '2026-11-15');
      fireEvent.changeText(timeInput, '18:30');
      fireEvent.changeText(notesInput, 'Tournament practice');
      fireEvent.press(increaseBtn); // increases headcount from 1 to 2
    });

    await act(async () => {
      fireEvent.press(getByText('Confirm & Proceed to Payment'));
    });

    expect(handleNavigate).toHaveBeenCalledWith(
      expect.stringContaining('date=2026-11-15')
    );
    expect(handleNavigate).toHaveBeenCalledWith(
      expect.stringContaining('slot=18%3A30')
    );
    expect(handleNavigate).toHaveBeenCalledWith(
      expect.stringContaining('headcount=2')
    );
    expect(handleNavigate).toHaveBeenCalledWith(
      expect.stringContaining('notes=Tournament%20practice')
    );
  });

  it('falls back to onSubmitBooking utterance if onNavigate is not provided', async () => {
    const handleSubmit = jest.fn();

    const { getByText } = await render(
      <AIAmenityBookingTemplateCard
        template={mockTemplate}
        onSubmitBooking={handleSubmit}
      />
    );

    await act(async () => {
      fireEvent.press(getByText('Confirm & Proceed to Payment'));
    });

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleSubmit).toHaveBeenCalledWith(
      expect.stringContaining('Book Badminton Court 1 on 2026-11-04 at 07:00 for 1 person')
    );
  });
});
