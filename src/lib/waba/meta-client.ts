export interface MetaSendTemplateParams {
  phoneNumberId?: string | null;
  accessToken?: string | null;
  to: string;
  templateName: string;
  languageCode: string;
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
          template: {
            name: params.templateName,
            language: { code: params.languageCode || 'id' },
          },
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
