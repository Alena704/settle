import "server-only";
import { CHECKIN_ASSISTANT_PROMPT } from "@/lib/assistant/checkin";
import { getCACertificates, setDefaultCACertificates } from "node:tls";
import { GIGACHAT_TRUSTED_CA } from "@/lib/assistant/gigachat-trusted-ca";

type OAuthResponse = { access_token?: string };
type CompletionResponse = { choices?: { message?: { content?: string } }[] };
const GIGACHAT_BASE = "https://api.giga.chat";
const TIMEOUT_MS = 12000;
let certificateConfigured = false;

function ensureGigachatCertificate() {
  if (certificateConfigured) return;
  // Extend Node's existing CA store. Never disable TLS verification.
  setDefaultCACertificates([...getCACertificates("default"), GIGACHAT_TRUSTED_CA]);
  certificateConfigured = true;
}

function networkErrorMessage(error: unknown): string {
  const cause = error instanceof Error ? (error as Error & { cause?: unknown }).cause : null;
  const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
  if (["SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "UNABLE_TO_GET_ISSUER_CERT_LOCALLY", "CERT_HAS_EXPIRED"].includes(code)) {
    return "Ошибка проверки сертификата GigaChat (TLS).";
  }
  if (["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "ENETUNREACH", "EHOSTUNREACH", "ECONNREFUSED"].includes(code)) {
    return "Сервер Vercel не может подключиться к GigaChat. Проверьте доступность API.";
  }
  if (["ENOTFOUND", "EAI_AGAIN"].includes(code)) {
    return "Не удается найти адрес сервера GigaChat (DNS).";
  }
  return "Не удалось связаться с GigaChat. Проверьте доступность API.";
}

export class AssistantProviderError extends Error {
  constructor(public readonly status: 502 | 503 | 504, message: string) {
    super(message);
  }
}

async function timedFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new AssistantProviderError(504, "Ответ помощника занимает слишком много времени. Попробуйте позже.");
    }
    throw new AssistantProviderError(502, networkErrorMessage(error));
  }
}

export async function askGigaChat(question: string): Promise<string> {
  ensureGigachatCertificate();
  const key = process.env.GIGACHAT_AUTH_KEY;
  if (!key) throw new AssistantProviderError(503, "Помощник пока не подключен. Вы можете связаться с отелем через карточку бронирования.");

  const tokenResponse = await timedFetch("https://ngw.devices.sberbank.ru:9443/api/v2/oauth", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${key}`,
      "RqUID": crypto.randomUUID(),
      "Content-Type": "application/x-www-form-urlencoded",
      "Accept": "application/json",
    },
    body: new URLSearchParams({ scope: "GIGACHAT_API_PERS" }),
  });
  if (!tokenResponse.ok) {
    if (tokenResponse.status === 401 || tokenResponse.status === 403) throw new AssistantProviderError(502, "GigaChat отклонил ключ авторизации. Проверьте ключ и доступ к API.");
    if (tokenResponse.status === 429) throw new AssistantProviderError(503, "Превышен лимит обращений к GigaChat.");
    throw new AssistantProviderError(502, "GigaChat не выдал токен доступа (HTTP " + tokenResponse.status + ").");
  }
  const token = (await tokenResponse.json()) as OAuthResponse;
  if (!token.access_token) throw new AssistantProviderError(502, "Не удалось получить доступ к помощнику.");

  const completionResponse = await timedFetch(`${GIGACHAT_BASE}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token.access_token}`,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify({
      model: process.env.GIGACHAT_MODEL || "GigaChat-3-Ultra",
      stream: false,
      temperature: 0.2,
      max_tokens: 350,
      messages: [
        { role: "system", content: CHECKIN_ASSISTANT_PROMPT },
        { role: "user", content: question },
      ],
    }),
  });
  if (!completionResponse.ok) {
    if (completionResponse.status === 401 || completionResponse.status === 403) throw new AssistantProviderError(502, "GigaChat отклонил запрос модели. Проверьте тариф и доступ.");
    if (completionResponse.status === 429) throw new AssistantProviderError(503, "Исчерпан лимит обращений к модели GigaChat.");
    throw new AssistantProviderError(502, completionResponse.status === 404 ? "Модель GigaChat недоступна для этого API-ключа (HTTP 404). Проверьте доступные модели в Сбер Developer Studio." : "Модель GigaChat не ответила (HTTP " + completionResponse.status + ").");
  }
  const completion = (await completionResponse.json()) as CompletionResponse;
  const answer = completion.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new AssistantProviderError(502, "Помощник не смог подготовить ответ. Попробуйте еще раз.");
  return answer;
}
