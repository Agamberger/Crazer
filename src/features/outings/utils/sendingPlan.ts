import { TicketPerson } from '../types/creation';
import { Point, SendingPlan, TicketFlight } from '../types/sending';

/** Beats of the intro, in seconds. */
export const CARD_APPEARS_AT = 0.84;
export const FAN_OPENS_AT = 1.04;
export const INTRO_END = 1.56;

export const FLIGHT_DURATION = 0.62;
/** Time left to read that it is sent, before the outing opens. */
export const READING_TIME = 1.7;

export const SEAT_SIZE = 68;
export const CARD_WIDTH = 96;
export const CARD_HEIGHT = 122;
export const CAPTION_HEIGHT = 118;
/** Room kept for the stub of the ticket, at the bottom of the screen. */
export const STUB_AREA_HEIGHT = 140;

const MAX_BOX_WIDTH = 358;
const SIDE_MARGIN = 16;
const ROW_HEIGHT = 106;
const MAX_SEATS = 12;

/**
 * One seat per friend; beyond twelve, the last seat stands for all the others (« +4 »).
 */
export const seatPeople = (people: ReadonlyArray<TicketPerson>): TicketPerson[] => {
  if (people.length <= MAX_SEATS) return [...people];
  const shown = people.slice(0, MAX_SEATS - 1);
  return [...shown, { id: 'others', name: `+${people.length - shown.length}`, avatarUrl: null }];
};

const seatsPerRow = (count: number): number => {
  if (count === 4) return 2;
  return count < 7 ? 3 : 4;
};

const placeSeats = (count: number, boxWidth: number): Point[] => {
  const perRow = seatsPerRow(count);
  const pitch = Math.min(perRow === 4 ? 86 : 100, boxWidth / perRow);
  return Array.from({ length: count }, (_seat, index) => {
    const row = Math.floor(index / perRow);
    const inRow = Math.min(perRow, count - row * perRow);
    return {
      x: boxWidth / 2 + ((index % perRow) - (inRow - 1) / 2) * pitch,
      y: row * ROW_HEIGHT + SEAT_SIZE / 2,
    };
  });
};

const planFlight = (seat: Point, index: number, count: number, fan: Point): TicketFlight => {
  const middle = (count - 1) / 2;
  const offset = middle > 0 ? (index - middle) / middle : 0;
  const gap = Math.min(56, 250 / Math.max(1, count - 1));
  const departure = index * Math.min(0.13, 0.65 / count);
  return {
    fan: {
      x: (index - middle) * gap,
      y: 18 * offset ** 2 - 4,
      angle: offset * Math.min(16, count * 4),
    },
    target: { x: seat.x - fan.x, y: seat.y - fan.y },
    spin: seat.x < fan.x ? -360 : 360,
    departure,
    landing: departure + FLIGHT_DURATION,
  };
};

/**
 * Places and times of the sending animation.
 * @param count number of seats, 0 when nobody is invited.
 * @param screen size of the screen, which the drawing shrinks to fit.
 */
export const planSending = (
  count: number,
  screen: { width: number; height: number },
): SendingPlan => {
  const width = Math.min(MAX_BOX_WIDTH, screen.width - 2 * SIDE_MARGIN);
  const seats = placeSeats(count, width);
  const seatsHeight = Math.ceil(count / seatsPerRow(count)) * ROW_HEIGHT;
  const height = (count > 0 ? seatsHeight + 14 : CARD_HEIGHT + 26) + CAPTION_HEIGHT;
  const fanY = count > 0 ? seatsHeight + 104 : CARD_HEIGHT / 2;
  const room = screen.height - STUB_AREA_HEIGHT;
  const scale = Math.min(1, (room - 2 * SIDE_MARGIN) / height);
  const flights = seats.map((seat, index) =>
    planFlight(seat, index, count, { x: width / 2, y: fanY }),
  );
  return {
    box: { width, height, scale },
    seats,
    fanY,
    fanFromBottom: STUB_AREA_HEIGHT + room / 2 - (fanY - height / 2) * scale,
    flights,
    landedAt: flights[flights.length - 1]?.landing ?? 0,
  };
};
