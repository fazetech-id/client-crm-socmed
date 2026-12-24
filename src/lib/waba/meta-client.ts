import { prisma } from '@/lib/prisma';
import { MediaCategory, saveMediaFile } from '@/lib/storage';

export interface MetaSendTemplateParams {
  phoneNumberId?: string | null;
  accessToken?: string | null;
  to: string;
  templateName: string;
  languageCode: string;
  category?: string;
  buttonType?: string;
  bodyVariables?: Array<{ name: string; value: string }>;
  headerMedia?: {
    mediaUrl: string;
    mediaType: MediaCategory;
    fileName?: string | null;
  } | null;
}

export interface MetaSendResult {
  mode: 'LIVE_META_API' | 'SIMULATED';
  ok: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Sends a WhatsApp Business template message via Meta Cloud API v21.0
 * when phoneNumberId and accessToken are configured; otherwise runs in
 * local simulation mode for safe testing.
 */
export async function sendMetaWabaTemplate(
  params: MetaSendTemplateParams
): Promise<MetaSendResult> {
  if (!params.phoneNumberId || !params.accessToken) {
    return {
      mode: 'SIMULATED',
      ok: true,
      messageId: `wamid.sim.${Date.now()}`,
    };
  }

  try {
    const components: Record<string, unknown>[] = [];

    if (params.headerMedia?.mediaUrl) {
      const mType = params.headerMedia.mediaType.toLowerCase();
      if (mType === 'image' || mType === 'video' || mType === 'document') {
        const mediaObj: Record<string, unknown> = { link: params.headerMedia.mediaUrl };
        if (mType === 'document' && params.headerMedia.fileName) {
          mediaObj.filename = params.headerMedia.fileName;
        }
        components.push({
          type: 'header',
          parameters: [{ type: mType, [mType]: mediaObj }],
        });
      }
    }

    if (params.bodyVariables && params.bodyVariables.length > 0) {
      components.push({
        type: 'body',
        parameters: params.bodyVariables.map((v) =>
          /^\d+$/.test(v.name)
            ? { type: 'text', text: v.value }
            : { type: 'text', parameter_name: v.name, text: v.value }
        ),
      });

      if (
        (params.category === 'AUTHENTICATION' ||
          params.buttonType === 'OTP' ||
          params.buttonType === 'COPY_CODE') &&
        params.bodyVariables[0]?.value
      ) {
        components.push({
          type: 'button',
          sub_type: 'url',
          index: '0',
          parameters: [{ type: 'text', text: params.bodyVariables[0].value }],
        });
      }
    }

    const templatePayload: Record<string, unknown> = {
      name: params.templateName,
      language: { code: params.languageCode || 'id' },
    };
    if (components.length > 0) {
      templatePayload.components = components;
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(params.phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: params.to.replace(/[^0-9+]/g, ''),
          type: 'template',
          template: templatePayload,
        }),
      }
    );

    const json = await res.json();
    if (!res.ok) {
      return {
        mode: 'LIVE_META_API',
        ok: false,
        error: json?.error?.message || `Meta API HTTP ${res.status}`,
      };
    }

    return {
      mode: 'LIVE_META_API',
      ok: true,
      messageId: json?.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      mode: 'LIVE_META_API',
      ok: false,
      error: err instanceof Error ? err.message : 'Network error calling Meta Cloud API',
    };
  }
}

export async function sendMetaWabaText(params: {
  phoneNumberId?: string | null;
  accessToken?: string | null;
  to: string;
  body: string;
}): Promise<MetaSendResult> {
  if (!params.phoneNumberId || !params.accessToken) {
    return {
      mode: 'SIMULATED',
      ok: false,
      error: 'Phone Number ID atau System User Token WABA belum dikonfigurasi.',
    };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(params.phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: params.to.replace(/[^0-9]/g, ''),
          type: 'text',
          text: { body: params.body },
        }),
      }
    );

    const json = (await res.json()) as {
      messages?: { id?: string }[];
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        mode: 'LIVE_META_API',
        ok: false,
        error: json?.error?.message || `Meta API HTTP ${res.status}`,
      };
    }

    return {
      mode: 'LIVE_META_API',
      ok: true,
      messageId: json?.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      mode: 'LIVE_META_API',
      ok: false,
      error: err instanceof Error ? err.message : 'Network error calling Meta Cloud API',
    };
  }
}

