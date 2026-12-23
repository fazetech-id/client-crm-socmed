import { NextRequest, NextResponse } from 'next/server';
import { SocialPlatform } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  GET as metaWabaGet,
  POST as metaWabaPost,
} from '@/app/api/waba/meta-webhook/route';

/**
 * Unified Webhook Verification (GET)
 * Supports /api/webhooks/whatsapp (delegated to Meta WABA webhook)
 * as well as /api/webhooks/instagram, /facebook, /threads, etc.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform: rawPlatform } = await context.params;
  const platform = rawPlatform.toUpperCase();

  if (platform === 'WHATSAPP') {
    return metaWabaGet(req);
  }

  const { searchParams } = req.nextUrl;
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token && challenge) {
    const envVerifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
    if (envVerifyToken && token === envVerifyToken) {
      return new NextResponse(challenge, {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      });
    }

    if (Object.values(SocialPlatform).includes(platform as SocialPlatform)) {
      const accounts = await prisma.socialAccount.findMany({
        where: { platform: platform as SocialPlatform },
        select: { configJson: true },
      });

      const matched = accounts.some((acc) => {
        if (!acc.configJson) return false;
        try {
          const parsed = JSON.parse(acc.configJson) as Record<string, string>;
          return parsed.webhookVerifyToken === token;
        } catch {
          return false;
        }
      });

      if (matched) {
        return new NextResponse(challenge, {
          status: 200,
          headers: { 'Content-Type': 'text/plain' },
        });
      }
    }
  }

  return NextResponse.json({ error: 'Forbidden: invalid verify token' }, { status: 403 });
}

/**
 * Unified Webhook Receiver (POST)
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform: rawPlatform } = await context.params;
  const platform = rawPlatform.toUpperCase();

  if (platform === 'WHATSAPP') {
    return metaWabaPost(req);
  }

  try {
    const body = await req.json();
    await prisma.auditLog.create({
      data: {
        userName: `${platform} Webhook`,
        action: 'CREATE',
        entityType: 'CHANNEL_WEBHOOK',
        summary: `Webhook diterima untuk ${platform}: ${JSON.stringify(body).slice(0, 160)}`,
      },
    });
  } catch {
    // Ignore non-JSON payloads
  }

  return NextResponse.json({ received: true, platform });
}
