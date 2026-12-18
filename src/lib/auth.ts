import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { UserRole } from '@prisma/client';
import { DEFAULT_ROLE_PERMISSIONS } from './rbac';

export const SESSION_COOKIE_NAME = 'crm_session';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleName?: string;
  permissions?: string[];
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET || 'dev-crm-social-secret-change-in-production-2026';
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleName: user.roleName || user.role,
    permissions: user.permissions || DEFAULT_ROLE_PERMISSIONS[user.role] || [],
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.id === 'string' &&
      typeof payload.name === 'string' &&
      typeof payload.email === 'string' &&
      typeof payload.role === 'string'
    ) {
      return {
        id: payload.id,
        name: payload.name,
        email: payload.email,
        role: payload.role as UserRole,
        roleName: typeof payload.roleName === 'string' ? payload.roleName : payload.role,
        permissions: Array.isArray(payload.permissions)
          ? (payload.permissions as string[])
          : DEFAULT_ROLE_PERMISSIONS[payload.role as UserRole] || [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function hasPermission(user: SessionUser | null, permission: string): boolean {
  if (!user) return false;
  const perms = user.permissions ?? DEFAULT_ROLE_PERMISSIONS[user.role] ?? [];
  return perms.includes(permission);
}

export function hasRole(user: SessionUser | null, allowedRoles: UserRole[]): boolean {
  if (!user) return false;
  return allowedRoles.includes(user.role);
}

export function canEditCrm(role: UserRole): boolean {
  return role === 'ADMIN' || role === 'SALES' || role === 'MARKETING';
}

export function canDeleteCrm(role: UserRole): boolean {
  return role === 'ADMIN' || role === 'SALES';
}

export function canEditSocial(role: UserRole): boolean {
  return role === 'ADMIN' || role === 'MARKETING';
}

export function canManageUsers(role: UserRole): boolean {
  return role === 'ADMIN';
}
