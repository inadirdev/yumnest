import { CONTACT_PHONE_PATTERN, emptyPhoneToNull } from './contact-phone';

describe('Contact phone', () => {
  it('trims numbers and clears blank fields', () => {
    expect(emptyPhoneToNull(' 03001234567 ')).toBe('03001234567');
    expect(emptyPhoneToNull('   ')).toBeNull();
    expect(emptyPhoneToNull(undefined)).toBeUndefined();
  });

  it.each(['03001234567', '+92 300 1234567', '1234567', '1'.repeat(15)])(
    'accepts %s',
    (phone) => expect(phone).toMatch(CONTACT_PHONE_PATTERN),
  );

  it.each(['123456', '1'.repeat(16), '0300abc1234', '++923001234567'])(
    'rejects %s',
    (phone) => expect(phone).not.toMatch(CONTACT_PHONE_PATTERN),
  );
});
