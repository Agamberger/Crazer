import { FLIGHT_DURATION, planSending, seatPeople, STUB_AREA_HEIGHT } from '../utils/sendingPlan';

const PHONE = { width: 390, height: 844 };
const people = (count: number) =>
  Array.from({ length: count }, (_person, index) => ({
    id: `p${index}`,
    name: `P${index}`,
    avatarUrl: null,
  }));

describe('sendingPlan', () => {
  it('seatPeople gives a seat to each friend, then counts the others', () => {
    expect(seatPeople(people(12))).toHaveLength(12);
    const seats = seatPeople(people(15));
    expect(seats).toHaveLength(12);
    expect(seats[11].name).toBe('+4');
  });

  it('sends each ticket to its own face, one after the other', () => {
    const { flights, seats, fanY, box, landedAt } = planSending(5, PHONE);
    flights.forEach(({ target }, index) => {
      expect(target.x + box.width / 2).toBeCloseTo(seats[index].x);
      expect(target.y + fanY).toBeCloseTo(seats[index].y);
    });
    expect(flights.map(({ departure }) => departure)).toEqual(
      [0, 1, 2, 3, 4].map((index) => index * 0.13),
    );
    expect(landedAt).toBeCloseTo(4 * 0.13 + FLIGHT_DURATION);
  });

  it('never takes much longer for a large group', () => {
    expect(planSending(12, PHONE).landedAt).toBeLessThan(0.65 + FLIGHT_DURATION);
  });

  it.each([0, 1, 4, 12])('fits a small screen with %i friends', (count) => {
    const screen = { width: 320, height: 568 };
    const { box, seats } = planSending(count, screen);
    expect(box.height * box.scale).toBeLessThanOrEqual(screen.height - STUB_AREA_HEIGHT);
    seats.forEach(({ x }) => {
      expect(x).toBeGreaterThanOrEqual(34);
      expect(x).toBeLessThanOrEqual(box.width - 34);
    });
  });

  it('has nothing to send when nobody is invited', () => {
    expect(planSending(0, PHONE)).toMatchObject({ flights: [], seats: [], landedAt: 0 });
  });
});
