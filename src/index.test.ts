import { describe, expect, it, type Mock, mock } from 'bun:test';
import DescopeClient from '@descope/node-sdk';
import type { Request } from 'express';
import DescopeStrategy from '.';
import { tokenFromCookie } from './token';

it('returns some properties', () => {
  expect<unknown>(
    new DescopeStrategy({
      projectId: 'P2NyeltBwxXl01AO1zxIRoqusres',
      verify: (payload, callback) => {
        callback(payload.destination);
      },
    }),
  ).toEqual({
    _options: {
      projectId: 'P2NyeltBwxXl01AO1zxIRoqusres',
      verify: expect.any(Function),
    },
    _realm: 'Users',
    _descopeClient: expect.any(Object),
    name: 'descope',
  });
});

describe('authenticate', () => {
  const authInfo = { jwt: 'jwt', token: { sub: 'user-id' } };

  const authenticateWith = async (
    info: any,
    loadByUserId: Mock<(userId: string) => Promise<unknown>>,
  ) => {
    const strategy: any = new DescopeStrategy({
      projectId: 'P2NyeltBwxXl01AO1zxIRoqusres',
      verify: (payload, callback) => callback(null, { id: payload.token.sub }, info),
    });
    strategy._descopeClient = {
      validateSession: mock().mockResolvedValue(authInfo),
      management: { user: { loadByUserId } },
    };
    strategy.success = mock();
    strategy.fail = mock();
    strategy.error = mock();
    await strategy.authenticate({ headers: { authorization: 'Bearer jwt' } });
    await new Promise(setImmediate);
    return strategy;
  };

  it('succeeds with the verified user when user details are not requested', async () => {
    const loadByUserId = mock();
    const strategy = await authenticateWith(undefined, loadByUserId);
    expect(strategy.success).toHaveBeenCalledWith({ id: 'user-id' }, undefined);
    expect(loadByUserId).not.toHaveBeenCalled();
  });

  it('succeeds with the loaded user details when requested', async () => {
    const userDetails = { userId: 'user-id', email: 'user@example.com' };
    const loadByUserId = mock().mockResolvedValue({ ok: true, data: userDetails });
    const strategy = await authenticateWith({ userDetails: true }, loadByUserId);
    expect(loadByUserId).toHaveBeenCalledWith('user-id');
    expect(strategy.success).toHaveBeenCalledWith(userDetails, { userDetails: true });
  });

  it('fails with a 401 challenge when loading user details is not ok', async () => {
    const loadByUserId = mock().mockResolvedValue({
      ok: false,
      error: {
        errorCode: 'E011003',
        errorDescription: 'User not found',
        errorMessage: 'missing user',
      },
    });
    const strategy = await authenticateWith({ userDetails: true }, loadByUserId);
    expect(strategy.fail).toHaveBeenCalledWith(
      'Bearer realm="Users", error="401", error_description="invalid_token"',
    );
    expect(strategy.success).not.toHaveBeenCalled();
  });

  it('fails with a 401 challenge when loading user details returns no data', async () => {
    const loadByUserId = mock().mockResolvedValue({ ok: true, data: undefined });
    const strategy = await authenticateWith({ userDetails: true }, loadByUserId);
    expect(strategy.fail).toHaveBeenCalledWith(
      'Bearer realm="Users", error="401", error_description="invalid_token"',
    );
    expect(strategy.success).not.toHaveBeenCalled();
  });

  it('errors when loading user details rejects', async () => {
    const loadError = new Error('network down');
    const loadByUserId = mock().mockRejectedValue(loadError);
    const strategy = await authenticateWith({ userDetails: true }, loadByUserId);
    expect(strategy.error).toHaveBeenCalledWith(loadError);
    expect(strategy.fail).not.toHaveBeenCalled();
    expect(strategy.success).not.toHaveBeenCalled();
  });
});

describe('malformed cookies', () => {
  const sessionCookie = `${DescopeClient.SessionTokenCookieName}=session-token-value`;
  const requestWithCookies = (cookie: string) => ({ headers: { cookie } }) as Request;

  it('skips a malformed cookie and still reads the session cookie', () => {
    expect(tokenFromCookie(requestWithCookies(`a=%; ${sessionCookie}; b=%E0%A4%A`))).toBe(
      'session-token-value',
    );
  });

  it('fails authentication with 401 on a malformed session cookie instead of rejecting', async () => {
    const verify = mock();
    const strategy = new DescopeStrategy({ projectId: 'P2NyeltBwxXl01AO1zxIRoqusres', verify });
    const fail = mock();
    Object.assign(strategy, { fail });

    await expect(
      strategy.authenticate.call(
        strategy as never,
        requestWithCookies(`a=%; ${DescopeClient.SessionTokenCookieName}=%`),
      ),
    ).resolves.toBeUndefined();
    expect(fail).toHaveBeenCalledWith(expect.stringContaining('error="401"'));
    expect(verify).not.toHaveBeenCalled();
  });
});

describe('token kinds', () => {
  const authenticateWithClaims = async (claims: Record<string, unknown>) => {
    const verify = mock();
    const strategy: any = new DescopeStrategy({
      projectId: 'P2NyeltBwxXl01AO1zxIRoqusres',
      verify,
    });
    strategy._descopeClient.validateJwt = mock().mockResolvedValue({ jwt: 'jwt', token: claims });
    strategy.fail = mock();
    await strategy.authenticate({ headers: { authorization: 'Bearer jwt' } });
    return { verify, fail: strategy.fail };
  };

  it.each([
    ['a session token', { drn: 'DS' }],
    ['an access token', { token_type: 'access_token' }],
  ])('accepts %s', async (_kind, claims) => {
    const { verify, fail } = await authenticateWithClaims(claims);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(fail).not.toHaveBeenCalled();
  });

  it.each([
    ['a refresh token', { drn: 'DSR' }],
    ['an ID token', { token_type: 'id_token' }],
    ['a token without a kind', { sub: 'user-id' }],
  ])('fails with a 401 challenge for %s', async (_kind, claims) => {
    const { verify, fail } = await authenticateWithClaims(claims);
    expect(fail).toHaveBeenCalledWith(expect.stringContaining('error="401"'));
    expect(verify).not.toHaveBeenCalled();
  });
});
