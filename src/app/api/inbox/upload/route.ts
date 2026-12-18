import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { MediaCategory, saveMediaFile } from '@/lib/storage';

const VALID_TYPES = new Set<MediaCategory>(['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT']);

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawType = formData.get('expectedType');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File wajib dilampirkan' }, { status: 400 });
    }

    const expectedType =
      typeof rawType === 'string' && VALID_TYPES.has(rawType as MediaCategory)
        ? (rawType as MediaCategory)
        : undefined;

    const saved = await saveMediaFile(file, expectedType);
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal mengunggah file';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
