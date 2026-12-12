import type { TripPlan } from '../domain/types';
import { acceptedRequestSchema, tripRequestSchema } from './schemas';
import type {
  RequestApiConfig,
  RequestMetadata,
  TouristWishes,
  TripRequestPayload,
  TripRequestResult,
} from './types';

export const STUB_MESSAGE =
  'Заявка сформирована для проверки. Отправка пока не подключена: организатор её не получил.';

export function getRequestApiConfig(): RequestApiConfig {
  return {
    mode: import.meta.env.VITE_API_MODE === 'http' ? 'http' : 'mock',
    baseUrl: typeof import.meta.env.VITE_API_BASE === 'string' ? import.meta.env.VITE_API_BASE : '',
  };
}

function endpointFor(baseUrl: string): string | null {
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (!base || base.includes('?') || base.includes('#') || base.startsWith('//')) return null;
  if (base.startsWith('/')) return `${base}/tour-requests`;
  try {
    const url = new URL(base);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    return `${base}/tour-requests`;
  } catch {
    return null;
  }
}

export function isRequestApiConfigured(config = getRequestApiConfig()): boolean {
  return config.mode === 'http' && endpointFor(config.baseUrl) !== null;
}

function requestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export function buildRequestPayload(
  plan: TripPlan,
  tourist: TouristWishes,
  metadata: RequestMetadata = {},
): TripRequestPayload {
  const parsed = tripRequestSchema.safeParse({
    schemaVersion: '1',
    requestId: metadata.requestId ?? requestId(),
    createdAt: metadata.createdAt ?? new Date().toISOString(),
    tourist,
    trip: plan,
  });
  if (!parsed.success) {
    const tooLong =
      tourist.wishes.length > 10_000 || tourist.name.length > 120 || tourist.contact.length > 300;
    throw new Error(
      tooLong
        ? 'Проверьте длину полей: имя до 120, контакт до 300, пожелания до 10 000 символов. Текст не был обрезан.'
        : 'Не удалось подготовить заявку. Пересоздайте маршрут и проверьте введённые данные.',
    );
  }
  // Zod returns a detached snapshot, so later edits cannot mutate a prepared request.
  return parsed.data;
}

async function readJson(response: Response): Promise<unknown> {
  const maximumBytes = 65_536;
  const declaredSize = Number(response.headers.get('content-length'));
  if (declaredSize > maximumBytes) throw new Error('response-too-large');
  if (!response.body) throw new Error('empty-response');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maximumBytes) {
      await reader.cancel();
      throw new Error('response-too-large');
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  return JSON.parse(text) as unknown;
}

export async function submitTripRequest(
  payload: TripRequestPayload,
  config: RequestApiConfig = getRequestApiConfig(),
): Promise<TripRequestResult> {
  const validation = tripRequestSchema.safeParse(payload);
  if (!validation.success)
    return {
      status: 'error',
      message:
        'Данные заявки не прошли проверку. Пересоздайте маршрут; пожелания останутся в форме.',
    };
  if (config.mode !== 'http') return { status: 'not-configured', message: STUB_MESSAGE };
  const endpoint = endpointFor(config.baseUrl);
  if (!endpoint)
    return {
      status: 'error',
      message: 'Адрес сервера заявок ещё не настроен. Ничего не отправлено.',
    };
  const controller = new AbortController();
  const timeoutMs = Math.min(Math.max(config.timeoutMs ?? 12_000, 100), 30_000);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await (config.fetcher ?? fetch)(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': payload.requestId },
      body: JSON.stringify(validation.data),
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
    });
    if (!response.ok)
      return {
        status: 'error',
        message:
          response.status === 429
            ? 'Слишком много запросов. Подождите и попробуйте снова; текст сохранён в этой форме.'
            : 'Сервер не подтвердил приём заявки. Пожелания остались в форме, можно повторить попытку.',
      };
    const receipt = acceptedRequestSchema.safeParse(await readJson(response));
    if (!receipt.success)
      return {
        status: 'error',
        message: 'Не получено корректное подтверждение приёма. Заявка не отмечена отправленной.',
      };
    return {
      status: 'accepted',
      id: receipt.data.id,
      message: `Сервер принял заявку № ${receipt.data.id}. Это ещё не подтверждение тура.`,
    };
  } catch {
    return {
      status: 'error',
      message: timedOut
        ? 'Сервер не ответил вовремя. Приём не подтверждён; маршрут и пожелания доступны для повторной попытки.'
        : 'Не удалось подтвердить приём заявки. Проверьте соединение; маршрут и пожелания остались в форме.',
    };
  } finally {
    clearTimeout(timer);
  }
}
