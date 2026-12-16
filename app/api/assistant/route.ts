import { NextResponse } from "next/server";
import { requireUser } from "@/lib/bookings/data";
import { validateAssistantQuestion } from "@/lib/assistant/checkin";
import { askGigaChat, AssistantProviderError } from "@/lib/assistant/gigachat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { supabase, user, role } = await requireUser();
  if (!user) return NextResponse.json({ error: "Войдите в аккаунт, чтобы получить помощь." }, { status: 401 });
  if (role !== "guest") return NextResponse.json({ error: "Помощник доступен гостям." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос." }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Некорректный запрос." }, { status: 400 });
  const input = body as Record<string, unknown>;
  const question = validateAssistantQuestion(input.question);
  if (!question) return NextResponse.json({ error: "Опишите проблему (до 700 символов)." }, { status: 400 });
  if (typeof input.bookingId !== "string" || !/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(input.bookingId)) {
    return NextResponse.json({ error: "Некорректное бронирование." }, { status: 400 });
  }

  // Verify guest ownership server-side; never trust booking IDs from the browser.
  const { data: booking, error } = await supabase.from("bookings").select("id")
    .eq("id", input.bookingId).eq("guest_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Не удалось проверить бронирование." }, { status: 503 });
  if (!booking) return NextResponse.json({ error: "Бронирование не найдено." }, { status: 404 });

  try {
    // No personal information, booking records, door codes or hotel secrets leave the server.
    const answer = await askGigaChat(question);
    return NextResponse.json({ answer }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AssistantProviderError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Помощник временно недоступен." }, { status: 502 });
  }
}