export async function sendMetaWabaMedia(params: {
  phoneNumberId?: string | null;
  accessToken?: string | null;
  to: string;
  mediaUrl: string;
  mediaType: MediaCategory;
  caption?: string;
  fileName?: string | null;
}): Promise<MetaSendResult> {
  if (!params.phoneNumberId || !params.accessToken) {
    return {
      mode: 'SIMULATED',
      ok: false,
      error: 'Phone Number ID atau System User Token WABA belum dikonfigurasi.',
    };
  }

  const mType = params.mediaType.toLowerCase() as 'image' | 'video' | 'audio' | 'document';
  const mediaPayload: Record<string, unknown> = { link: params.mediaUrl };
  if (params.caption && mType !== 'audio') {
    mediaPayload.caption = params.caption;
  }
  if (mType === 'document' && params.fileName) {
    mediaPayload.filename = params.fileName;
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(params.phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: params.to.replace(/[^0-9]/g, ''),
          type: mType,
          [mType]: mediaPayload,
        }),
      }
    );

    const json = (await res.json()) as {
      messages?: { id?: string }[];
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        mode: 'LIVE_META_API',
        ok: false,
        error: json?.error?.message || `Meta API HTTP ${res.status}`,
      };
    }

    return {
      mode: 'LIVE_META_API',
      ok: true,
      messageId: json?.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      mode: 'LIVE_META_API',
      ok: false,
      error: err instanceof Error ? err.message : 'Network error calling Meta Cloud API',
    };
  }
}

export async function getWabaCredentials(socialAccountId: string) {
  const account = await prisma.socialAccount.findUnique({
    where: { id: socialAccountId },
    select: { id: true, externalAccountId: true, configJson: true },
  });
  if (!account) return null;

  let cfg: Record<string, string> = {};
  try {
    if (account.configJson) cfg = JSON.parse(account.configJson);
  } catch {
    cfg = {};
  }

  return {
    wabaId: cfg.wabaId?.trim() || '',
    phoneNumberId: account.externalAccountId?.trim() || '',
    accessToken: cfg._liveToken?.trim() || '',
  };
}

export interface WabaTemplateButton {
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'COPY_CODE' | 'OTP';
  text: string;
  url?: string;
  phoneNumber?: string;
  example?: string;
}

export interface MetaTemplateParsed {
  name: string;
  category: string;
  language: string;
  status: string;
  parameterFormat: string;
  headerFormat: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  buttonType: string;
  buttonLabel: string | null;
  buttonsJson: string | null;
}

