import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { OutingMember } from '@/features/outings/types/scheduling';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { AvatarStack } from '../components/AvatarStack';
import { HeroOutingCard } from '../components/HeroOutingCard';
import { HomeHeader } from '../components/HomeHeader';
import { StatCard } from '../components/HomeStats';
import { THEMES, useThemeStore } from '@/shared/theme';
import { OutingProgress } from '../utils/homeDashboardUtils';

const OUTING: OutingRow = {
  id: 'o',
  title: 'Virée au bord du canal',
  description: null,
  start_date: new Date(2026, 9, 25, 18).toISOString(),
  created_by: 'me',
  status: 'planned',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: null,
  created_at: '',
  updated_at: '',
};
const NOW = new Date(2026, 9, 22, 12);
const member = (id: string, name: string): OutingMember => ({
  userId: id,
  displayName: name,
  avatarUrl: null,
  status: 'accepted',
  isOrganizer: false,
});
const progress = (overrides: Partial<OutingProgress>): OutingProgress => ({
  isLive: false,
  stepCount: 0,
  stepNumber: 0,
  step: null,
  stepIsCurrent: false,
  endsAt: null,
  ...overrides,
});

describe('HomeHeader', () => {
  it('affiche la date, le salut et le compteur de la cloche', () => {
    const onPress = jest.fn();
    const { getByText, getByTestId, getByLabelText } = render(
      <HomeHeader
        dateLabel="Jeudi 22 octobre"
        firstName="Marc"
        unreadCount={2}
        onPressNotifications={onPress}
      />,
    );
    expect(getByText('Jeudi 22 octobre')).toBeTruthy();
    expect(getByText('Salut Marc')).toBeTruthy();
    expect(getByTestId('home-notifications-count')).toHaveTextContent('2');
    fireEvent.press(getByLabelText('Notifications, 2 non lues'));
    expect(onPress).toHaveBeenCalled();
  });

  it('sans notification ni prénom : pas de compteur, « Salut » seul', () => {
    const { getByText, queryByTestId } = render(
      <HomeHeader
        dateLabel="Jeudi 22 octobre"
        firstName=""
        unreadCount={0}
        onPressNotifications={jest.fn()}
      />,
    );
    expect(getByText('Salut')).toBeTruthy();
    expect(queryByTestId('home-notifications-count')).toBeNull();
  });
});

describe('AvatarStack', () => {
  it('affiche deux avatars puis « +N »', () => {
    const { getByText, queryByText } = render(
      <AvatarStack
        members={[member('a', 'Léa Martin'), member('b', 'Yann Aubert'), member('c', 'C D')]}
      />,
    );
    expect(getByText('LM')).toBeTruthy();
    expect(getByText('YA')).toBeTruthy();
    expect(getByText('+1')).toBeTruthy();
    expect(queryByText('CD')).toBeNull();
  });

  it("n'affiche rien sans participant", () => {
    const { toJSON } = render(<AvatarStack members={[]} />);
    expect(toJSON()).toBeNull();
  });
});

