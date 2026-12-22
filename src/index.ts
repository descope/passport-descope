import DescopeClient from '@descope/node-sdk';
import type { Request } from 'express';
import type { StrategyCreatedStatic } from 'passport';
import { tokenFromCookie, tokenFromHeader } from './token';

type VerifyCallback = (
  payload: any,
  verifyCallback: (err?: Error | null, user?: unknown, info?: any) => void,
  req: Request,
) => void;

interface Options {
  /** Descope project id to use */
  projectId: string;
  /** Descope optional management key to retrieve extra user details */
  managementKey?: string;
  /** The callback to load the user details if stored outside of Descope */
  verify: VerifyCallback;
  /** The realm for the challenge */
  realm?: string;
  /** The scopes for the challenge */
  scope?: [string] | string;
  /** Only accept tokens issued for one of these audiences */
  audience?: string | string[];
  /** Returns the absolute URL the client called. Setting it accepts the DPoP scheme and enforces proofs on DPoP-bound tokens */
  dpopRequestUrl?: (req: Request) => string;
}

type DescopeSdk = ReturnType<typeof DescopeClient>;
type ValidateSessionRes = ReturnType<DescopeSdk['validateSession']>;
type AuthenticationInfo = Awaited<ValidateSessionRes>;

/**
 * DescopeStrategy for PassportJS verifies that the given JWT token in either Authorization Bearer or DS cookie is valid.
 * It requires the Descope project ID and a verify function is there to allow the app to manipulate user details.
 */
class DescopeStrategy {
  name: string = 'descope';
  _descopeClient: DescopeSdk;
  _realm: string;
  _scope: [string];

  constructor(private _options: Options) {
    this._descopeClient = DescopeClient({
      projectId: _options.projectId,
      managementKey: _options.managementKey,
    });
    this._realm = _options.realm || 'Users';
    if (_options.scope) {
      this._scope = Array.isArray(_options.scope) ? _options.scope : [_options.scope];
    }
  }

  async authenticate(
    this: StrategyCreatedStatic & DescopeStrategy,
    req: Request,
    _authOptions?: any,
  ): Promise<void> {
    const { audience, dpopRequestUrl } = this._options;
    const headerToken = tokenFromHeader(req, Boolean(dpopRequestUrl));
    const token = headerToken || tokenFromCookie(req);
    let authInfo: AuthenticationInfo = null;
    try {
      authInfo = await this._descopeClient.validateSession(token, {
        audience,
        dpop: dpopRequestUrl && {
          proof: req.headers.dpop as string | undefined,
          method: req.method,
          url: dpopRequestUrl(req),
          authorizationScheme: headerToken ? req.headers.authorization?.split(' ')[0] : undefined,
        },
      });
    } catch (error) {
      const defaultMessage = 'No valid token provided';
      const message = error instanceof Error ? error.message : defaultMessage;
      return this.fail(this._challenge(401, message));
    }

    const verifyCallback = (err?: Error | null, user?: unknown, info?: any) => {
      if (err) {
        return this.error(err);
      }
      if (!user) {
        if (typeof info === 'string') {
          info = { message: info };
        }
        info = info || {};
        return this.fail(this._challenge(401, 'invalid_token', info.message));
      }
      if (info?.userDetails) {
        return this._descopeClient.management.user
          .loadByUserId(authInfo.token.sub)
          .then((res) => {
            if (!res.ok || !res.data) {
              return this.fail(this._challenge(401, 'invalid_token'));
            }
            return this.success(res.data, info);
          })
          .catch((error) => this.error(error));
      }
      return this.success(user, info);
    };

    this._options.verify(authInfo, verifyCallback, req);
  }

  /**
   * Generate a challenge response in case of failure
   * @param this the Descope strategy
   * @param code error code
   * @param desc error description
   * @param uri relevant uri for the error
   * @returns the challenge string
   */
  _challenge(
    this: StrategyCreatedStatic & DescopeStrategy,
    code?: number,
    desc?: string,
    uri?: string,
  ) {
    let challenge = `Bearer realm="${this._realm}"`;
    if (this._scope) {
      challenge += `, scope="${this._scope.join(' ')}"`;
    }
    if (code) {
      challenge += `, error="${code}"`;
    }
    if (desc) {
      challenge += `, error_description="${desc}"`;
    }
    if (uri) {
      challenge += `, error_uri="${uri}"`;
    }
    return challenge;
  }
}

export default DescopeStrategy;
