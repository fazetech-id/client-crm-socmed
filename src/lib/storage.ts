import fs from 'node:fs/promises';
import path from 'node:path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { prisma } from '@/lib/prisma';

export type MediaCategory = 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT';

export const WABA_MEDIA_LIMITS: Record<
  MediaCategory,
  { maxMb: number; label: string; accept: string; formats: string }
> = {
  IMAGE: {
    maxMb: 5,
    label: 'Image',
    accept: 'image/jpeg,image/png,image/webp',
    formats: 'JPG, PNG, WebP',
  },
  VIDEO: {
    maxMb: 16,
    label: 'Video',
    accept: 'video/mp4,video/3gpp',
    formats: 'MP4, 3GPP',
  },
  AUDIO: {
    maxMb: 16,
    label: 'Audio',
    accept: 'audio/mpeg,audio/ogg,audio/aac,audio/mp4,audio/amr',
    formats: 'MP3, OGG, AAC, M4A, AMR',
  },
  DOCUMENT: {
    maxMb: 100,
    label: 'Document',
    accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv',
    formats: 'PDF, DOCX, XLSX, PPTX, TXT, CSV',
  },
};

export function detectMediaType(mimeType: string): MediaCategory {
  if (mimeType.startsWith('image/')) return 'IMAGE';
  if (mimeType.startsWith('video/')) return 'VIDEO';
  if (mimeType.startsWith('audio/')) return 'AUDIO';
  return 'DOCUMENT';
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function getStorageSetting() {
  const existing = await prisma.storageSetting.findUnique({ where: { id: 'default' } });
  if (existing) return existing;
  return prisma.storageSetting.create({
    data: {
      id: 'default',
      provider: 'LOCAL',
      localDir: 'public/uploads/inbox',
      maxFileSizeMb: 100,
    },
  });
}

export async function saveMediaFile(
  file: File,
  expectedType?: MediaCategory
): Promise<{
  mediaUrl: string;
  mediaType: MediaCategory;
  fileName: string;
  fileSize: number;
}> {
  const mediaType = detectMediaType(file.type || '');

  if (expectedType && mediaType !== expectedType) {
    throw new Error(
      `Tipe file tidak sesuai. Anda memilih upload ${WABA_MEDIA_LIMITS[expectedType].label} (${WABA_MEDIA_LIMITS[expectedType].formats}).`
    );
  }

  const wabaLimitMb = WABA_MEDIA_LIMITS[mediaType].maxMb;
  const maxBytes = wabaLimitMb * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      `Ukuran ${WABA_MEDIA_LIMITS[mediaType].label} melebihi batas WhatsApp Business WABA (maks ${wabaLimitMb} MB).`
    );
  }

  const setting = await getStorageSetting();
  const bytes = Buffer.from(await file.arrayBuffer());
  const safeName = sanitizeFileName(file.name || 'attachment');
  const uniqueKey = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

  if (setting.provider === 'S3') {
    if (!setting.s3Bucket || !setting.s3AccessKey || !setting.s3SecretKey) {
      throw new Error('Konfigurasi S3 Storage belum lengkap (Bucket, Access Key, Secret Key wajib diisi)');
    }

    const client = new S3Client({
      region: setting.s3Region || 'us-east-1',
      ...(setting.s3Endpoint ? { endpoint: setting.s3Endpoint, forcePathStyle: true } : {}),
      credentials: {
        accessKeyId: setting.s3AccessKey,
        secretAccessKey: setting.s3SecretKey,
      },
    });

    const objectKey = `inbox/${uniqueKey}`;
    await client.send(
      new PutObjectCommand({
        Bucket: setting.s3Bucket,
        Key: objectKey,
        Body: bytes,
        ContentType: file.type || 'application/octet-stream',
      })
    );

    const baseUrl = setting.s3PublicUrl
      ? setting.s3PublicUrl.replace(/\/$/, '')
      : setting.s3Endpoint
      ? `${setting.s3Endpoint.replace(/\/$/, '')}/${setting.s3Bucket}`
      : `https://${setting.s3Bucket}.s3.${setting.s3Region || 'us-east-1'}.amazonaws.com`;

    return {
      mediaUrl: `${baseUrl}/${objectKey}`,
      mediaType,
      fileName: file.name,
      fileSize: file.size,
    };
  }

  // LOCAL storage
  const relDir = setting.localDir || 'public/uploads/inbox';
  const targetDir = path.resolve(process.cwd(), relDir);
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, uniqueKey), bytes);

  const publicUrl = relDir.startsWith('public')
    ? `/${relDir.replace(/^public\/?/, '').replace(/\\/g, '/')}/${uniqueKey}`
    : `/uploads/inbox/${uniqueKey}`;

  return {
    mediaUrl: publicUrl.replace(/\/+/g, '/'),
    mediaType,
    fileName: file.name,
    fileSize: file.size,
  };
}
