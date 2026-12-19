import { z } from 'zod';
import { env } from '../config/env.js';

const GEMINI_TIMEOUT_MS = 20_000;

export type GeminiFailureReason =
  | 'missing_configuration'
  | 'quota_or_rate_limited'
  | 'invalid_credentials'
  | 'model_unavailable'
  | 'http_error'
  | 'timeout'
  | 'invalid_json'
  | 'network_error';

export type GeminiJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: GeminiFailureReason };

function logGeminiFailure(
  feature: string,
  reason: GeminiFailureReason,
  status?: number
): void {
  console.warn(JSON.stringify({
    event: 'gemini_request_failed',
    feature,
    reason,
    ...(status === undefined ? {} : { status }),
  }));
}

/** Calls Gemini and returns validated JSON or a safe, non-sensitive failure reason. */
export async function generateGeminiJson<T>(
  prompt: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  feature: string
): Promise<GeminiJsonResult<T>> {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    logGeminiFailure(feature, 'missing_configuration');
    return { ok: false, reason: 'missing_configuration' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
        signal: controller.signal,
      }
    );
    if (!response.ok) {
      const reason: GeminiFailureReason =
        response.status === 429
          ? 'quota_or_rate_limited'
          : response.status === 401 || response.status === 403
            ? 'invalid_credentials'
            : response.status === 404
              ? 'model_unavailable'
              : 'http_error';
      logGeminiFailure(feature, reason, response.status);
      return { ok: false, reason };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      const reason = controller.signal.aborted ? 'timeout' : 'invalid_json';
      logGeminiFailure(feature, reason);
      return { ok: false, reason };
    }
    const responseSchema = z.object({
      candidates: z.array(z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string() })).default([]),
        }),
      })).default([]),
    });
    const responseData = responseSchema.safeParse(payload);
    if (!responseData.success) {
      logGeminiFailure(feature, 'invalid_json');
      return { ok: false, reason: 'invalid_json' };
    }
    const generatedText = responseData.data.candidates[0]?.content.parts
      .map((part) => part.text)
      .join('')
      .trim();
    if (!generatedText) {
      logGeminiFailure(feature, 'invalid_json');
      return { ok: false, reason: 'invalid_json' };
    }

    const unfenced = generatedText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    let decoded: unknown;
    try {
      decoded = JSON.parse(unfenced);
    } catch {
      logGeminiFailure(feature, 'invalid_json');
      return { ok: false, reason: 'invalid_json' };
    }
    const validated = schema.safeParse(decoded);
    if (!validated.success) {
      logGeminiFailure(feature, 'invalid_json');
      return { ok: false, reason: 'invalid_json' };
    }
    return { ok: true, data: validated.data };
  } catch {
    const reason: GeminiFailureReason = controller.signal.aborted
      ? 'timeout'
      : 'network_error';
    logGeminiFailure(feature, reason);
    return { ok: false, reason };
  } finally {
    clearTimeout(timeout);
  }
}
