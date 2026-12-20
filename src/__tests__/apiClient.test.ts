import { ApiError, apiRequest, setAuthToken } from '@/api/client';

describe('apiRequest', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    setAuthToken(null);
  });

  function mockFetch(response: { ok: boolean; status: number; body?: unknown }) {
    return jest.fn(async () => ({
      ok: response.ok,
      status: response.status,
      text: async () => (typeof response.body === 'string' ? response.body : JSON.stringify(response.body ?? '')),
    })) as unknown as typeof fetch;
  }

  it('sends JSON with the bearer token and returns parsed data', async () => {
    const fetchMock = mockFetch({ ok: true, status: 200, body: { mainKobo: 2450000 } });
    global.fetch = fetchMock;
    setAuthToken('token-123');

    await expect(
      apiRequest('/wallet', { method: 'POST', body: { amount: 1 }, query: { page: 2, empty: undefined } }),
    ).resolves.toEqual({ mainKobo: 2450000 });

    const calls = (fetchMock as unknown as jest.Mock).mock.calls;
    const [url, init] = calls[0];
    expect(String(url)).toContain('/wallet?page=2');
    expect(String(url)).not.toContain('empty');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer token-123',
      'Content-Type': 'application/json',
    });
    expect(init.body).toBe(JSON.stringify({ amount: 1 }));
  });

  it('does not send the token when auth is false', async () => {
    const fetchMock = mockFetch({ ok: true, status: 200, body: { ok: true } });
    global.fetch = fetchMock;
    setAuthToken('secret-token');

    await apiRequest('/auth/login', { method: 'POST', body: {}, auth: false });
    const [, init] = (fetchMock as unknown as jest.Mock).mock.calls[0];
    expect(init.headers).not.toHaveProperty('Authorization');
  });

  it('maps an error response to ApiError with the backend message', async () => {
    global.fetch = mockFetch({
      ok: false,
      status: 422,
      body: { message: 'Insufficient wallet balance.', code: 'INSUFFICIENT_FUNDS' },
    });

    const promise = apiRequest('/transfers', { method: 'POST', body: {} });
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      message: 'Insufficient wallet balance.',
      status: 422,
      code: 'INSUFFICIENT_FUNDS',
    });
  });

  it('uses a friendly message for a network failure', async () => {
    global.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;

    await expect(apiRequest('/wallet')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      message: 'No connection to Campus Wallet. Check your network and try again.',
    });
  });

  it('uses a fallback message when the error body is empty', async () => {
    global.fetch = mockFetch({ ok: false, status: 500, body: '' });
    await expect(apiRequest('/wallet')).rejects.toMatchObject({
      status: 500,
      code: 'HTTP_ERROR',
      message: 'Request failed (500). Try again.',
    });
  });
});
