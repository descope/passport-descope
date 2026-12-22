import { describe, expect, it, type Mock, mock } from 'bun:test';
import { createHash, generateKeyPairSync, type KeyObject, randomUUID, sign } from 'node:crypto';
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

describe('signed tokens', () => {
  const projectId = 'P2NyeltBwxXl01AO1zxIRoqusres';
  const publicOrigin = 'https://api.example.com';
  const projectKeys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const clientKeys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const { crv, kty, x, y } = clientKeys.publicKey.export({ format: 'jwk' });
  const clientJwk = { crv, kty, x, y };
  const clientKeyThumbprint = createHash('sha256')
    .update(JSON.stringify(clientJwk))
    .digest('base64url');

  const signJwt = (header: object, payload: object, key: KeyObject) => {
    const signingInput = [{ alg: 'ES256', ...header }, payload]
      .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
      .join('.');
    const signature = sign('sha256', Buffer.from(signingInput), { key, dsaEncoding: 'ieee-p1363' });
    return `${signingInput}.${signature.toString('base64url')}`;
  };

  const nowInSeconds = () => Math.floor(Date.now() / 1000);

  const sessionToken = (claims: object = {}) =>
    signJwt(
      { kid: 'project-key' },
      { iss: projectId, sub: 'user-id', drn: 'DS', exp: nowInSeconds() + 60, ...claims },
      projectKeys.privateKey,
    );

  const boundToken = () => sessionToken({ cnf: { jkt: clientKeyThumbprint } });

  const proofFor = (token: string, htu: string) =>
    signJwt(
      { typ: 'dpop+jwt', jwk: clientJwk },
      {
        jti: randomUUID(),
        htm: 'GET',
        htu,
        iat: nowInSeconds(),
        ath: createHash('sha256').update(token).digest('base64url'),
      },
      clientKeys.privateKey,
    );

  const authenticateRequest = async (options: object, headers: Record<string, string>) => {
    const verify = mock();
    const strategy: any = new DescopeStrategy({ projectId, verify, ...options });
    strategy._descopeClient.getKey = async () => projectKeys.publicKey;
    strategy.fail = mock();
    await strategy.authenticate({ method: 'GET', originalUrl: '/orders?page=1', headers });
    return { verify, fail: strategy.fail };
  };

  const expectAccepted = ({ verify, fail }: { verify: Mock<any>; fail: Mock<any> }) => {
    expect(fail).not.toHaveBeenCalled();
    expect(verify).toHaveBeenCalledTimes(1);
  };

  const expectRejected = (
    { verify, fail }: { verify: Mock<any>; fail: Mock<any> },
    reason: string,
  ) => {
    expect(fail).toHaveBeenCalledWith(expect.stringContaining(reason));
    expect(verify).not.toHaveBeenCalled();
  };

  describe('audience', () => {
    const bearer = (aud: string) => ({ authorization: `Bearer ${sessionToken({ aud })}` });

    it('accepts a token for a configured audience', async () => {
      expectAccepted(
        await authenticateRequest({ audience: ['orders', 'billing'] }, bearer('orders')),
      );
    });

    it('rejects a token for another audience', async () => {
      expectRejected(
        await authenticateRequest({ audience: 'orders' }, bearer('other-app')),
        '"aud"',
      );
    });

    it('rejects a session token without an audience when one is configured', async () => {
      expectRejected(
        await authenticateRequest(
          { audience: 'orders' },
          { authorization: `Bearer ${sessionToken()}` },
        ),
        '"aud"',
      );
    });

    it('accepts any audience when none is configured', async () => {
      expectAccepted(await authenticateRequest({}, bearer('other-app')));
    });
  });

  describe('DPoP', () => {
    const enforced = {
      dpopRequestUrl: (req: Request) => `${publicOrigin}${req.originalUrl}`,
    };

    it.each(['DPoP', 'Bearer'])(
      'accepts a bound token with a valid proof as %s',
      async (scheme) => {
        const token = boundToken();
        expectAccepted(
          await authenticateRequest(enforced, {
            authorization: `${scheme} ${token}`,
            dpop: proofFor(token, `${publicOrigin}/orders`),
          }),
        );
      },
    );

    it.each(['DPoP', 'Bearer'])('rejects a bound token without a proof as %s', async (scheme) => {
      expectRejected(
        await authenticateRequest(enforced, { authorization: `${scheme} ${boundToken()}` }),
        'DPoP proof required',
      );
    });

    it('rejects a bound session cookie without a proof', async () => {
      expectRejected(
        await authenticateRequest(enforced, {
          cookie: `${DescopeClient.SessionTokenCookieName}=${boundToken()}`,
        }),
        'DPoP proof required',
      );
    });

    it('accepts an unbound session cookie when the DPoP header has no token', async () => {
      expectAccepted(
        await authenticateRequest(enforced, {
          authorization: 'DPoP',
          cookie: `${DescopeClient.SessionTokenCookieName}=${sessionToken()}`,
        }),
      );
    });

    it('rejects a proof made for another URL', async () => {
      const token = boundToken();
      expectRejected(
        await authenticateRequest(enforced, {
          authorization: `DPoP ${token}`,
          dpop: proofFor(token, `${publicOrigin}/other`),
        }),
        'htu',
      );
    });

    it('rejects an unbound token sent with the DPoP scheme', async () => {
      expectRejected(
        await authenticateRequest(enforced, { authorization: `DPoP ${sessionToken()}` }),
        'not DPoP-bound',
      );
    });

    it('still accepts an unbound bearer token', async () => {
      expectAccepted(
        await authenticateRequest(enforced, { authorization: `Bearer ${sessionToken()}` }),
      );
    });

    it('ignores the DPoP scheme when the request URL is not configured', async () => {
      expectRejected(
        await authenticateRequest({}, { authorization: `DPoP ${boundToken()}` }),
        'session token is required',
      );
    });

    it('fails with a 401 challenge when the request URL callback throws', async () => {
      const dpopRequestUrl = () => {
        throw new Error('no public origin');
      };
      expectRejected(
        await authenticateRequest(
          { dpopRequestUrl },
          { authorization: `Bearer ${sessionToken()}` },
        ),
        'no public origin',
      );
    });
  });
});
