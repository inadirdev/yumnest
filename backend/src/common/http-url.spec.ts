import { isURL } from 'class-validator';
import { HTTP_URL_OPTIONS } from './http-url';

describe('Menu image URL rules', () => {
  it.each(['https://example.com/dish.jpg', 'http://example.com/a.png'])(
    'accepts %s',
    (url) => expect(isURL(url, HTTP_URL_OPTIONS)).toBe(true),
  );
  it.each(['example.com/photo.jpg', 'ftp://example.com/a.jpg', 'https://'])(
    'rejects %s',
    (url) => expect(isURL(url, HTTP_URL_OPTIONS)).toBe(false),
  );
});
