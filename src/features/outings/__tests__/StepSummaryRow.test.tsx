import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PlannedOutingRow } from '@/shared/types';
import { StepSummaryRow } from '../components/live/StepSummaryRow';
import { LiveRole } from '../types/liveTicket';
import { OptionView, ThreadStep } from '../types/thread';

const STEP: PlannedOutingRow = {
  id: 's1',
  outing_id: 'o1',
  activity_id: null,
  choice_status: 'open',
  decided_option_id: null,
  question_title: null,
  started_at: null,
  finished_at: null,
  ended_outing: false,
  place_id: null,
  title: 'Sport',
  description: null,
  notes: null,
  scheduled_for: '2026-11-14T18:00:00Z',
  duration_min: 60,
  status: 'pending',
  created_by: 'alice',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

const proposal = (id: string, isMine = false): OptionView => ({
  option: { id, stepId: 's1', title: id, placeId: null, createdAt: '2026-11-01T00:00:00Z' },
  place: null,
  voters: [],
  isMine,
});

const poll = (...options: OptionView[]): ThreadStep => ({
  step: STEP,
  number: 1,
  kind: 'poll',
  question: 'On va où ?',
  options,
});

const decided: ThreadStep = {
  step: STEP,
  number: 1,
  kind: 'fixed',
  title: 'Gymnase',
  place: null,
  isDecided: true,
};

const renderRow = (item: ThreadStep, role: LiveRole) =>
  render(
    <StepSummaryRow item={item} hasDate={false} role={role} onPress={jest.fn()} />,
  ).getByTestId('step-row-s1');

describe('StepSummaryRow', () => {
  it('counts the places proposed and tells the organizer to choose one', () => {
    const row = renderRow(poll(proposal('gym', true), proposal('stade')), 'organizer');
    expect(row).toHaveTextContent(/2 propositions/);
    expect(row).toHaveTextContent(/À choisir/);
    expect(row).toHaveProp('accessibilityLabel', 'Sport, 2 propositions, À choisir');
  });

  it('a single place proposed still has to be chosen', () => {
    const row = renderRow(poll(proposal('gym')), 'organizer');
    expect(row).toHaveTextContent(/1 proposition(?!s)/);
    expect(row).toHaveTextContent(/À choisir/);
  });

  it('asks a guest to vote, until they did', () => {
    expect(renderRow(poll(proposal('gym'), proposal('stade')), 'guest')).toHaveTextContent(
      /À voter/,
    );
    const voted = renderRow(poll(proposal('gym', true), proposal('stade')), 'guest');
    expect(voted).toHaveTextContent(/2 propositions/);
    expect(voted).not.toHaveTextContent(/À voter|À choisir/);
  });

  it('has nothing to choose from without a proposal', () => {
    const row = renderRow(poll(), 'organizer');
    expect(row).toHaveTextContent(/Lieu à choisir/);
    expect(row).not.toHaveTextContent(/À choisir|proposition/);
  });

  it('has nothing left to choose once the place is decided', () => {
    const row = renderRow(decided, 'organizer');
    expect(row).toHaveTextContent(/Choisi pour tous/);
    expect(row).not.toHaveTextContent(/À choisir/);
  });

  it('expects nothing from somebody who has not answered the invitation', () => {
    const row = renderRow(poll(proposal('gym'), proposal('stade')), 'invitee');
    expect(row).toHaveTextContent(/2 propositions/);
    expect(row).not.toHaveTextContent(/À voter|À choisir/);
  });

  it('the hour is a button of its own when it can change', () => {
    const onPress = jest.fn();
    const onChangeHour = jest.fn();
    const { getByTestId } = render(
      <StepSummaryRow
        item={decided}
        hasDate
        role="organizer"
        onPress={onPress}
        onChangeHour={onChangeHour}
      />,
    );
    fireEvent.press(getByTestId('step-hour-s1'));
    expect(onChangeHour).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });
});