export async function syncMetaWabaTemplates(wabaId: string, accessToken: string): Promise<{
  ok: boolean;
  templates: MetaTemplateParsed[];
  error?: string;
}> {
  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(wabaId)}/message_templates?limit=100`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      }
    );
    const json = (await res.json()) as {
      data?: Array<{
        name?: string;
        category?: string;
        language?: string;
        status?: string;
        parameter_format?: string;
        components?: Array<{
          type?: string;
          format?: string;
          text?: string;
          code_expiration_minutes?: number;
          buttons?: Array<{
            type?: string;
            text?: string;
            url?: string;
            phone_number?: string;
            example?: string[];
          }>;
        }>;
      }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return { ok: false, templates: [], error: json?.error?.message || `Meta API HTTP ${res.status}` };
    }

    const parsed: MetaTemplateParsed[] = (json.data || []).map((t) => {
      const comps = Array.isArray(t.components) ? t.components : [];
      const header = comps.find((c) => c.type === 'HEADER');
      const body = comps.find((c) => c.type === 'BODY');
      const footer = comps.find((c) => c.type === 'FOOTER');
      const buttons = comps.find((c) => c.type === 'BUTTONS');
      const category = String(t.category || 'MARKETING').toUpperCase();
      const headerFormat = header?.format
        ? String(header.format).toUpperCase()
        : header?.text
        ? 'TEXT'
        : 'NONE';
      const firstBtn = buttons?.buttons?.[0];
      const buttonType = firstBtn?.type ? String(firstBtn.type).toUpperCase() : 'NONE';
      const parsedButtons: WabaTemplateButton[] = (buttons?.buttons || []).map((b) => ({
        type: (String(b.type || 'QUICK_REPLY').toUpperCase() as WabaTemplateButton['type']),
        text: String(b.text || '').trim(),
        ...(b.url ? { url: String(b.url) } : {}),
        ...(b.phone_number ? { phoneNumber: String(b.phone_number) } : {}),
        ...(Array.isArray(b.example) && b.example[0] ? { example: String(b.example[0]) } : {}),
      }));
      const defaultAuthBody = '{{1}} adalah kode verifikasi Anda. Demi keamanan, jangan bagikan kode ini.';
      const footerFallback =
        footer?.text
          ? String(footer.text)
          : footer?.code_expiration_minutes
          ? `Kode ini berlaku selama ${footer.code_expiration_minutes} menit.`
          : null;

      return {
        name: String(t.name || '').trim(),
        category,
        language: String(t.language || 'id').toLowerCase(),
        status: String(t.status || 'PENDING').toUpperCase(),
        parameterFormat: String(t.parameter_format || 'POSITIONAL').toUpperCase(),
        headerFormat,
        headerText: header?.text ? String(header.text) : null,
        bodyText: body?.text
          ? String(body.text)
          : category === 'AUTHENTICATION'
          ? defaultAuthBody
          : '(Media / Interactive Template)',
        footerText: footerFallback,
        buttonType,
        buttonLabel: firstBtn?.text ? String(firstBtn.text) : null,
        buttonsJson: parsedButtons.length > 0 ? JSON.stringify(parsedButtons) : null,
      };
    });

    return { ok: true, templates: parsed.filter((x) => x.name) };
  } catch (err) {
    return {
      ok: false,
      templates: [],
      error: err instanceof Error ? err.message : 'Gagal menghubungi Meta Graph API.',
    };
  }
}

export async function createMetaWabaTemplate(
  wabaId: string,
  accessToken: string,
  tpl: {
    name: string;
    category: string;
    language: string;
    parameterFormat?: 'POSITIONAL' | 'NAMED';
    headerFormat?: string;
    headerText?: string | null;
    headerExample?: string | null;
    bodyText: string;
    bodyExamples?: Array<{ name: string; value: string }>;
    footerText?: string | null;
    buttonType?: string;
    buttonLabel?: string | null;
    buttons?: WabaTemplateButton[];
    codeExpirationMinutes?: number | null;
  }
): Promise<{ ok: boolean; status?: string; error?: string }> {
  const components: Record<string, unknown>[] = [];
  if (tpl.category === 'AUTHENTICATION') {
    components.push({ type: 'BODY', add_security_recommendation: true });
    if (tpl.codeExpirationMinutes && tpl.codeExpirationMinutes > 0) {
      components.push({ type: 'FOOTER', code_expiration_minutes: tpl.codeExpirationMinutes });
    }
    components.push({
      type: 'BUTTONS',
      buttons: [
        {
          type: 'OTP',
          otp_type: 'COPY_CODE',
          text: tpl.buttonLabel || 'Salin Kode',
        },
      ],
    });
  } else {
    const hFmt = (tpl.headerFormat || (tpl.headerText ? 'TEXT' : 'NONE')).toUpperCase();
    if (hFmt === 'TEXT' && tpl.headerText) {
      const headerComp: Record<string, unknown> = {
        type: 'HEADER',
        format: 'TEXT',
        text: tpl.headerText,
      };
      if (tpl.headerExample) {
        headerComp.example =
          tpl.parameterFormat === 'NAMED'
            ? { header_text_named_params: [{ param_name: '1', example: tpl.headerExample }] }
            : { header_text: [tpl.headerExample] };
      }
      components.push(headerComp);
    } else if (hFmt === 'IMAGE' || hFmt === 'VIDEO' || hFmt === 'DOCUMENT') {
      components.push({ type: 'HEADER', format: hFmt });
    }

    const bodyComp: Record<string, unknown> = { type: 'BODY', text: tpl.bodyText };
    if (tpl.bodyExamples && tpl.bodyExamples.length > 0) {
      bodyComp.example =
        tpl.parameterFormat === 'NAMED'
          ? {
              body_text_named_params: tpl.bodyExamples.map((ex) => ({
                param_name: ex.name,
                example: ex.value || 'contoh',
              })),
            }
          : {
              body_text: [tpl.bodyExamples.map((ex) => ex.value || 'contoh')],
            };
    }
    components.push(bodyComp);

    if (tpl.footerText) {
      components.push({ type: 'FOOTER', text: tpl.footerText });
    }

    const btnList =
      tpl.buttons && tpl.buttons.length > 0
        ? tpl.buttons
        : tpl.buttonLabel
        ? [{ type: 'QUICK_REPLY' as const, text: tpl.buttonLabel }]
        : [];
    if (btnList.length > 0) {
      components.push({
        type: 'BUTTONS',
        buttons: btnList.slice(0, 10).map((b) => {
          if (b.type === 'URL') {
            return {
              type: 'URL',
              text: b.text,
              url: b.url || 'https://example.com',
              ...(b.example ? { example: [b.example] } : {}),
            };
          }
          if (b.type === 'PHONE_NUMBER') {
            return {
              type: 'PHONE_NUMBER',
              text: b.text,
              phone_number: b.phoneNumber || '+628123456789',
            };
          }
          if (b.type === 'COPY_CODE') {
            return {
              type: 'COPY_CODE',
              example: b.example || 'PROMO2026',
            };
          }
          return { type: 'QUICK_REPLY', text: b.text };
        }),
      });
    }
  }

  try {
    const payload: Record<string, unknown> = {
      name: tpl.name,
      category: tpl.category,
      language: tpl.language,
      components,
    };
    if (tpl.parameterFormat === 'NAMED' && tpl.category !== 'AUTHENTICATION') {
      payload.parameter_format = 'NAMED';
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(wabaId)}/message_templates`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      }
    );
    const json = (await res.json()) as { status?: string; error?: { message?: string } };
    if (!res.ok) {
      return { ok: false, error: json?.error?.message || `Meta API HTTP ${res.status}` };
    }
    return { ok: true, status: String(json.status || 'PENDING').toUpperCase() };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengirim template ke Meta.',
    };
  }
}

