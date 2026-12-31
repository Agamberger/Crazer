import {
  ExpoMessage,
  ExpoTicket,
  buildMessages,
  chunk,
  countDelivered,
  findInvalidTokens,
  parseNotificationId,
  secretsMatch,
} from './push';

const notification = {
  title: 'Invitation à une sortie',
  body: 'Alice t’invite à « Karting ».',
  data: { route: '/outing/abc' },
};

describe('buildMessages', () => {
  it('builds one message per device with the deep-link payload', () => {
    const messages = buildMessages(notification, [
      { token: 'ExponentPushToken[a]' },
      { token: 'ExponentPushToken[b]' },
    ]);
    expect(messages).toHaveLength(2);
    expect(messages[0]).toEqual({
      to: 'ExponentPushToken[a]',
      title: notification.title,
      body: notification.body,
      data: { route: '/outing/abc' },
      sound: 'default',
      channelId: 'default',
    });
    expect(messages[1].to).toBe('ExponentPushToken[b]');
  });

  it('sends an empty payload when the notification has no data', () => {
    const [message] = buildMessages({ ...notification, data: null }, [
      { token: 'ExponentPushToken[a]' },
    ]);
    expect(message.data).toEqual({});
  });

  it('builds nothing for a user without devices', () => {
    expect(buildMessages(notification, [])).toEqual([]);
  });
});

describe('chunk', () => {
  it('splits a list into batches of the given size', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 100)).toEqual([]);
    expect(chunk([1, 2], 5)).toEqual([[1, 2]]);
  });
});

describe('Expo tickets', () => {
  const messages = ['a', 'b', 'c'].map((id): ExpoMessage => ({
    to: `ExponentPushToken[${id}]`,
    title: 't',
    body: 'b',
    data: {},
    sound: 'default',
    channelId: 'default',
  }));

  it('flags only the tokens Expo says are no longer registered', () => {
    const tickets: ExpoTicket[] = [
      { status: 'ok', id: '1' },
      { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
      { status: 'error', message: 'too big', details: { error: 'MessageTooBig' } },
    ];
    expect(findInvalidTokens(messages, tickets)).toEqual(['ExponentPushToken[b]']);
  });

  it('ignores tickets that have no matching message', () => {
    const tickets: ExpoTicket[] = [
      { status: 'ok' },
      { status: 'ok' },
      { status: 'ok' },
      { status: 'error', details: { error: 'DeviceNotRegistered' } },
    ];
    expect(findInvalidTokens(messages, tickets)).toEqual([]);
  });

  it('counts the delivered notifications', () => {
    expect(countDelivered([{ status: 'ok' }, { status: 'error' }, { status: 'ok' }])).toBe(2);
    expect(countDelivered([])).toBe(0);
  });
});

describe('secretsMatch', () => {
  it('accepts the exact secret', () => {
    expect(secretsMatch('s3cret', 's3cret')).toBe(true);
  });

  it('refuses a wrong, truncated or missing secret', () => {
    expect(secretsMatch('s3cre7', 's3cret')).toBe(false);
    expect(secretsMatch('s3cre', 's3cret')).toBe(false);
    expect(secretsMatch(null, 's3cret')).toBe(false);
    expect(secretsMatch('', 's3cret')).toBe(false);
  });

  it('refuses everything when the server has no secret configured', () => {
    expect(secretsMatch('anything', undefined)).toBe(false);
    expect(secretsMatch('', '')).toBe(false);
  });
});

describe('parseNotificationId', () => {
  const id = '3f2b8c1e-5d4a-4e6b-9a7c-1b2d3e4f5a6b';

  it('reads a UUID notification_id', () => {
    expect(parseNotificationId({ notification_id: id })).toBe(id);
  });

  it('refuses anything else', () => {
    expect(parseNotificationId(null)).toBeNull();
    expect(parseNotificationId('x')).toBeNull();
    expect(parseNotificationId({})).toBeNull();
    expect(parseNotificationId({ notification_id: 42 })).toBeNull();
    expect(parseNotificationId({ notification_id: "1' OR '1'='1" })).toBeNull();
  });
});
