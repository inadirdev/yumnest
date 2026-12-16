import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateReservationDto } from './reservation.dto';
describe('CreateReservationDto', () => {
  const restaurantId = 'a7d13927-e4ea-4d64-a38c-63a03b457b4f';
  const input = {
    restaurantId,
    reservationDate: '2030-05-01',
    reservationTime: '19:30',
    partySize: '4',
  };
  it('accepts and normalizes valid input', () => {
    const dto = plainToInstance(CreateReservationDto, input);
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.partySize).toBe(4);
  });
  it.each<[string, unknown]>([
    ['partySize', 0],
    ['partySize', 21],
    ['partySize', 2.5],
    ['reservationTime', '24:00'],
    ['reservationTime', '12:60'],
  ])('rejects invalid %s (case %#)', (field, value) => {
    const dto = plainToInstance(CreateReservationDto, {
      ...input,
      [field]: value,
    });
    expect(validateSync(dto).map((error) => error.property)).toContain(field);
  });
});
