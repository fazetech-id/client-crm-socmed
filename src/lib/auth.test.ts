import { describe, it, expect } from 'vitest';
import {
  canDeleteCrm,
  canEditCrm,
  canEditSocial,
  canManageUsers,
  hasPermission,
  signSessionToken,
  verifySessionToken,
} from './auth';

describe('auth & RBAC', () => {
  it('signs and verifies JWT session tokens with permissions', async () => {
    const user = {
      id: 'u-1',
      name: 'Support Lead',
      email: 'support@crm.local',
      role: 'SALES' as const,
      roleName: 'SUPPORT_LEAD',
      permissions: ['inbox.read', 'inbox.reply'],
    };
    const token = await signSessionToken(user);
    const verified = await verifySessionToken(token);
    expect(verified).toMatchObject(user);
    expect(hasPermission(verified, 'inbox.reply')).toBe(true);
    expect(hasPermission(verified, 'roles.manage')).toBe(false);
  });

  it('enforces role permissions accurately', () => {
    expect(canManageUsers('ADMIN')).toBe(true);
    expect(canManageUsers('SALES')).toBe(false);

    expect(canEditSocial('ADMIN')).toBe(true);
    expect(canEditSocial('MARKETING')).toBe(true);
    expect(canEditSocial('SALES')).toBe(false);

    expect(canDeleteCrm('ADMIN')).toBe(true);
    expect(canDeleteCrm('SALES')).toBe(true);
    expect(canDeleteCrm('MARKETING')).toBe(false);

    expect(canEditCrm('MARKETING')).toBe(true);
  });
});
