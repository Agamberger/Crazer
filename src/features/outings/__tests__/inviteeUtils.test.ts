import {
  inviteActionLabel,
  sendingLabel,
  sentMessage,
  summarizeFirstNames,
  toTicketPerson,
} from '../utils/inviteeUtils';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

const people = (...names: string[]) => names.map((name) => ({ id: name, name, avatarUrl: null }));

describe('inviteeUtils', () => {
  it('toTicketPerson falls back to the email when there is no name', () => {
    const friend = {
      id: 'bob',
      fullName: null,
      email: 'bob@crazer.app',
      avatarUrl: null,
      friendshipStatus: 'accepted' as const,
    };
    expect(toTicketPerson(friend)).toEqual({ id: 'bob', name: 'bob', avatarUrl: null });
  });

  it('summarizeFirstNames lists up to four people, then counts', () => {
    expect(summarizeFirstNames(people('Bob Martin'))).toBe('Bob');
    expect(summarizeFirstNames(people('Bob', 'Inès', 'Tom', 'Léa'))).toBe('Bob, Inès, Tom et Léa');
    expect(summarizeFirstNames(people('Bob', 'Inès', 'Tom', 'Léa', 'Max'))).toBe(
      'Bob, Inès et 3 autres',
    );
  });

  it('inviteActionLabel names a single friend', () => {
    expect(inviteActionLabel(people('Bob Martin'))).toBe('Inviter Bob');
    expect(inviteActionLabel(people('Bob', 'Inès'))).toBe('Inviter 2 amis');
  });

  it('sentMessage and sendingLabel follow the number of friends', () => {
    expect(sentMessage([]).title).toBe('C’est créé !');
    expect(sentMessage(people('Bob'))).toEqual({
      title: 'C’est envoyé !',
      text: 'Bob va choisir avec toi.',
    });
    expect(sentMessage(people('Bob', 'Inès')).text).toBe('Bob et Inès vont choisir avec toi.');
    expect([[], people('Bob'), people('Bob', 'Inès')].map(sendingLabel)).toEqual([
      'On prépare la sortie…',
      'Le ticket part…',
      'On distribue les tickets…',
    ]);
  });
});
