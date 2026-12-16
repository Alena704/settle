import "server-only";
import { CHECKIN_ASSISTANT_PROMPT } from "@/lib/assistant/checkin";

type OAuthResponse = { access_token?: string };
type CompletionResponse = { choices?: { message?: { content?: string } }[] };
const GIGACHAT_BASE = "https://api.giga.chat";
const TIMEOUT_MS = 12000;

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
    throw new AssistantProviderError(502, "Не удалось связаться с помощником. Попробуйте позже.");
  }
}

export async function askGigaChat(question: string): Promise<string> {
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
  if (!tokenResponse.ok) throw new AssistantProviderError(502, "Не удалось подключиться к помощнику. Проверьте настройки GigaChat API.");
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
      model: process.env.GIGACHAT_MODEL || "GigaChat",
      stream: false,
      temperature: 0.2,
      max_tokens: 350,
      messages: [
        { role: "system", content: CHECKIN_ASSISTANT_PROMPT },
        { role: "user", content: question },
      ],
    }),
  });
  if (!completionResponse.ok) throw new AssistantProviderError(502, "Помощник временно недоступен. Попробуйте позже.");
  const completion = (await completionResponse.json()) as CompletionResponse;
  const answer = completion.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new AssistantProviderError(502, "Помощник не смог подготовить ответ. Попробуйте еще раз.");
  return answer;
}
