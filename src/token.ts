import DescopeClient from '@descope/node-sdk';
import type { Request } from 'express';

export const tokenFromCookie = (request: Request) => {
  const list = new Map<string, string>();
  const cookieHeader = request.headers?.cookie;
  if (!cookieHeader) return null;

  cookieHeader.split(`;`).forEach((cookie: string) => {
    let [name, ...rest] = cookie.split(`=`);
    name = name?.trim();
    if (!name) return;
    const value = rest.join(`=`).trim();
    if (!value) return;
    try {
      list.set(name, decodeURIComponent(value));
    } catch {
      return;
    }
  });

  return list.get(DescopeClient.SessionTokenCookieName);
};

export const tokenFromHeader = (request: Request, acceptDPoPScheme = false) => {
  const authHeader = request.headers?.authorization;
  if (!authHeader) return null;

  const parts = authHeader.split(' ');
  if (parts.length === 2) {
    const [scheme, credentials] = parts;
    if (/^Bearer$/i.test(scheme) || (acceptDPoPScheme && /^DPoP$/i.test(scheme))) {
      return credentials;
    }
  }
  return null;
};
