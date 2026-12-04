import { resolveApiUrl } from './api-url';

describe('resolveApiUrl', () => {
  it('uses local json-server port 3000 during ng serve and unit tests', () => {
    expect(resolveApiUrl({ hostname: 'localhost', port: '4200' })).toBe('http://localhost:3000');
    expect(resolveApiUrl({ hostname: '127.0.0.1', port: '4200' })).toBe('http://localhost:3000');
    expect(resolveApiUrl({ hostname: 'localhost', port: '' })).toBe('http://localhost:3000');
  });

  it('uses same-origin /api when hosted on Render or served via server.mjs', () => {
    expect(resolveApiUrl({ hostname: 'freshmarket.onrender.com', port: '' })).toBe('/api');
    expect(resolveApiUrl({ hostname: 'localhost', port: '8080' })).toBe('/api');
    expect(resolveApiUrl({ hostname: 'localhost', port: '3000' })).toBe('/api');
  });
});