describe('HeroOutingCard', () => {
  const step = { title: 'Bowling' } as PlannedOutingRow;

  it('en cours : étape du moment et heure de fin', () => {
    const { getByTestId } = render(
      <HeroOutingCard
        outing={OUTING}
        members={[]}
        now={NOW}
        onPress={jest.fn()}
        progress={progress({
          isLive: true,
          stepCount: 4,
          stepNumber: 2,
          step,
          stepIsCurrent: true,
          endsAt: new Date(2026, 9, 22, 21, 30),
        })}
      />,
    );
    expect(getByTestId('home-hero-status')).toHaveTextContent('EN COURS');
    expect(getByTestId('home-hero-top-right')).toHaveTextContent('Étape 2 sur 4');
    expect(getByTestId('home-hero-detail')).toHaveTextContent("Bowling · jusqu'à 21h30");
  });

  it('en cours entre deux étapes : « Ensuite » sans heure de fin', () => {
    const { getByText, getByTestId } = render(
      <HeroOutingCard
        outing={OUTING}
        members={[]}
        now={NOW}
        onPress={jest.fn()}
        progress={progress({ isLive: true, stepCount: 4, stepNumber: 3, step })}
      />,
    );
    expect(getByText('Ensuite')).toBeTruthy();
    expect(getByTestId('home-hero-detail')).toHaveTextContent(/^Bowling$/);
  });

  it('à venir : jours restants et date', () => {
    const onPress = jest.fn();
    const { getByTestId, getByText } = render(
      <HeroOutingCard
        outing={OUTING}
        members={[]}
        now={NOW}
        onPress={onPress}
        progress={progress({})}
      />,
    );
    expect(getByTestId('home-hero-status')).toHaveTextContent('PROCHAINE');
    expect(getByTestId('home-hero-top-right')).toHaveTextContent('Dans 3 jours');
    expect(getByText('Quand')).toBeTruthy();
    expect(getByTestId('home-hero-detail')).toHaveTextContent(/18h$/);
    fireEvent.press(getByTestId('home-hero'));
    expect(onPress).toHaveBeenCalled();
  });

  it('passée : « PASSÉE » et jours écoulés, pas « PROCHAINE · Aujourd’hui »', () => {
    const { getByTestId } = render(
      <HeroOutingCard
        outing={{ ...OUTING, start_date: new Date(2026, 9, 19, 18).toISOString() }}
        members={[]}
        now={NOW}
        onPress={jest.fn()}
        progress={progress({})}
      />,
    );
    expect(getByTestId('home-hero-status')).toHaveTextContent('PASSÉE');
    expect(getByTestId('home-hero-top-right')).toHaveTextContent('Il y a 3 jours');
  });

  it('commencée juste avant minuit : pas encore « PASSÉE »', () => {
    const { getByTestId } = render(
      <HeroOutingCard
        outing={{ ...OUTING, start_date: new Date(2026, 9, 22, 23, 45).toISOString() }}
        members={[]}
        now={new Date(2026, 9, 23, 0, 10)}
        onPress={jest.fn()}
        progress={progress({})}
      />,
    );
    expect(getByTestId('home-hero-status')).toHaveTextContent('PROCHAINE');
  });

  it('sans date : « Date à définir » et pas de ligne « Quand »', () => {
    const { getByTestId, queryByText } = render(
      <HeroOutingCard
        outing={{ ...OUTING, start_date: null }}
        members={[]}
        now={NOW}
        onPress={jest.fn()}
        progress={progress({})}
      />,
    );
    expect(getByTestId('home-hero-top-right')).toHaveTextContent('Date à définir');
    expect(queryByText('Quand')).toBeNull();
  });

  describe('couleur selon l’état', () => {
    const PAST: OutingRow = { ...OUTING, start_date: new Date(2026, 9, 19, 18).toISOString() };
    const backgroundOf = (outing: OutingRow, hero: Partial<OutingProgress>): unknown => {
      const { getByTestId } = render(
        <HeroOutingCard
          outing={outing}
          members={[]}
          now={NOW}
          onPress={jest.fn()}
          progress={progress(hero)}
        />,
      );
      return StyleSheet.flatten(getByTestId('home-hero').props.style).backgroundColor;
    };

    afterEach(() => useThemeStore.setState({ themeName: 'night' }));

    it('en cours, prochaine et passée ont trois couleurs différentes', () => {
      const live = backgroundOf(OUTING, { isLive: true });
      const upcoming = backgroundOf(OUTING, {});
      const past = backgroundOf(PAST, {});
      expect(new Set([live, upcoming, past]).size).toBe(3);
    });

    it('utilise les couleurs du thème actif', () => {
      useThemeStore.setState({ themeName: 'mint' });
      const { colors } = THEMES.mint;
      expect(backgroundOf(OUTING, { isLive: true })).toBe(colors.secondary);
      expect(backgroundOf(OUTING, {})).toBe(colors.primary);
      expect(backgroundOf(PAST, {})).toBe(colors.surfaceLight);
    });
  });
});

describe('StatCard', () => {
  it('affiche la valeur, le total et la barre proportionnelle', () => {
    const { getByText, getByTestId } = render(
      <StatCard
        testID="s"
        label="Sorties · octobre"
        stat={{ value: 1, total: 4 }}
        unit="faites"
        barColor="#fff"
      />,
    );
    expect(getByText('Sorties · octobre')).toBeTruthy();
    expect(getByTestId('s-value')).toHaveTextContent('1 / 4 faites');
    expect(getByTestId('s-bar')).toHaveStyle({ width: '25%' });
  });

  it('barre vide quand le total est nul et plafonnée à 100 %', () => {
    const empty = render(
      <StatCard testID="e" label="x" stat={{ value: 0, total: 0 }} barColor="#fff" />,
    );
    expect(empty.getByTestId('e-bar')).toHaveStyle({ width: '0%' });
    const full = render(
      <StatCard testID="f" label="x" stat={{ value: 9, total: 3 }} barColor="#fff" />,
    );
    expect(full.getByTestId('f-bar')).toHaveStyle({ width: '100%' });
  });
});