export async function deleteMetaWabaTemplate(
  wabaId: string,
  accessToken: string,
  templateName: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(
        wabaId
      )}/message_templates?name=${encodeURIComponent(templateName)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      }
    );
    const json = (await res.json()) as { success?: boolean; error?: { message?: string; code?: number } };
    if (!res.ok && json?.error?.code !== 100) {
      return { ok: false, error: json?.error?.message || `Meta API HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghapus template di Meta.',
    };
  }
}

export async function fetchMetaWabaProfileAndHealth(
  phoneNumberId: string,
  accessToken: string
): Promise<{
  ok: boolean;
  qualityRating?: string;
  messagingTier?: string;
  isVerifiedBusiness?: boolean;
  about?: string;
  businessCategory?: string;
  address?: string;
  email?: string;
  website?: string;
  error?: string;
}> {
  try {
    const [phoneRes, profileRes] = await Promise.all([
      fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          phoneNumberId
        )}?fields=quality_rating,messaging_limit_tier,is_official_business_account`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(8000),
        }
      ),
      fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          phoneNumberId
        )}/whatsapp_business_profile?fields=about,address,email,vertical,websites`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(8000),
        }
      ),
    ]);

    const phoneJson = (await phoneRes.json()) as {
      quality_rating?: string;
      messaging_limit_tier?: string;
      is_official_business_account?: boolean;
      error?: { message?: string };
    };
    const profileJson = (await profileRes.json()) as {
      data?: Array<{
        about?: string;
        address?: string;
        email?: string;
        vertical?: string;
        websites?: string[];
      }>;
      error?: { message?: string };
    };

    if (!phoneRes.ok) {
      return {
        ok: false,
        error: phoneJson?.error?.message || `Meta API HTTP ${phoneRes.status}`,
      };
    }

    const prof = profileJson?.data?.[0];
    return {
      ok: true,
      qualityRating: String(phoneJson.quality_rating || 'GREEN').toUpperCase(),
      messagingTier: String(phoneJson.messaging_limit_tier || 'TIER_10K').toUpperCase(),
      isVerifiedBusiness: Boolean(phoneJson.is_official_business_account),
      about: prof?.about || '',
      businessCategory: prof?.vertical || '',
      address: prof?.address || '',
      email: prof?.email || '',
      website: prof?.websites?.[0] || '',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengambil profil WABA dari Meta.',
    };
  }
}

export async function updateMetaWabaBusinessProfile(
  phoneNumberId: string,
  accessToken: string,
  profile: {
    about?: string | null;
    address?: string | null;
    email?: string | null;
    website?: string | null;
    businessCategory?: string | null;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    const payload: Record<string, unknown> = {
      messaging_product: 'whatsapp',
    };
    if (profile.about) payload.about = profile.about;
    if (profile.address) payload.address = profile.address;
    if (profile.email) payload.email = profile.email;
    if (profile.website) payload.websites = [profile.website];
    if (profile.businessCategory) payload.vertical = profile.businessCategory;

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/whatsapp_business_profile`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      }
    );
    const json = (await res.json()) as { success?: boolean; error?: { message?: string } };
    if (!res.ok) {
      return { ok: false, error: json?.error?.message || `Meta API HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memperbarui profil bisnis di Meta.',
    };
  }
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/3gpp': '3gp',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/aac': 'aac',
  'audio/mp4': 'm4a',
  'audio/amr': 'amr',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

export async function downloadMetaWabaMedia(
  mediaId: string,
  accessToken: string,
  fallbackName?: string,
  expectedType?: MediaCategory
): Promise<{
  mediaUrl: string;
  mediaType: MediaCategory;
  fileName: string;
  fileSize: number;
} | null> {
  try {
    const metaRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(mediaId)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!metaRes.ok) return null;
    const metaJson = (await metaRes.json()) as { url?: string; mime_type?: string };
    if (!metaJson.url) return null;

    const fileRes = await fetch(metaJson.url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(20000),
    });
    if (!fileRes.ok) return null;

    const mimeType = (metaJson.mime_type || 'application/octet-stream').split(';')[0].trim();
    const ext = MIME_TO_EXT[mimeType] || 'bin';
    const fileName = fallbackName?.trim() || `waba-${mediaId.slice(-8)}.${ext}`;
    const buffer = await fileRes.arrayBuffer();
    const file = new File([buffer], fileName, { type: mimeType });

    return await saveMediaFile(file, expectedType);
  } catch (err) {
    console.error('Failed to download Meta WABA media:', err);
    return null;
  }
}
