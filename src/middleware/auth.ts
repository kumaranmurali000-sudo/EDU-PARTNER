import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { sendError } from '../lib/errors.ts';
import {
  type AppRoleName,
  type HydratedAppUser,
  getDemoAppUser,
  upsertFirebaseUser,
} from '../db/users.ts';

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: HydratedAppUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    try {
      req.appUser = await getDemoAppUser();
      next();
    } catch (error) {
      console.error('Error loading demo account:', error);
      sendError(res, 500, 'INTERNAL_ERROR', 'Unable to initialize demo account.');
    }
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    try {
      req.appUser = await getDemoAppUser();
      next();
    } catch (error) {
      console.error('Error loading demo account:', error);
      sendError(res, 500, 'INTERNAL_ERROR', 'Unable to initialize demo account.');
    }
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.appUser = await upsertFirebaseUser({
      uid: decoded.uid,
      email: decoded.email ?? `${decoded.uid}@campus.local`,
      fullName: decoded.name ?? decoded.email?.split('@')[0] ?? 'Campus User',
      avatarUrl: decoded.picture ?? null,
    });
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token, falling back to demo account:', error);
    try {
      req.appUser = await getDemoAppUser();
      next();
    } catch (demoErr) {
      console.error('Error loading demo account fallback:', demoErr);
      sendError(res, 500, 'INTERNAL_ERROR', 'Unable to initialize demo account.');
    }
  }
};

export const requireRole = (...allowed: AppRoleName[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.appUser) {
      sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
      return;
    }
    if (!allowed.includes(req.appUser.role)) {
      sendError(
        res,
        403,
        'FORBIDDEN',
        `This action requires one of the following roles: ${allowed.join(', ')}.`,
      );
      return;
    }
    next();
  };
};
