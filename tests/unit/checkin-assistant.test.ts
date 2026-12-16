import { describe, expect, it } from "vitest";
import { ASSISTANT_SUGGESTIONS, CHECKIN_ASSISTANT_PROMPT, validateAssistantQuestion } from "@/lib/assistant/checkin";

describe("Settle check-in assistant input", () => {
  it("accepts an ordinary question and trims spaces", () => {
    expect(validateAssistantQuestion("  Не могу найти вход  ")).toBe("Не могу найти вход");
  });
  it("rejects empty and invalid inputs", () => {
    expect(validateAssistantQuestion(" ")).toBeNull();
    expect(validateAssistantQuestion(42)).toBeNull();
    expect(validateAssistantQuestion("a".repeat(701))).toBeNull();
  });
  it("gives common check-in questions", () => {
    expect(ASSISTANT_SUGGESTIONS).toHaveLength(3);
  });
  it("prohibits disclosure and unauthorized actions in the system prompt", () => {
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("коды доступа");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("изменить бронь");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("персонал");
  });
  it("distinguishes exterior entrance photos from indoor room navigation", () => {
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("СНАРУЖИ здания");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("Не смешивай поиск входа");
  });
  it("does not promise offline access and asks which instruction step is unclear", () => {
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("Не обещай офлайн-доступ");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("УТОЧНИ");
  });
  it("uses only implemented clarification examples for a confused guest", () => {
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("Не получается найти вход?");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("Не понимаешь, как найти номер?");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("НЕ ПРЕДЛАГАЙ список выдуманных этапов");
  });
  it("avoids hallucinated physical keys, readers and Markdown artifacts", () => {
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("с физическим ключом, считывателем");
    expect(CHECKIN_ASSISTANT_PROMPT).toContain("без Markdown");
  });
});
