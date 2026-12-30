import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { MyAvailabilityCard } from '../components/planning/MyAvailabilityCard';

const EVENING = { start: '18:00', end: '23:00' };

describe('MyAvailabilityCard', () => {
  it('keeps the hours being edited when the outing is refreshed without a change', () => {
    const onSave = jest.fn();
    const card = () => (
      <MyAvailabilityCard slots={[{ ...EVENING }]} isSaving={false} onSave={onSave} />
    );
    const { getByTestId, rerender } = render(card());
    fireEvent.press(getByTestId('planning-my-slot-add'));

    rerender(card());
    fireEvent.press(getByTestId('btn-save-my-slot'));

    expect(onSave).toHaveBeenCalledWith([EVENING, { start: '09:00', end: '12:00' }]);
  });

  it('shows the hours saved from elsewhere', () => {
    const { queryByTestId, rerender } = render(
      <MyAvailabilityCard slots={[EVENING]} isSaving={false} onSave={jest.fn()} />,
    );

    rerender(
      <MyAvailabilityCard
        slots={[{ start: '09:00', end: '12:00' }, EVENING]}
        isSaving={false}
        onSave={jest.fn()}
      />,
    );

    expect(queryByTestId('planning-my-slot-2-remove')).not.toBeNull();
  });
});
