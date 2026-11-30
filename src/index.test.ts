import DescopeStrategy from '.';

it('returns some properties', () => {
  expect(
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
    name: 'descope'
  });
});

describe('authenticate', () => {
  const authInfo = { jwt: 'jwt', token: { sub: 'user-id' } };

  const authenticateWith = async (info: any, loadByUserId: jest.Mock) => {
    const strategy: any = new DescopeStrategy({
      projectId: 'P2NyeltBwxXl01AO1zxIRoqusres',
      verify: (payload, callback) => callback(null, { id: payload.token.sub }, info),
    });
    strategy._descopeClient = {
      validateJwt: jest.fn().mockResolvedValue(authInfo),
      management: { user: { loadByUserId } },
    };
    strategy.success = jest.fn();
    strategy.fail = jest.fn();
    strategy.error = jest.fn();
    await strategy.authenticate({ headers: { authorization: 'Bearer jwt' } });
    await new Promise(setImmediate);
    return strategy;
  };

  it('succeeds with the verified user when user details are not requested', async () => {
    const loadByUserId = jest.fn();
    const strategy = await authenticateWith(undefined, loadByUserId);
    expect(strategy.success).toHaveBeenCalledWith({ id: 'user-id' }, undefined);
    expect(loadByUserId).not.toHaveBeenCalled();
  });

  it('succeeds with the loaded user details when requested', async () => {
    const userDetails = { userId: 'user-id', email: 'user@example.com' };
    const loadByUserId = jest.fn().mockResolvedValue({ ok: true, data: userDetails });
    const strategy = await authenticateWith({ userDetails: true }, loadByUserId);
    expect(loadByUserId).toHaveBeenCalledWith('user-id');
    expect(strategy.success).toHaveBeenCalledWith(userDetails, { userDetails: true });
  });

  it('fails with a 401 challenge when loading user details is not ok', async () => {
    const loadByUserId = jest.fn().mockResolvedValue({
      ok: false,
      error: { errorCode: 'E011003', errorDescription: 'User not found', errorMessage: 'missing user' },
    });
    const strategy = await authenticateWith({ userDetails: true }, loadByUserId);
    expect(strategy.fail).toHaveBeenCalledWith('Bearer realm="Users", error="401", error_description="invalid_token"');
    expect(strategy.success).not.toHaveBeenCalled();
  });

  it('fails with a 401 challenge when loading user details returns no data', async () => {
    const loadByUserId = jest.fn().mockResolvedValue({ ok: true, data: undefined });
    const strategy = await authenticateWith({ userDetails: true }, loadByUserId);
    expect(strategy.fail).toHaveBeenCalledWith('Bearer realm="Users", error="401", error_description="invalid_token"');
    expect(strategy.success).not.toHaveBeenCalled();
  });

  it('errors when loading user details rejects', async () => {
    const loadError = new Error('network down');
    const loadByUserId = jest.fn().mockRejectedValue(loadError);
    const strategy = await authenticateWith({ userDetails: true }, loadByUserId);
    expect(strategy.error).toHaveBeenCalledWith(loadError);
    expect(strategy.fail).not.toHaveBeenCalled();
    expect(strategy.success).not.toHaveBeenCalled();
  });
});
