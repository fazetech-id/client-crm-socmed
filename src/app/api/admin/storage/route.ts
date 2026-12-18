import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';
import { getStorageSetting } from '@/lib/storage';
import { maskSecretValue } from '@/lib/social/channel-configs';

const updateStorageSchema = z.object({
  provider: z.enum(['LOCAL', 'S3']),
  localDir: z.string().min(1).default('public/uploads/inbox'),
  s3Bucket: z.string().optional().nullable(),
  s3Region: z.string().optional().nullable(),
  s3Endpoint: z.string().optional().nullable(),
  s3AccessKey: z.string().optional().nullable(),
  s3SecretKey: z.string().optional().or(z.literal('')),
  s3PublicUrl: z.string().optional().nullable(),
  maxFileSizeMb: z.coerce.number().int().min(1).max(200).default(25),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const setting = await getStorageSetting();
  return NextResponse.json({
    setting: {
      id: setting.id,
      provider: setting.provider,
      localDir: setting.localDir,
      s3Bucket: setting.s3Bucket || '',
      s3Region: setting.s3Region || '',
      s3Endpoint: setting.s3Endpoint || '',
      s3AccessKey: setting.s3AccessKey || '',
      s3SecretKeyMasked: setting.s3SecretKeyMasked || '',
      s3PublicUrl: setting.s3PublicUrl || '',
      maxFileSizeMb: setting.maxFileSizeMb,
      updatedAt: setting.updatedAt,
    },
  });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'roles.manage') && !hasPermission(session, 'channels.manage')) {
    return NextResponse.json({ error: 'Akses ditolak' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateStorageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Konfigurasi storage tidak valid' },
      { status: 400 }
    );
  }

  const { s3SecretKey, ...rest } = parsed.data;
  const hasNewSecret = s3SecretKey && s3SecretKey.trim().length > 0;

  const updated = await prisma.storageSetting.upsert({
    where: { id: 'default' },
    update: {
      ...rest,
      s3Bucket: rest.s3Bucket || null,
      s3Region: rest.s3Region || null,
      s3Endpoint: rest.s3Endpoint || null,
      s3AccessKey: rest.s3AccessKey || null,
      s3PublicUrl: rest.s3PublicUrl || null,
      ...(hasNewSecret
        ? {
            s3SecretKey: s3SecretKey.trim(),
            s3SecretKeyMasked: maskSecretValue(s3SecretKey),
          }
        : {}),
    },
    create: {
      id: 'default',
      ...rest,
      s3Bucket: rest.s3Bucket || null,
      s3Region: rest.s3Region || null,
      s3Endpoint: rest.s3Endpoint || null,
      s3AccessKey: rest.s3AccessKey || null,
      s3PublicUrl: rest.s3PublicUrl || null,
      ...(hasNewSecret
        ? {
            s3SecretKey: s3SecretKey.trim(),
            s3SecretKeyMasked: maskSecretValue(s3SecretKey),
          }
        : {}),
    },
  });

  return NextResponse.json({
    setting: {
      id: updated.id,
      provider: updated.provider,
      localDir: updated.localDir,
      s3Bucket: updated.s3Bucket || '',
      s3Region: updated.s3Region || '',
      s3Endpoint: updated.s3Endpoint || '',
      s3AccessKey: updated.s3AccessKey || '',
      s3SecretKeyMasked: updated.s3SecretKeyMasked || '',
      s3PublicUrl: updated.s3PublicUrl || '',
      maxFileSizeMb: updated.maxFileSizeMb,
      updatedAt: updated.updatedAt,
    },
  });
}
