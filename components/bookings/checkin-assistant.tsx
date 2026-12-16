"use client";

import { useState } from "react";
import Image from "next/image";
import styles from "./checkin-assistant.module.css";
import { ASSISTANT_SUGGESTIONS } from "@/lib/assistant/checkin";

export default function CheckinAssistant({ bookingId, demoState }: { bookingId: string; demoState?: "loading" | "error" | "timeout" }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(value: string) {
    const clean = value.trim();
    if (!clean || loading) return;
    setQuestion(clean);
    setLoading(true);
    setError("");
    setAnswer("");
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      let response: Response;
      try {
        response = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookingId, question: clean }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
      const payload = (await response.json()) as { answer?: string; error?: string };
      if (!response.ok || !payload.answer) throw new Error(payload.error || "Не удалось получить ответ.");
      setAnswer(payload.answer);
    } catch (caught) {
      setError(caught instanceof Error && caught.name === "AbortError"
        ? "Ответ занимает слишком много времени. Попробуйте еще раз."
        : caught instanceof Error ? caught.message : "Не удалось получить ответ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="assistant-heading">
      <div className={styles.badge}>/ ИИ-ПОМОЩНИК</div>
      <h2 id="assistant-heading">Что-то не получается?</h2>
      <p className={styles.description}>Расскажи о проблеме при заселении. Помогу разобраться с дальнейшими шагами.</p>

      <div className={styles.suggestions} aria-label="Примеры вопросов">
        {ASSISTANT_SUGGESTIONS.map((item) => (
          <button type="button" className={styles.suggestion} key={item} disabled={loading} onClick={() => void submit(item)}><Image src="/assets/bookings/entrance/route-arrow.svg" alt="" width={24} height={24} /><span>{item}</span></button>
        ))}
      </div>

      <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void submit(question); }}>
        <label htmlFor="assistant-question">Твой вопрос</label>
        <textarea id="assistant-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={700} rows={4} placeholder="Например, не могу найти вход..." disabled={loading} />
        <button className={styles.submit} disabled={loading || !question.trim()} type="submit"><Image src="/assets/bookings/entrance/arrival-arrow.svg" alt="" width={24} height={24} /><span>{loading ? "Подбираю решение..." : "Получить помощь"}</span></button>
      </form>

      {demoState && <div className={styles.demoNote}>Демонстрация состояния: {demoState === "loading" ? "ожидание" : demoState === "error" ? "ошибка" : "таймаут"}</div>}
      <div className={styles.response} aria-live="polite" aria-busy={loading || demoState === "loading"}>
        {demoState === "loading" && <p role="status">Помощник готовит ответ...</p>}
        {demoState === "error" && <p role="alert" className={styles.error}>Не удалось получить ответ от модели. Попробуйте позже.</p>}
        {demoState === "timeout" && <p role="alert" className={styles.error}>Ответ занимает слишком много времени. Попробуйте еще раз.</p>}
        {loading && <p role="status">Помощник готовит ответ...</p>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {answer && <><strong>Что можно сделать</strong><p className={styles.answer}>{answer}</p></>}
      </div>
      <p className={styles.notice}>Помощник не открывает двери и не меняет бронирование. Не отправляй пароли, коды доступа и личные данные.</p>
    </section>
  );
}
