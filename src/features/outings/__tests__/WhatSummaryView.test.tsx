import React from 'react';
import { render } from '@testing-library/react-native';
import { WhatSummaryView } from '../components/hub/WhatSummaryView';
import { WhatSummary } from '../types/hub';

const summary = (overrides: Partial<WhatSummary>): WhatSummary => ({
  outingType: null,
  answeredCount: 0,
  attendingCount: 1,
  poolTitles: [],
  placedTitles: [],
  ...overrides,
});

describe('WhatSummaryView', () => {
  it('shows the wishes even though the outing type is not chosen', () => {
    const { getByTestId, queryByTestId } = render(
      <WhatSummaryView summary={summary({ poolTitles: ['Resto', 'Ciné'] })} />,
    );
    expect(getByTestId('hub-what-wishes')).toHaveTextContent('💡 Resto, Ciné');
    expect(queryByTestId('hub-what-empty')).toBeNull();
  });

  it('asks for the type when there is nothing yet', () => {
    const { getByTestId } = render(<WhatSummaryView summary={summary({})} />);
    expect(getByTestId('hub-what-empty')).toBeTruthy();
  });

  it('counts the pool once the type is chosen', () => {
    const { getByTestId } = render(
      <WhatSummaryView
        summary={summary({ outingType: 'precise', poolTitles: ['Resto'], placedTitles: ['Bar'] })}
      />,
    );
    expect(getByTestId('hub-what-activities')).toHaveTextContent(
      '📅 Bar · 1 activité dans la pool',
    );
  });
});
